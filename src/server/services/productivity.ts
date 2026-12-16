import { and, asc, desc, eq, notInArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { recalculatePlanRollups } from "@/server/services/plans";
import { awardXpAndSync } from "@/server/services/gamification";
import { getAllSubjectsWithTopics } from "@/server/repositories/curriculum";
import {
  RedisKeys,
  cacheGetOrSet,
  invalidateUserOverviewCaches,
  invalidateUserPreferencesCaches,
} from "@/lib/redis";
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
  return await cacheGetOrSet(
    RedisKeys.userDashboard(userId),
    { ttlSeconds: 90, swrSeconds: 30 },
    async () => {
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
            .select({
              id: schema.studyTasks.id,
              planId: schema.studyTasks.planId,
              dayId: schema.studyTasks.dayId,
              sprintId: schema.studyTasks.sprintId,
              subjectId: schema.studyTasks.subjectId,
              title: schema.studyTasks.title,
              status: schema.studyTasks.status,
              rank: schema.studyTasks.rank,
              estMinutes: schema.studyTasks.estMinutes,
              actualMinutes: schema.studyTasks.actualMinutes,
              completedAt: schema.studyTasks.completedAt,
              taskType: schema.studyTasks.taskType,
            })
            .from(schema.studyTasks)
            .where(eq(schema.studyTasks.userId, userId)),
          db
            .select({
              id: schema.studySessions.id,
              activeSeconds: schema.studySessions.activeSeconds,
              startedAt: schema.studySessions.startedAt,
            })
            .from(schema.studySessions)
            .where(eq(schema.studySessions.userId, userId))
            .orderBy(desc(schema.studySessions.startedAt))
            .limit(300),
          db
            .select()
            .from(schema.practiceRecords)
            .where(eq(schema.practiceRecords.userId, userId))
            .orderBy(desc(schema.practiceRecords.solvedAt))
            .limit(200),
          db
            .select()
            .from(schema.milestones)
            .where(
              and(
                eq(schema.milestones.userId, userId),
                eq(schema.milestones.status, "upcoming")
              )
            )
            .orderBy(asc(schema.milestones.targetDate))
            .limit(4),
        ]);

      const todayIso = getTodayIsoLocal(profile?.timezone ?? "UTC");
      const activePlan = plans.find((p) => p.status === "active") ?? plans[0] ?? null;

      const [days, sprints] = activePlan
        ? await Promise.all([
            db
              .select()
              .from(schema.studyDays)
              .where(
                and(
                  eq(schema.studyDays.planId, activePlan.id),
                  eq(schema.studyDays.userId, userId)
                )
              )
              .orderBy(asc(schema.studyDays.planDayNo)),
            db
              .select()
              .from(schema.weeklySprints)
              .where(
                and(
                  eq(schema.weeklySprints.planId, activePlan.id),
                  eq(schema.weeklySprints.userId, userId)
                )
              )
              .orderBy(asc(schema.weeklySprints.sprintNo)),
          ])
        : [[], []];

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
          .filter(
            (d) =>
              d.calendarDate < todayIso && !d.isDayOff && d.status !== "vacation"
          )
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
        upcomingMilestones: milestones,
        recentPractice: practice.slice(0, 5),
      };
    }
  );
}

export async function listPracticeRecords(userId: string) {
  const [records, subjectsCatalog, tasksList] = await Promise.all([
    db
      .select()
      .from(schema.practiceRecords)
      .where(eq(schema.practiceRecords.userId, userId))
      .orderBy(desc(schema.practiceRecords.solvedAt))
      .limit(200),
    getAllSubjectsWithTopics(),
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
      .where(
        and(
          eq(schema.studyTasks.userId, userId),
          notInArray(schema.studyTasks.status, ["completed", "skipped"])
        )
      )
      .limit(100),
  ]);

  const subjectsList = subjectsCatalog.map((s) => {
    const { topics: _topics, ...rest } = s;
    void _topics;
    return rest;
  });
  const topicsList = subjectsCatalog.flatMap((s) => s.topics);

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
    availableTasks: tasksList,
  };
}

