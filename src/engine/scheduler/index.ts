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
  diffDaysIso,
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

  // Determine explicit target window when targetCompletionDate >= startDate
  const hasValidTargetDate =
    Boolean(input.targetCompletionDate) &&
    diffDaysIso(input.startDate, input.targetCompletionDate!) >= 0;

  const targetSpanDays = hasValidTargetDate
    ? Math.min(730, diffDaysIso(input.startDate, input.targetCompletionDate!) + 1)
    : null;

  // Precompute active study day offsets inside [startDate .. targetCompletionDate]
  const activeOffsetsInTarget: number[] = [];
  let targetWindowCapacity = 0;
  if (targetSpanDays !== null) {
    for (let offset = 0; offset < targetSpanDays; offset++) {
      const dateIso = addDaysIso(input.startDate, offset);
      const weekday = weekdayKeyFromIso(dateIso);
      const cap = Math.max(0, input.availability[weekday] ?? 0);
      if (cap > 0) {
        activeOffsetsInTarget.push(offset);
        targetWindowCapacity += cap;
      }
    }
  }

  const hasTargetWindow = targetSpanDays !== null && activeOffsetsInTarget.length > 0;
  const isTightTargetWindow =
    hasTargetWindow && targetWindowCapacity < totalRawMinutes;
  const isRelaxedTargetWindow =
    hasTargetWindow && targetWindowCapacity > totalRawMinutes;

  // If the user explicitly picked a tighter target date, compress task blocks proportionally
  // (keeping >= 15m per block) while feasibility.feasible=false still alerts them transparently.
  if (isTightTargetWindow && totalRawMinutes > 0) {
    const scale = Math.max(0.35, targetWindowCapacity / totalRawMinutes);
    for (const item of taskQueue) {
      item.estMinutes = Math.max(15, Math.round((item.estMinutes * scale) / 5) * 5);
    }
  }

  // Deterministic reinforcement templates for spaced practice & mock drills on extended target windows
  const reinforcementTemplates = taskQueue.map((t) => ({ ...t }));
  let reinforcementCursor = 0;

  const remainingActiveFromOffset = new Map<number, number>();
  if (hasTargetWindow) {
    for (let i = 0; i < activeOffsetsInTarget.length; i++) {
      remainingActiveFromOffset.set(
        activeOffsetsInTarget[i],
        activeOffsetsInTarget.length - i
      );
    }
  }

  // Pack taskQueue into calendar days
  const days: ScheduledDay[] = [];
  let cursor = 0;
  let dayOffset = 0;

  const shouldContinue = () => {
    if (hasTargetWindow && targetSpanDays !== null) {
      return dayOffset < targetSpanDays;
    }
    return cursor < taskQueue.length && dayOffset < 730;
  };

  while (shouldContinue()) {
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

    // Determine effective minute budget for this day
    let effectiveCap = cap;
    const remainingCoreMinutes = taskQueue
      .slice(cursor)
      .reduce((s, t) => s + t.estMinutes, 0);
    const remActive = remainingActiveFromOffset.get(dayOffset) ?? 1;

    if (isTightTargetWindow && cursor < taskQueue.length) {
      effectiveCap =
        remActive === 1
          ? Math.max(cap, remainingCoreMinutes)
          : Math.max(cap, Math.ceil(remainingCoreMinutes / remActive));
    } else if (isRelaxedTargetWindow && cursor < taskQueue.length) {
      // Reserve ~18% of active tail for mock drills/revision when window exceeds core syllabus
      const coreDaysLeft = Math.max(1, Math.round(remActive * 0.82));
      const paced = Math.ceil(remainingCoreMinutes / coreDaysLeft);
      const minComfort = Math.min(cap, Math.max(30, taskQueue[cursor].estMinutes));
      effectiveCap = Math.min(cap, Math.max(minComfort, paced));
    }

    while (cursor < taskQueue.length) {
      const next = taskQueue[cursor];
      const remainingSlot = effectiveCap - usedMinutes;

      if (next.estMinutes <= remainingSlot) {
        dayTasks.push({ ...next, rank: dayTasks.length + 1 });
        usedMinutes += next.estMinutes;
        cursor++;
      } else if (dayTasks.length === 0) {
        // Task is larger than the day's slot: split cleanly across days unless packing the final tight target day
        if (
          next.estMinutes > effectiveCap &&
          effectiveCap >= 30 &&
          !(isTightTargetWindow && remActive === 1)
        ) {
          const part1Mins = effectiveCap;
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
          // Fit single indivisible task (or pack onto final tight target day)
          dayTasks.push({ ...next, rank: 1 });
          usedMinutes += next.estMinutes;
          cursor++;
        }
        if (!(isTightTargetWindow && remActive === 1)) {
          break;
        }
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

    // Fill active days after core syllabus with structured timed drills & spaced recall through targetCompletionDate
    if (
      hasTargetWindow &&
      dayTasks.length === 0 &&
      reinforcementTemplates.length > 0
    ) {
      const desiredSessionMins = Math.min(
        cap,
        Math.max(30, Math.round((cap * 0.65) / 5) * 5)
      );
      while (usedMinutes + 25 <= desiredSessionMins || dayTasks.length === 0) {
        const tpl =
          reinforcementTemplates[reinforcementCursor % reinforcementTemplates.length];
        const cycleNo =
          Math.floor(reinforcementCursor / reinforcementTemplates.length) + 1;
        reinforcementCursor++;

        const remainingDesired = desiredSessionMins - usedMinutes;
        const blockMins = Math.max(
          25,
          Math.min(remainingDesired > 0 ? remainingDesired : Math.min(cap, 45), 45)
        );
        const modeLabel =
          cycleNo % 2 === 1 ? "Timed Practice Drill" : "Spaced Recall & Mock Review";

        dayTasks.push({
          ...tpl,
          rank: dayTasks.length + 1,
          title: `${tpl.title} · ${modeLabel}`,
          description: `Cumulative reinforcement & timed execution on ${tpl.subjectName} (${tpl.categoryName}).`,
          taskType: cycleNo % 2 === 1 ? "practice" : "revision",
          priority: "medium",
          estMinutes: blockMins,
          isRevision: cycleNo % 2 === 0,
        });
        usedMinutes += blockMins;
        if (usedMinutes >= desiredSessionMins || dayTasks.length >= 2) break;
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
      purpose: primarySubjects.join(" & ") || "Targeted Revision & Mock Practice",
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
