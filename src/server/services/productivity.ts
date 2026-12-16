import { and, asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { recalculatePlanRollups } from "@/server/services/plans";
import { awardXpAndSync } from "@/server/services/gamification";
import { getTodayIsoLocal } from "@/lib/utils";
import { addDaysIso } from "@/engine/workload";
import type {
  PracticeRecordCreateSchema,
  TimerHeartbeatSchema,
  UserSettingsSchema,
} from "@/lib/validations/planly";
import type { z } from "zod";
import type { TimerState } from "@/types/planly";

export function computeStudyStreakDays(
  activityDatesIso: string[],
  todayIso: string
): number {
  const activeSet = new Set(activityDatesIso);
  let streak = 0;
  let cursor = activeSet.has(todayIso) ? todayIso : addDaysIso(todayIso, -1);

  while (activeSet.has(cursor)) {
    streak++;
    cursor = addDaysIso(cursor, -1);
  }
  return streak;
}

export async function getDashboardOverview(userId: string) {
  const [profile, prefs, plans, tasks, sessions, practice, milestones] =
    await Promise.all([
      db.query.profiles.findFirst({ where: eq(schema.profiles.id, userId) }),
      db.query.userPreferences.findFirst({
        where: eq(schema.userPreferences.userId, userId),
      }),
      db
        .select()
        .from(schema.studyPlans)
        .where(eq(schema.studyPlans.userId, userId))
        .orderBy(desc(schema.studyPlans.updatedAt)),
      db
        .select()
        .from(schema.studyTasks)
        .where(eq(schema.studyTasks.userId, userId)),
      db
        .select()
        .from(schema.studySessions)
        .where(eq(schema.studySessions.userId, userId))
        .orderBy(desc(schema.studySessions.startedAt)),
      db
        .select()
        .from(schema.practiceRecords)
        .where(eq(schema.practiceRecords.userId, userId))
        .orderBy(desc(schema.practiceRecords.solvedAt)),
      db
        .select()
        .from(schema.milestones)
        .where(eq(schema.milestones.userId, userId))
        .orderBy(asc(schema.milestones.targetDate)),
    ]);

  const todayIso = getTodayIsoLocal(profile?.timezone ?? "UTC");
  const activePlan = plans.find((p) => p.status === "active") ?? plans[0] ?? null;

  const days = activePlan
    ? await db
        .select()
        .from(schema.studyDays)
        .where(
          and(
            eq(schema.studyDays.planId, activePlan.id),
            eq(schema.studyDays.userId, userId)
          )
        )
        .orderBy(asc(schema.studyDays.planDayNo))
    : [];

  const sprints = activePlan
    ? await db
        .select()
        .from(schema.weeklySprints)
        .where(
          and(
            eq(schema.weeklySprints.planId, activePlan.id),
            eq(schema.weeklySprints.userId, userId)
          )
        )
        .orderBy(asc(schema.weeklySprints.sprintNo))
    : [];

  const todayDay = days.find((d) => d.calendarDate === todayIso) ?? null;
  const todayTasks = todayDay
    ? tasks
        .filter((t) => t.dayId === todayDay.id && t.status !== "backlog")
        .sort((a, b) => a.rank - b.rank)
    : [];

  const todayCompletedCount = todayTasks.filter(
    (t) => t.status === "completed"
  ).length;
  const todayCompletionPercent =
    todayTasks.length > 0
      ? Math.round((todayCompletedCount / todayTasks.length) * 100)
      : 0;

  const planTasks = activePlan
    ? tasks.filter((t) => t.planId === activePlan.id)
    : [];
  const overallCompletedTasks = planTasks.filter(
    (t) => t.status === "completed"
  ).length;
  const overallProgressPercent =
    planTasks.length > 0
      ? Math.round((overallCompletedTasks / planTasks.length) * 100)
      : 0;

  const overdueDayIds = new Set(
    days
      .filter((d) => d.calendarDate < todayIso && !d.isDayOff && d.status !== "vacation")
      .map((d) => d.id)
  );
  const overdueTasks = planTasks.filter(
    (t) =>
      overdueDayIds.has(t.dayId) &&
      (t.status === "not_started" || t.status === "in_progress")
  );

  const currentSprint =
    sprints.find((s) => s.status === "active" || s.status === "catch_up") ??
    sprints[0] ??
    null;

  // Compute study streak from completed tasks, sessions >= 5m, and practice logs
  const activeDates: string[] = [];
  for (const t of tasks) {
    if (t.completedAt) activeDates.push(t.completedAt.toISOString().slice(0, 10));
  }
  for (const s of sessions) {
    if (s.activeSeconds >= 300) {
      activeDates.push(s.startedAt.toISOString().slice(0, 10));
    }
  }
  for (const p of practice) {
    activeDates.push(p.solvedAt.toISOString().slice(0, 10));
  }
  const streakDays = computeStudyStreakDays(activeDates, todayIso);

  const totalStudyMinutes = Math.round(
    sessions.reduce((s, sess) => s + sess.activeSeconds, 0) / 60
  );

  return {
    profile,
    prefs,
    todayIso,
    plans,
    activePlan,
    currentSprint,
    todayDay,
    todayTasks,
    todayCompletionPercent,
    overallProgressPercent,
    overallCompletedTasks,
    overallTotalTasks: planTasks.length,
    overdueTasks,
    streakDays,
    totalStudyMinutes,
    upcomingMilestones: milestones
      .filter((m) => m.status === "upcoming")
      .slice(0, 4),
    recentPractice: practice.slice(0, 5),
  };
}

export async function listPracticeRecords(userId: string) {
  const [records, subjectsList, topicsList, tasksList] = await Promise.all([
    db
      .select()
      .from(schema.practiceRecords)
      .where(eq(schema.practiceRecords.userId, userId))
      .orderBy(desc(schema.practiceRecords.solvedAt)),
    db.select().from(schema.subjects).orderBy(asc(schema.subjects.displayOrder)),
    db.select().from(schema.topics).orderBy(asc(schema.topics.priorityRank)),
    db
      .select({
        id: schema.studyTasks.id,
        planId: schema.studyTasks.planId,
        title: schema.studyTasks.title,
        subjectId: schema.studyTasks.subjectId,
        topicId: schema.studyTasks.topicId,
        status: schema.studyTasks.status,
      })
      .from(schema.studyTasks)
      .where(eq(schema.studyTasks.userId, userId)),
  ]);

  const subjectMap = new Map(subjectsList.map((s) => [s.id, s]));
  const topicMap = new Map(topicsList.map((t) => [t.id, t]));

  return {
    records: records.map((r) => ({
      ...r,
      subjectName: subjectMap.get(r.subjectId)?.name ?? "Unknown",
      topicTitle: r.topicId ? topicMap.get(r.topicId)?.title ?? null : null,
    })),
    subjects: subjectsList,
    topics: topicsList,
    availableTasks: tasksList.filter(
      (t) => t.status !== "completed" && t.status !== "skipped"
    ),
  };
}

export async function createPracticeRecord(
  userId: string,
  input: z.infer<typeof PracticeRecordCreateSchema>
) {
  const created = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(schema.practiceRecords)
      .values({
        userId,
        planId: input.planId ?? null,
        taskId: input.taskId ?? null,
        subjectId: input.subjectId,
        topicId: input.topicId ?? null,
        problemTitle: input.problemTitle,
        difficulty: input.difficulty,
        isCorrect: input.isCorrect,
        attempts: input.attempts,
        durationMinutes: input.durationMinutes,
        notes: input.notes ?? null,
      })
      .returning();

    if (input.taskId) {
      const linkedTask = await tx.query.studyTasks.findFirst({
        where: and(
          eq(schema.studyTasks.id, input.taskId),
          eq(schema.studyTasks.userId, userId)
        ),
      });
      if (linkedTask) {
        const nextMinutes = linkedTask.actualMinutes + input.durationMinutes;
        await tx
          .update(schema.studyTasks)
          .set({
            actualMinutes: nextMinutes,
            status: input.isCorrect ? "completed" : "in_progress",
            completedAt: input.isCorrect ? new Date() : linkedTask.completedAt,
            updatedAt: new Date(),
          })
          .where(eq(schema.studyTasks.id, linkedTask.id));

        await recalculatePlanRollups(tx, userId, linkedTask.planId);
      }
    }

    return inserted;
  });

  if (input.isCorrect) {
    const normalizedKey = input.problemTitle.toLowerCase().trim().slice(0, 80);
    await awardXpAndSync({
      userId,
      eventKey: `practice:${input.subjectId}:${normalizedKey}`,
      sourceType: "practice_problem",
      sourceId: String(created.id),
      xpAmount: input.difficulty === "hard" ? 40 : input.difficulty === "medium" ? 25 : 15,
      description: `Solved practice problem: ${input.problemTitle}`,
    });
  }

  return created;
}