export async function createPracticeRecord(
  userId: string,
  input: z.infer<typeof PracticeRecordCreateSchema>
) {
  const created = await db.transaction(async (tx) => {
    if (input.planId) {
      const ownedPlan = await tx.query.studyPlans.findFirst({
        columns: { id: true },
        where: and(
          eq(schema.studyPlans.id, input.planId),
          eq(schema.studyPlans.userId, userId)
        ),
      });
      if (!ownedPlan) {
        throw new Error("Study plan not found or access denied.");
      }
    }

    let linkedTask:
      | {
          id: number;
          planId: number;
          actualMinutes: number;
          completedAt: Date | null;
        }
      | undefined;

    if (input.taskId) {
      linkedTask = await tx.query.studyTasks.findFirst({
        columns: {
          id: true,
          planId: true,
          actualMinutes: true,
          completedAt: true,
        },
        where: and(
          eq(schema.studyTasks.id, input.taskId),
          eq(schema.studyTasks.userId, userId)
        ),
      });
      if (!linkedTask) {
        throw new Error("Linked task not found or access denied.");
      }
    }

    const [inserted] = await tx
      .insert(schema.practiceRecords)
      .values({
        userId,
        planId: input.planId ?? linkedTask?.planId ?? null,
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
        .where(
          and(
            eq(schema.studyTasks.id, linkedTask.id),
            eq(schema.studyTasks.userId, userId)
          )
        );

      await recalculatePlanRollups(tx, userId, linkedTask.planId);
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
      xpAmount:
        input.difficulty === "hard" ? 40 : input.difficulty === "medium" ? 25 : 15,
      description: `Solved practice problem: ${input.problemTitle}`,
    });
  } else {
    await invalidateUserOverviewCaches(userId, false);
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
      .where(
        and(
          eq(schema.studySessions.id, existing.id),
          eq(schema.studySessions.userId, userId)
        )
      )
      .returning();
    await invalidateUserOverviewCaches(userId, false);
    return resumed;
  }

  const created = await db.transaction(async (tx) => {
    if (input.planId) {
      const ownedPlan = await tx.query.studyPlans.findFirst({
        columns: { id: true },
        where: and(
          eq(schema.studyPlans.id, input.planId),
          eq(schema.studyPlans.userId, userId)
        ),
      });
      if (!ownedPlan) throw new Error("Study plan not found.");
    }

    if (input.taskId) {
      const ownedTask = await tx.query.studyTasks.findFirst({
        columns: { id: true },
        where: and(
          eq(schema.studyTasks.id, input.taskId),
          eq(schema.studyTasks.userId, userId)
        ),
      });
      if (!ownedTask) throw new Error("Study task not found.");
    }

    await tx
      .update(schema.studySessions)
      .set({ timerState: "paused_manual" })
      .where(
        and(
          eq(schema.studySessions.userId, userId),
          eq(schema.studySessions.timerState, "running")
        )
      );

    const [inserted] = await tx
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
      await tx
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

    return inserted;
  });

  await invalidateUserOverviewCaches(userId, false);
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

  if (input.sequence <= existing.lastSequence) return existing;

  const safeSeconds = Math.max(existing.activeSeconds, input.activeSeconds);

  const [updated] = await db
    .update(schema.studySessions)
    .set({
      activeSeconds: safeSeconds,
      lastSequence: input.sequence,
      lastHeartbeatAt: new Date(),
    })
    .where(
      and(
        eq(schema.studySessions.id, existing.id),
        eq(schema.studySessions.userId, userId)
      )
    )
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

  const updated = await db.transaction(async (tx) => {
    const [row] = await tx
      .update(schema.studySessions)
      .set({
        timerState: targetState,
        activeSeconds: finalSeconds,
        endedAt: targetState === "stopped" ? new Date() : existing.endedAt,
        lastHeartbeatAt: new Date(),
      })
      .where(
        and(
          eq(schema.studySessions.id, sessionId),
          eq(schema.studySessions.userId, userId)
        )
      )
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
          .where(
            and(
              eq(schema.studyTasks.id, task.id),
              eq(schema.studyTasks.userId, userId)
            )
          );
        await recalculatePlanRollups(tx, userId, task.planId);
      }
    }

    return row;
  });

  await invalidateUserOverviewCaches(userId, false);
  return updated;
}

export async function getAnalyticsSummary(userId: string) {
  return await cacheGetOrSet(
    RedisKeys.userAnalytics(userId),
    { ttlSeconds: 120, swrSeconds: 30 },
    async () => {
      const [plans, sprints, tasks, sessions, practice, subjectsCatalog, days] =
        await Promise.all([
          db
            .select({ id: schema.studyPlans.id })
            .from(schema.studyPlans)
            .where(eq(schema.studyPlans.userId, userId)),
          db
            .select()
            .from(schema.weeklySprints)
            .where(eq(schema.weeklySprints.userId, userId))
            .orderBy(asc(schema.weeklySprints.sprintNo)),
          db
            .select({
              id: schema.studyTasks.id,
              subjectId: schema.studyTasks.subjectId,
              sprintId: schema.studyTasks.sprintId,
              status: schema.studyTasks.status,
              estMinutes: schema.studyTasks.estMinutes,
              actualMinutes: schema.studyTasks.actualMinutes,
            })
            .from(schema.studyTasks)
            .where(eq(schema.studyTasks.userId, userId)),
          db
            .select()
            .from(schema.studySessions)
            .where(eq(schema.studySessions.userId, userId))
            .orderBy(desc(schema.studySessions.startedAt))
            .limit(200),
          db
            .select({
              isCorrect: schema.practiceRecords.isCorrect,
              difficulty: schema.practiceRecords.difficulty,
            })
            .from(schema.practiceRecords)
            .where(eq(schema.practiceRecords.userId, userId)),
          getAllSubjectsWithTopics(),
          db
            .select({ status: schema.studyDays.status })
            .from(schema.studyDays)
            .where(eq(schema.studyDays.userId, userId)),
        ]);

      const totalTasks = tasks.length;
      const completedTasks = tasks.filter((t) => t.status === "completed").length;
      const skippedTasks = tasks.filter((t) => t.status === "skipped").length;
      const missedDaysCount = days.filter((d) => d.status === "missed").length;
      const backlogTasksCount = tasks.filter((t) => t.status === "backlog").length;

      const subjectBreakdown = subjectsCatalog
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

      const correctCount = practice.filter((p) => p.isCorrect).length;
      const practiceStats = {
        totalSolved: practice.length,
        correctCount,
        accuracyPercent:
          practice.length > 0
            ? Math.round((correctCount / practice.length) * 100)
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
  );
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
  const res = await db.transaction(async (tx) => {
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

  await invalidateUserPreferencesCaches(userId);
  return res;
}
