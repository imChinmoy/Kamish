import type {
  CatchUpStrategy,
  DayStatus,
  SprintStatus,
  TaskStatus,
  WeeklyAvailability,
} from "@/types/planly";
import { addDaysIso, diffDaysIso, weekdayKeyFromIso } from "@/engine/workload";

export interface RecoverableTask {
  id: number;
  dayId: number;
  sprintId: number;
  title: string;
  status: TaskStatus;
  estMinutes: number;
  actualMinutes: number;
  rank: number;
  isCarriedForward: boolean;
  isBacklog: boolean;
}

export interface RecoverableDay {
  id: number;
  sprintId: number;
  planDayNo: number;
  sprintDayNo: number;
  calendarDate: string;
  status: DayStatus;
  availableMinutes: number;
  estMinutes: number;
  actualMinutes: number;
  isDayOff: boolean;
  isCatchUpDay: boolean;
}

export interface RecoverableSprint {
  id: number;
  sprintNo: number;
  status: SprintStatus;
  plannedStartDate: string;
  plannedEndDate: string;
  totalEstMinutes: number;
}

export interface MissedWorkSummary {
  required: boolean;
  missedDaysCount: number;
  pendingTasksCount: number;
  estimatedCatchUpMinutes: number;
  overdueTasks: RecoverableTask[];
  missedDayIds: number[];
}

const TERMINAL_OR_CLOSED_TASK_STATUSES = new Set<TaskStatus>([
  "completed",
  "skipped",
  "backlog",
  "moved_to_next_day",
]);

export function detectMissedWork(
  days: RecoverableDay[],
  tasks: RecoverableTask[],
  todayIso: string
): MissedWorkSummary {
  const overdueDays = days.filter(
    (d) =>
      !d.isDayOff &&
      d.status !== "vacation" &&
      d.calendarDate < todayIso
  );

  const overdueDayIds = new Set(overdueDays.map((d) => d.id));
  const overdueTasks = tasks.filter(
    (t) =>
      overdueDayIds.has(t.dayId) &&
      !TERMINAL_OR_CLOSED_TASK_STATUSES.has(t.status)
  );

  const affectedDayIds = new Set(overdueTasks.map((t) => t.dayId));
  const estimatedCatchUpMinutes = overdueTasks.reduce(
    (sum, t) => sum + Math.max(0, t.estMinutes),
    0
  );

  return {
    required: overdueTasks.length > 0,
    missedDaysCount: affectedDayIds.size,
    pendingTasksCount: overdueTasks.length,
    estimatedCatchUpMinutes,
    overdueTasks,
    missedDayIds: Array.from(affectedDayIds),
  };
}

export interface CatchUpPlanResult {
  strategy: CatchUpStrategy;
  shiftedDaysCount: number;
  backlogCount: number;
  rebalancedCount: number;
  newCompletionDate: string;
  dayAssignments: Array<{
    taskId: number;
    targetDayId: number | null; // null when creating new catch-up day
    targetDate: string;
    newStatus: TaskStatus;
    isCarriedForward: boolean;
    isBacklog: boolean;
  }>;
  shiftedDatesByDayId: Record<number, string>;
  newCatchUpDays: Array<{
    calendarDate: string;
    sprintId: number;
    tasks: RecoverableTask[];
  }>;
}

/**
 * Computes a deterministic recovery plan for overdue incomplete tasks:
 * - `move_to_backlog`: preserves remaining schedule and flags overdue tasks as backlog.
 * - `add_catch_up_day`: packs overdue tasks into catch-up day(s) starting today and
 *   shifts uncompleted future days forward in order.
 * - `rebalance_remaining`: spreads overdue tasks across upcoming active days without
 *   exceeding a safe +35% / +45m daily overload ceiling, respecting original deadline when possible.
 */