export async function getActiveOrLatestSession(userId: string) {
  const sessions = await db
    .select()
    .from(schema.studySessions)
    .where(eq(schema.studySessions.userId, userId))
    .orderBy(desc(schema.studySessions.startedAt))
    .limit(20);

  const openSession =
    sessions.find((s) => s.timerState !== "stopped") ?? null;

  return { openSession, history: sessions };
}

export async function startOrResumeTimerSession(
  userId: string,
  input: {
    sessionId?: number;
    planId?: number | null;
    taskId?: number | null;
    subjectId?: number | null;
  }
) {
  if (input.sessionId) {
    const existing = await db.query.studySessions.findFirst({
      where: and(
        eq(schema.studySessions.id, input.sessionId),
        eq(schema.studySessions.userId, userId)
      ),
    });
    if (!existing) throw new Error("Study session not found.");
    const [resumed] = await db
      .update(schema.studySessions)
      .set({
        timerState: "running",
        lastHeartbeatAt: new Date(),
      })
      .where(eq(schema.studySessions.id, existing.id))
      .returning();
    return resumed;
  }

  // Pause any other running session first to avoid concurrent double counting
  await db
    .update(schema.studySessions)
    .set({ timerState: "paused_manual" })
    .where(
      and(
        eq(schema.studySessions.userId, userId),
        eq(schema.studySessions.timerState, "running")
      )
    );

  const [created] = await db
    .insert(schema.studySessions)
    .values({
      userId,
      planId: input.planId ?? null,
      taskId: input.taskId ?? null,
      subjectId: input.subjectId ?? null,
      timerState: "running",
      activeSeconds: 0,
      lastSequence: 0,
    })
    .returning();

  if (input.taskId) {
    await db
      .update(schema.studyTasks)
      .set({ status: "in_progress", lastSessionAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(schema.studyTasks.id, input.taskId),
          eq(schema.studyTasks.userId, userId),
          eq(schema.studyTasks.status, "not_started")
        )
      );
  }

  return created;
}

