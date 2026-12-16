import type {
  DifficultyLevel,
  SyllabusSnapshot,
  TaskPriority,
  TaskType,
  WeeklyAvailability,
} from "@/types/planly";
import { buildInterleavedTopicQueue } from "@/engine/prioritization";
import {
  addDaysIso,
  checkDeadlineFeasibility,
  expandTopicToTasks,
  getWeeklyTotalMinutes,
  weekdayKeyFromIso,
  type DeadlineFeasibility,
  type TaskBlueprint,
} from "@/engine/workload";

export interface ScheduledTask {
  rank: number;
  subjectId: number;
  subjectSlug: string;
  subjectName: string;
  topicId: number | null;
  categoryName: string;
  title: string;
  description: string;
  taskType: TaskType;
  difficulty: DifficultyLevel;
  priority: TaskPriority;
  estMinutes: number;
  isRevision: boolean;
}

export interface ScheduledDay {
  planDayNo: number;
  sprintDayNo: number;
  calendarDate: string;
  availableMinutes: number;
  estMinutes: number;
  isDayOff: boolean;
  isCatchUpDay: boolean;
  purpose: string;
  tasks: ScheduledTask[];
}

export interface ScheduledSprint {
  sprintNo: number;
  title: string;
  objectives: string[];
  focusSubjects: string[];
  plannedStartDate: string;
  plannedEndDate: string;
  initialDaysAssigned: number;
  totalEstMinutes: number;
  days: ScheduledDay[];
}

export interface ScheduledMilestone {
  sprintNo: number;
  title: string;
  description: string;
  targetDate: string;
}

export interface GeneratedSchedule {
  startDate: string;
  completionDate: string;
  totalEstMinutes: number;
  estimatedDays: number;
  sprintCount: number;
  feasibility: DeadlineFeasibility;
  sprints: ScheduledSprint[];
  milestones: ScheduledMilestone[];
}

/**
 * Deterministic study-plan scheduling engine.
 * Packs interleaved, prerequisite-ordered tasks into daily capacity slots
 * while respecting rest days (0 availability) and grouping 7-day weekly sprints.
 */