export function computeCatchUpRecovery(input: {
  days: RecoverableDay[];
  tasks: RecoverableTask[];
  availability: WeeklyAvailability;
  todayIso: string;
  strategy: CatchUpStrategy;
}): CatchUpPlanResult {
  const summary = detectMissedWork(input.days, input.tasks, input.todayIso);
  const sortedDays = [...input.days].sort((a, b) => a.planDayNo - b.planDayNo);
  const lastDate = sortedDays[sortedDays.length - 1]?.calendarDate ?? input.todayIso;

  if (!summary.required) {
    return {
      strategy: input.strategy,
      shiftedDaysCount: 0,
      backlogCount: 0,
      rebalancedCount: 0,
      newCompletionDate: lastDate,
      dayAssignments: [],
      shiftedDatesByDayId: {},
      newCatchUpDays: [],
    };
  }

  if (input.strategy === "move_to_backlog") {
    return {
      strategy: "move_to_backlog",
      shiftedDaysCount: 0,
      backlogCount: summary.overdueTasks.length,
      rebalancedCount: 0,
      newCompletionDate: lastDate,
      dayAssignments: summary.overdueTasks.map((t) => ({
        taskId: t.id,
        targetDayId: t.dayId,
        targetDate:
          sortedDays.find((d) => d.id === t.dayId)?.calendarDate ?? input.todayIso,
        newStatus: "backlog",
        isCarriedForward: false,
        isBacklog: true,
      })),
      shiftedDatesByDayId: {},
      newCatchUpDays: [],
    };
  }

  const upcomingActiveDays = sortedDays.filter(
    (d) => d.calendarDate >= input.todayIso && !d.isDayOff && d.status !== "vacation"
  );

  if (input.strategy === "rebalance_remaining" && upcomingActiveDays.length > 0) {
    // Spread overdue tasks across upcoming days using spare capacity + safe 35% cap
    const dayLoad = new Map<number, number>();
    for (const d of upcomingActiveDays) {
      const existingMins = input.tasks
        .filter((t) => t.dayId === d.id && t.status !== "skipped" && t.status !== "backlog")
        .reduce((s, t) => s + t.estMinutes, 0);
      dayLoad.set(d.id, existingMins);
    }

    const assignments: CatchUpPlanResult["dayAssignments"] = [];
    let rebalancedCount = 0;

    for (const task of summary.overdueTasks) {
      // Pick the upcoming day with the lowest load ratio (existing / cap)
      const candidateDays = [...upcomingActiveDays].sort((a, b) => {
        const capA = Math.max(30, a.availableMinutes);
        const capB = Math.max(30, b.availableMinutes);
        const ratioA = (dayLoad.get(a.id) ?? 0) / capA;
        const ratioB = (dayLoad.get(b.id) ?? 0) / capB;
        return ratioA - ratioB || a.planDayNo - b.planDayNo;
      });

      const best = candidateDays[0];
      const maxAllowed = Math.round(Math.max(45, best.availableMinutes) * 1.4);
      const currentLoad = dayLoad.get(best.id) ?? 0;

      if (currentLoad + task.estMinutes <= maxAllowed) {
        dayLoad.set(best.id, currentLoad + task.estMinutes);
        assignments.push({
          taskId: task.id,
          targetDayId: best.id,
          targetDate: best.calendarDate,
          newStatus: "not_started",
          isCarriedForward: true,
          isBacklog: false,
        });
        rebalancedCount++;
      } else {
        // Protect future days from extreme overload by moving overflow to backlog
        assignments.push({
          taskId: task.id,
          targetDayId: task.dayId,
          targetDate:
            sortedDays.find((d) => d.id === task.dayId)?.calendarDate ?? input.todayIso,
          newStatus: "backlog",
          isCarriedForward: false,
          isBacklog: true,
        });
      }
    }

    return {
      strategy: "rebalance_remaining",
      shiftedDaysCount: 0,
      backlogCount: assignments.filter((a) => a.isBacklog).length,
      rebalancedCount,
      newCompletionDate: lastDate,
      dayAssignments: assignments,
      shiftedDatesByDayId: {},
      newCatchUpDays: [],
    };
  }

  // Strategy: add_catch_up_day — allocate catch-up day(s) starting today and shift future days
  const todayCap = Math.max(
    60,
    input.availability[weekdayKeyFromIso(input.todayIso)] || 120
  );
  const catchUpBuckets: RecoverableTask[][] = [];
  let currentBucket: RecoverableTask[] = [];
  let bucketMins = 0;

  for (const t of summary.overdueTasks) {
    if (currentBucket.length > 0 && bucketMins + t.estMinutes > todayCap) {
      catchUpBuckets.push(currentBucket);
      currentBucket = [];
      bucketMins = 0;
    }
    currentBucket.push(t);
    bucketMins += t.estMinutes;
  }
  if (currentBucket.length > 0) catchUpBuckets.push(currentBucket);

  const shiftDays = catchUpBuckets.length;
  const targetSprintId =
    upcomingActiveDays[0]?.sprintId ?? sortedDays[sortedDays.length - 1].sprintId;

  const newCatchUpDays = catchUpBuckets.map((bucket, idx) => ({
    calendarDate: addDaysIso(input.todayIso, idx),
    sprintId: targetSprintId,
    tasks: bucket,
  }));

  const shiftedDatesByDayId: Record<number, string> = {};
  let maxEndDate = newCatchUpDays[newCatchUpDays.length - 1]?.calendarDate ?? lastDate;

  for (const d of sortedDays) {
    if (d.calendarDate >= input.todayIso) {
      const shifted = addDaysIso(d.calendarDate, shiftDays);
      shiftedDatesByDayId[d.id] = shifted;
      if (shifted > maxEndDate) maxEndDate = shifted;
    }
  }

  return {
    strategy: "add_catch_up_day",
    shiftedDaysCount: shiftDays,
    backlogCount: 0,
    rebalancedCount: summary.overdueTasks.length,
    newCompletionDate: maxEndDate,
    dayAssignments: [],
    shiftedDatesByDayId,
    newCatchUpDays,
  };
}