export async function heartbeatTimerSession(
  userId: string,
  input: z.infer<typeof TimerHeartbeatSchema>
) {
  const existing = await db.query.studySessions.findFirst({
    where: and(
      eq(schema.studySessions.id, input.sessionId),
      eq(schema.studySessions.userId, userId)
    ),
  });
  if (!existing) throw new Error("Session not found.");
  if (existing.timerState !== "running") return existing;

  // Monotonic sequence & activeSeconds guard so paused/stale walls never overwrite progress
  if (input.sequence <= existing.lastSequence) return existing;

  const safeSeconds = Math.max(existing.activeSeconds, input.activeSeconds);

  const [updated] = await db
    .update(schema.studySessions)
    .set({
      activeSeconds: safeSeconds,
      lastSequence: input.sequence,
      lastHeartbeatAt: new Date(),
    })
    .where(eq(schema.studySessions.id, existing.id))
    .returning();

  return updated;
}

export async function transitionTimerSession(
  userId: string,
  sessionId: number,
  targetState: TimerState,
  activeSeconds?: number
) {
  const existing = await db.query.studySessions.findFirst({
    where: and(
      eq(schema.studySessions.id, sessionId),
      eq(schema.studySessions.userId, userId)
    ),
  });
  if (!existing) throw new Error("Session not found.");

  const finalSeconds = Math.max(
    existing.activeSeconds,
    activeSeconds ?? existing.activeSeconds
  );

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(schema.studySessions)
      .set({
        timerState: targetState,
        activeSeconds: finalSeconds,
        endedAt: targetState === "stopped" ? new Date() : existing.endedAt,
        lastHeartbeatAt: new Date(),
      })
      .where(eq(schema.studySessions.id, sessionId))
      .returning();

    if (targetState === "stopped" && existing.taskId && finalSeconds >= 60) {
      const sessionMins = Math.round(finalSeconds / 60);
      const task = await tx.query.studyTasks.findFirst({
        where: and(
          eq(schema.studyTasks.id, existing.taskId),
          eq(schema.studyTasks.userId, userId)
        ),
      });
      if (task) {
        await tx
          .update(schema.studyTasks)
          .set({
            actualMinutes: task.actualMinutes + sessionMins,
            lastSessionAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(schema.studyTasks.id, task.id));
        await recalculatePlanRollups(tx, userId, task.planId);
      }
    }

    return updated;
  });
}

