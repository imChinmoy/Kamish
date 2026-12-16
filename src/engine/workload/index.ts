import type {
  DifficultyLevel,
  TaskPriority,
  TaskType,
  WeekdayKey,
  WeeklyAvailability,
} from "@/types/planly";
import type { PrioritizedTopicItem } from "@/engine/prioritization";

const WEEKDAY_KEYS_MON_FIRST: WeekdayKey[] = [
  "mon",
  "tue",
  "wed",
  "thu",
  "fri",
  "sat",
  "sun",
];

export function parseIsoDateUtc(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysIso(iso: string, days: number): string {
  const dt = parseIsoDateUtc(iso);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatIsoDateUtc(dt);
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const a = parseIsoDateUtc(fromIso).getTime();
  const b = parseIsoDateUtc(toIso).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function weekdayKeyFromIso(iso: string): WeekdayKey {
  // JS getUTCDay(): 0 = Sun, 1 = Mon .. 6 = Sat
  const jsDay = parseIsoDateUtc(iso).getUTCDay();
  const monIdx = (jsDay + 6) % 7;
  return WEEKDAY_KEYS_MON_FIRST[monIdx];
}

export function getWeeklyTotalMinutes(availability: WeeklyAvailability): number {
  return WEEKDAY_KEYS_MON_FIRST.reduce(
    (sum, k) => sum + Math.max(0, availability[k] ?? 0),
    0
  );
}

export function computeEstimatedDays(
  totalMinutes: number,
  availability: WeeklyAvailability,
  startDateIso: string
): { estimatedDays: number; estimatedCompletionDate: string; sprintCount: number } {
  const weekly = getWeeklyTotalMinutes(availability);
  if (weekly <= 0 || totalMinutes <= 0) {
    return {
      estimatedDays: 0,
      estimatedCompletionDate: startDateIso,
      sprintCount: 0,
    };
  }

  let remaining = totalMinutes;
  let dayOffset = 0;
  // Cap simulation at 730 days to guard against degenerate inputs
  while (remaining > 0 && dayOffset < 730) {
    const dateIso = addDaysIso(startDateIso, dayOffset);
    const key = weekdayKeyFromIso(dateIso);
    const cap = Math.max(0, availability[key] ?? 0);
    if (cap > 0) {
      remaining -= cap;
    }
    dayOffset++;
  }

  const estimatedDays = Math.max(1, dayOffset);
  return {
    estimatedDays,
    estimatedCompletionDate: addDaysIso(startDateIso, estimatedDays - 1),
    sprintCount: Math.ceil(estimatedDays / 7),
  };
}

export interface DeadlineFeasibility {
  feasible: boolean;
  requiredMinutesPerWeek: number;
  availableMinutesPerWeek: number;
  compressionRatio: number;
  message: string | null;
}

export function checkDeadlineFeasibility(
  totalMinutes: number,
  availability: WeeklyAvailability,
  startDateIso: string,
  targetCompletionDate: string | null
): DeadlineFeasibility {
  const availablePerWeek = getWeeklyTotalMinutes(availability);
  if (!targetCompletionDate) {
    return {
      feasible: true,
      requiredMinutesPerWeek: availablePerWeek,
      availableMinutesPerWeek: availablePerWeek,
      compressionRatio: 1,
      message: null,
    };
  }

  const spanDays = Math.max(1, diffDaysIso(startDateIso, targetCompletionDate) + 1);
  let totalCapacityUntilDeadline = 0;
  for (let i = 0; i < spanDays; i++) {
    const key = weekdayKeyFromIso(addDaysIso(startDateIso, i));
    totalCapacityUntilDeadline += Math.max(0, availability[key] ?? 0);
  }

  const weeks = Math.max(1, spanDays / 7);
  const requiredMinutesPerWeek = Math.ceil(totalMinutes / weeks);
  const ratio =
    totalCapacityUntilDeadline > 0
      ? Number((totalMinutes / totalCapacityUntilDeadline).toFixed(2))
      : 99;

  if (totalCapacityUntilDeadline >= totalMinutes) {
    return {
      feasible: true,
      requiredMinutesPerWeek,
      availableMinutesPerWeek: availablePerWeek,
      compressionRatio: ratio,
      message: null,
    };
  }

  const shortfallHours = Math.ceil((totalMinutes - totalCapacityUntilDeadline) / 60);
  return {
    feasible: false,
    requiredMinutesPerWeek,
    availableMinutesPerWeek: availablePerWeek,
    compressionRatio: ratio,
    message: `Target deadline is ${shortfallHours}h tighter than your weekly schedule. Increase daily hours or remove optional topics to stay on track.`,
  };
}

export interface TaskBlueprint {
  subjectId: number;
  subjectSlug: string;
  subjectName: string;
  topicId: number;
  categoryName: string;
  title: string;
  description: string;
  taskType: TaskType;
  difficulty: DifficultyLevel;
  priority: TaskPriority;
  estMinutes: number;
  isRevision: boolean;
}

/**
 * Splits a syllabus topic into realistic study tasks (concept/theory + focused practice)
 * calibrated to the user's knowledge level.
 */
export function expandTopicToTasks(item: PrioritizedTopicItem): TaskBlueprint[] {
  const { topic, knowledgeLevel, subjectId, subjectSlug, subjectName, priority } = item;
  const total = Math.max(15, topic.adjustedEstMinutes);

  if (knowledgeLevel === "strong") {
    return [
      {
        subjectId,
        subjectSlug,
        subjectName,
        topicId: topic.topicId,
        categoryName: topic.categoryName,
        title: `Revise & solve: ${topic.title}`,
        description: `Fast-track pattern review and timed practice for ${topic.title}.`,
        taskType: topic.taskType === "theory" ? "revision" : "practice",
        difficulty: topic.difficulty,
        priority,
        estMinutes: total,
        isRevision: topic.taskType === "theory",
      },
    ];
  }

  if (topic.taskType === "theory" || total <= 40) {
    return [
      {
        subjectId,
        subjectSlug,
        subjectName,
        topicId: topic.topicId,
        categoryName: topic.categoryName,
        title: topic.title,
        description: `Study core concepts and work through key examples for ${topic.categoryName}.`,
        taskType: topic.taskType,
        difficulty: topic.difficulty,
        priority,
        estMinutes: total,
        isRevision: false,
      },
    ];
  }

  // Pair a concise concept warmup + focused practice session when duration > 40m
  const conceptMinutes = Math.max(15, Math.min(25, Math.round((total * 0.35) / 5) * 5));
  const practiceMinutes = Math.max(20, total - conceptMinutes);

  return [
    {
      subjectId,
      subjectSlug,
      subjectName,
      topicId: topic.topicId,
      categoryName: topic.categoryName,
      title: `Learn pattern: ${topic.title}`,
      description: `Review core approach, invariants, and complexity analysis.`,
      taskType: "theory",
      difficulty: topic.difficulty,
      priority,
      estMinutes: conceptMinutes,
      isRevision: false,
    },
    {
      subjectId,
      subjectSlug,
      subjectName,
      topicId: topic.topicId,
      categoryName: topic.categoryName,
      title: `Practice problems: ${topic.title}`,
      description: `Solve curated problems and document edge cases.`,
      taskType: "practice",
      difficulty: topic.difficulty,
      priority,
      estMinutes: practiceMinutes,
      isRevision: false,
    },
  ];
}