export interface AvailabilityAdjustmentPreview {
  oldCompletionDate: string;
  newCompletionDate: string;
  daysDelta: number;
  remainingTasksCount: number;
  remainingMinutes: number;
  repurchasedSchedule: Array<{
    calendarDate: string;
    availableMinutes: number;
    isDayOff: boolean;
    taskIds: number[];
    estMinutes: number;
  }>;
}

/**
 * Previews re-packing all uncompleted tasks from `todayIso` forward using updated weekly hours,
 * without touching completed/skipped tasks or past days.
 */
export function previewAvailabilityAdjustment(input: {
  days: RecoverableDay[];
  tasks: RecoverableTask[];
  currentCompletionDate: string;
  newAvailability: WeeklyAvailability;
  todayIso: string;
}): AvailabilityAdjustmentPreview {
  const sortedDays = [...input.days].sort((a, b) => a.planDayNo - b.planDayNo);
  const completedDayIds = new Set(
    sortedDays.filter((d) => d.calendarDate < input.todayIso).map((d) => d.id)
  );

  // Preserve task order across remaining uncompleted tasks
  const remainingTasks = [...input.tasks]
    .filter(
      (t) =>
        t.status !== "completed" &&
        t.status !== "skipped" &&
        (!completedDayIds.has(t.dayId) || t.status === "not_started" || t.status === "in_progress")
    )
    .sort((a, b) => a.dayId - b.dayId || a.rank - b.rank);

  const remainingMinutes = remainingTasks.reduce((s, t) => s + t.estMinutes, 0);
  const schedule: AvailabilityAdjustmentPreview["repurchasedSchedule"] = [];
  let cursor = 0;
  let offset = 0;

  while (cursor < remainingTasks.length && offset < 730) {
    const calendarDate = addDaysIso(input.todayIso, offset);
    const cap = Math.max(0, input.newAvailability[weekdayKeyFromIso(calendarDate)] ?? 0);

    if (cap === 0) {
      schedule.push({
        calendarDate,
        availableMinutes: 0,
        isDayOff: true,
        taskIds: [],
        estMinutes: 0,
      });
      offset++;
      continue;
    }

    const dayTaskIds: number[] = [];
    let used = 0;

    while (cursor < remainingTasks.length) {
      const next = remainingTasks[cursor];
      if (used + next.estMinutes <= cap || dayTaskIds.length === 0) {
        dayTaskIds.push(next.id);
        used += next.estMinutes;
        cursor++;
      } else {
        break;
      }
    }

    schedule.push({
      calendarDate,
      availableMinutes: cap,
      isDayOff: false,
      taskIds: dayTaskIds,
      estMinutes: used,
    });
    offset++;
  }

  const newCompletionDate =
    schedule[schedule.length - 1]?.calendarDate ?? input.currentCompletionDate;

  return {
    oldCompletionDate: input.currentCompletionDate,
    newCompletionDate,
    daysDelta: diffDaysIso(input.currentCompletionDate, newCompletionDate),
    remainingTasksCount: remainingTasks.length,
    remainingMinutes,
    repurchasedSchedule: schedule,
  };
}