export async function getAnalyticsSummary(userId: string) {
  const [plans, sprints, tasks, sessions, practice, subjectsList, days] =
    await Promise.all([
      db.select().from(schema.studyPlans).where(eq(schema.studyPlans.userId, userId)),
      db
        .select()
        .from(schema.weeklySprints)
        .where(eq(schema.weeklySprints.userId, userId))
        .orderBy(asc(schema.weeklySprints.sprintNo)),
      db.select().from(schema.studyTasks).where(eq(schema.studyTasks.userId, userId)),
      db
        .select()
        .from(schema.studySessions)
        .where(eq(schema.studySessions.userId, userId))
        .orderBy(desc(schema.studySessions.startedAt)),
      db
        .select()
        .from(schema.practiceRecords)
        .where(eq(schema.practiceRecords.userId, userId)),
      db.select().from(schema.subjects).orderBy(asc(schema.subjects.displayOrder)),
      db.select().from(schema.studyDays).where(eq(schema.studyDays.userId, userId)),
    ]);

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === "completed").length;
  const skippedTasks = tasks.filter((t) => t.status === "skipped").length;
  const missedDaysCount = days.filter((d) => d.status === "missed").length;
  const backlogTasksCount = tasks.filter((t) => t.status === "backlog").length;

  const subjectBreakdown = subjectsList
    .map((sub) => {
      const subTasks = tasks.filter((t) => t.subjectId === sub.id);
      if (subTasks.length === 0) return null;
      const done = subTasks.filter((t) => t.status === "completed").length;
      const estHours = Number(
        (subTasks.reduce((s, t) => s + t.estMinutes, 0) / 60).toFixed(1)
      );
      const actualHours = Number(
        (subTasks.reduce((s, t) => s + t.actualMinutes, 0) / 60).toFixed(1)
      );
      return {
        subjectId: sub.id,
        subjectName: sub.name,
        totalTasks: subTasks.length,
        completedTasks: done,
        completionPercent: Math.round((done / subTasks.length) * 100),
        estHours,
        actualHours,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const weeklyPerformance = sprints.map((sp) => {
    const spTasks = tasks.filter((t) => t.sprintId === sp.id);
    const done = spTasks.filter((t) => t.status === "completed").length;
    return {
      sprintLabel: `Sprint ${sp.sprintNo}`,
      plannedHours: Number((sp.totalEstMinutes / 60).toFixed(1)),
      actualHours: Number((sp.totalActualMinutes / 60).toFixed(1)),
      completedTasks: done,
      totalTasks: spTasks.length,
    };
  });

  const practiceStats = {
    totalSolved: practice.length,
    correctCount: practice.filter((p) => p.isCorrect).length,
    accuracyPercent:
      practice.length > 0
        ? Math.round(
            (practice.filter((p) => p.isCorrect).length / practice.length) * 100
          )
        : 0,
    byDifficulty: {
      easy: practice.filter((p) => p.difficulty === "easy").length,
      medium: practice.filter((p) => p.difficulty === "medium").length,
      hard: practice.filter((p) => p.difficulty === "hard").length,
    },
  };

  return {
    plansCount: plans.length,
    overallCompletionPercent:
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    completedTasks,
    totalTasks,
    skippedTasks,
    missedDaysCount,
    backlogTasksCount,
    totalTimerHours: Number(
      (sessions.reduce((s, x) => s + x.activeSeconds, 0) / 3600).toFixed(1)
    ),
    subjectBreakdown,
    weeklyPerformance,
    practiceStats,
    recentSessions: sessions.slice(0, 15),
  };
}

export async function getUserSettings(userId: string) {
  const [profile, prefs] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(schema.profiles.id, userId) }),
    db.query.userPreferences.findFirst({
      where: eq(schema.userPreferences.userId, userId),
    }),
  ]);
  return { profile, prefs };
}

export async function updateUserSettings(
  userId: string,
  input: z.infer<typeof UserSettingsSchema>
) {
  return db.transaction(async (tx) => {
    const [profile] = await tx
      .update(schema.profiles)
      .set({
        fullName: input.fullName,
        timezone: input.timezone,
        preferredLanguage: input.preferredLanguage,
        themePreference: input.themePreference,
        updatedAt: new Date(),
      })
      .where(eq(schema.profiles.id, userId))
      .returning();

    const [prefs] = await tx
      .insert(schema.userPreferences)
      .values({
        userId,
        dailyReminderEnabled: input.dailyReminderEnabled,
        missedDayAlertEnabled: input.missedDayAlertEnabled,
        sprintWrapUpAlertEnabled: input.sprintWrapUpAlertEnabled,
        reminderTime: input.reminderTime,
        inactivityPauseEnabled: input.inactivityPauseEnabled,
        inactivityPauseMinutes: input.inactivityPauseMinutes,
        streakTargetMinutes: input.streakTargetMinutes,
        defaultStudyTime: input.defaultStudyTime,
        defaultAvailability: input.defaultAvailability,
      })
      .onConflictDoUpdate({
        target: schema.userPreferences.userId,
        set: {
          dailyReminderEnabled: input.dailyReminderEnabled,
          missedDayAlertEnabled: input.missedDayAlertEnabled,
          sprintWrapUpAlertEnabled: input.sprintWrapUpAlertEnabled,
          reminderTime: input.reminderTime,
          inactivityPauseEnabled: input.inactivityPauseEnabled,
          inactivityPauseMinutes: input.inactivityPauseMinutes,
          streakTargetMinutes: input.streakTargetMinutes,
          defaultStudyTime: input.defaultStudyTime,
          defaultAvailability: input.defaultAvailability,
          updatedAt: new Date(),
        },
      })
      .returning();

    return { profile, prefs };
  });
}