export function generateStudyPlanSchedule(input: {
  syllabus: SyllabusSnapshot;
  availability: WeeklyAvailability;
  startDate: string;
  targetCompletionDate?: string | null;
}): GeneratedSchedule {
  const weeklyTotal = getWeeklyTotalMinutes(input.availability);
  if (weeklyTotal <= 0) {
    throw new Error("Weekly availability must include at least one study hour.");
  }

  const orderedTopics = buildInterleavedTopicQueue(input.syllabus.subjects);
  const taskQueue: TaskBlueprint[] = orderedTopics.flatMap(expandTopicToTasks);

  if (taskQueue.length === 0) {
    throw new Error("At least one syllabus topic is required to generate a study plan.");
  }

  const totalRawMinutes = taskQueue.reduce((s, t) => s + t.estMinutes, 0);
  const feasibility = checkDeadlineFeasibility(
    totalRawMinutes,
    input.availability,
    input.startDate,
    input.targetCompletionDate ?? null
  );

  // Pack taskQueue into calendar days
  const days: ScheduledDay[] = [];
  let cursor = 0;
  let dayOffset = 0;

  while (cursor < taskQueue.length && dayOffset < 730) {
    const calendarDate = addDaysIso(input.startDate, dayOffset);
    const weekday = weekdayKeyFromIso(calendarDate);
    const cap = Math.max(0, input.availability[weekday] ?? 0);
    const planDayNo = dayOffset + 1;
    const sprintDayNo = (dayOffset % 7) + 1;

    if (cap === 0) {
      days.push({
        planDayNo,
        sprintDayNo,
        calendarDate,
        availableMinutes: 0,
        estMinutes: 0,
        isDayOff: true,
        isCatchUpDay: false,
        purpose: "Rest & recovery day",
        tasks: [],
      });
      dayOffset++;
      continue;
    }

    const dayTasks: ScheduledTask[] = [];
    let usedMinutes = 0;

    while (cursor < taskQueue.length) {
      const next = taskQueue[cursor];
      const remainingSlot = cap - usedMinutes;

      if (next.estMinutes <= remainingSlot) {
        dayTasks.push({ ...next, rank: dayTasks.length + 1 });
        usedMinutes += next.estMinutes;
        cursor++;
      } else if (dayTasks.length === 0) {
        // Task is larger than the entire day's slot: split cleanly across days
        if (next.estMinutes > cap && cap >= 30) {
          const part1Mins = cap;
          const part2Mins = next.estMinutes - part1Mins;
          dayTasks.push({
            ...next,
            rank: 1,
            title: `${next.title} (Part 1)`,
            estMinutes: part1Mins,
          });
          taskQueue[cursor] = {
            ...next,
            title: `${next.title} (Part 2)`,
            estMinutes: part2Mins,
          };
          usedMinutes = part1Mins;
        } else {
          // Fit single indivisible task if day capacity is small (<30m)
          dayTasks.push({ ...next, rank: 1 });
          usedMinutes += next.estMinutes;
          cursor++;
        }
        break;
      } else if (remainingSlot >= 20 && next.estMinutes - remainingSlot >= 20) {
        // Fill remaining slot >= 20m cleanly by splitting
        dayTasks.push({
          ...next,
          rank: dayTasks.length + 1,
          title: `${next.title} (Part 1)`,
          estMinutes: remainingSlot,
        });
        taskQueue[cursor] = {
          ...next,
          title: `${next.title} (Part 2)`,
          estMinutes: next.estMinutes - remainingSlot,
        };
        usedMinutes += remainingSlot;
        break;
      } else {
        break;
      }
    }

    const primarySubjects = Array.from(new Set(dayTasks.map((t) => t.subjectName)));
    days.push({
      planDayNo,
      sprintDayNo,
      calendarDate,
      availableMinutes: cap,
      estMinutes: usedMinutes,
      isDayOff: false,
      isCatchUpDay: false,
      purpose: primarySubjects.join(" & "),
      tasks: dayTasks,
    });

    dayOffset++;
  }

  // Group into 7-day sprints & inject sprint consolidation revision on active end days if capacity permits
  const sprints: ScheduledSprint[] = [];
  for (let i = 0; i < days.length; i += 7) {
    const sprintDays = days.slice(i, i + 7);
    const sprintNo = Math.floor(i / 7) + 1;

    // Pad partial final sprint? Keep exact days scheduled, or include trailing day count
    const focusSubjects = Array.from(
      new Set(sprintDays.flatMap((d) => d.tasks.map((t) => t.subjectName)))
    );
    const categories = Array.from(
      new Set(sprintDays.flatMap((d) => d.tasks.map((t) => t.categoryName)))
    );

    // Add a lightweight consolidation revision task on the last active day if room remains
    const activeDays = sprintDays.filter((d) => !d.isDayOff);
    const lastActive = activeDays[activeDays.length - 1];
    if (lastActive && lastActive.availableMinutes - lastActive.estMinutes >= 20) {
      const revMins = Math.min(30, lastActive.availableMinutes - lastActive.estMinutes);
      lastActive.tasks.push({
        rank: lastActive.tasks.length + 1,
        subjectId: lastActive.tasks[0]?.subjectId ?? 0,
        subjectSlug: lastActive.tasks[0]?.subjectSlug ?? "revision",
        subjectName: focusSubjects[0] ?? "Revision",
        topicId: null,
        categoryName: "Sprint Consolidation",
        title: `Sprint ${sprintNo} Consolidation & Edge-Case Review`,
        description: `Review pitfalls, notes, and key patterns from Sprint ${sprintNo}.`,
        taskType: "revision",
        difficulty: "medium",
        priority: "medium",
        estMinutes: revMins,
        isRevision: true,
      });
      lastActive.estMinutes += revMins;
    }

    const totalEstMinutes = sprintDays.reduce((s, d) => s + d.estMinutes, 0);
    const headlineFocus = categories.slice(0, 2).join(" & ") || focusSubjects.join(" & ");

    sprints.push({
      sprintNo,
      title: `Sprint ${sprintNo} · ${headlineFocus}`,
      objectives: [
        `Complete ${sprintDays.reduce((s, d) => s + d.tasks.length, 0)} scheduled tasks across ${focusSubjects.join(", ")}`,
        ...(categories.length > 0
          ? [`Master ${categories.slice(0, 3).join(", ")}`]
          : []),
      ],
      focusSubjects,
      plannedStartDate: sprintDays[0].calendarDate,
      plannedEndDate: sprintDays[sprintDays.length - 1].calendarDate,
      initialDaysAssigned: sprintDays.length,
      totalEstMinutes,
      days: sprintDays,
    });
  }

  const milestones: ScheduledMilestone[] = sprints.map((sp) => ({
    sprintNo: sp.sprintNo,
    title: `Complete ${sp.title}`,
    description: sp.objectives[0] ?? `Finish Sprint ${sp.sprintNo} deliverables.`,
    targetDate: sp.plannedEndDate,
  }));

  const lastDay = days[days.length - 1];
  const totalEstMinutes = sprints.reduce((s, sp) => s + sp.totalEstMinutes, 0);

  return {
    startDate: input.startDate,
    completionDate: lastDay?.calendarDate ?? input.startDate,
    totalEstMinutes,
    estimatedDays: days.length,
    sprintCount: sprints.length,
    feasibility,
    sprints,
    milestones,
  };
}
