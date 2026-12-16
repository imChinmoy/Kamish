import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { addDaysIso, diffDaysIso } from "@/engine/workload";
import { detectMissedWork } from "@/engine/recovery";
import type {
  CreatePersonalTaskSchema,
  SprintNoteUpsertSchema,
  TaskStatusUpdateSchema,
  UpdateTaskDetailsSchema,
} from "@/lib/validations/planly";
import type { z } from "zod";
import { getTodayIsoLocal } from "@/lib/utils";

export async function listUserPlans(userId: string) {
  const plans = await db
    .select()
    .from(schema.studyPlans)
    .where(eq(schema.studyPlans.userId, userId))
    .orderBy(desc(schema.studyPlans.updatedAt));

  const tasks = plans.length
    ? await db
        .select({
          planId: schema.studyTasks.planId,
          status: schema.studyTasks.status,
          estMinutes: schema.studyTasks.estMinutes,
          actualMinutes: schema.studyTasks.actualMinutes,
        })
        .from(schema.studyTasks)
        .where(eq(schema.studyTasks.userId, userId))
    : [];

  const sprints = plans.length
    ? await db
        .select({
          planId: schema.weeklySprints.planId,
          status: schema.weeklySprints.status,
          sprintNo: schema.weeklySprints.sprintNo,
        })
        .from(schema.weeklySprints)
        .where(eq(schema.weeklySprints.userId, userId))
    : [];

  return plans.map((plan) => {
    const planTasks = tasks.filter((t) => t.planId === plan.id);
    const totalTasks = planTasks.length;
    const completedTasks = planTasks.filter((t) => t.status === "completed").length;
    const planSprints = sprints.filter((s) => s.planId === plan.id);
    const completedSprints = planSprints.filter(
      (s) => s.status === "completed" || s.status === "completed_with_backlog"
    ).length;
    const activeSprint =
      planSprints.find((s) => s.status === "active" || s.status === "catch_up") ??
      planSprints[0];

    const percentCompleted =
      totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    return {
      ...plan,
      stats: {
        totalTasks,
        completedTasks,
        totalSprints: planSprints.length,
        completedSprints,
        currentSprintNo: activeSprint?.sprintNo ?? 1,
        percentCompleted,
      },
    };
  });
}

export async function getPlanWorkspaceData(userId: string, slug: string) {
  const plan = await db.query.studyPlans.findFirst({
    where: and(
      eq(schema.studyPlans.userId, userId),
      eq(schema.studyPlans.slug, slug)
    ),
  });
  if (!plan) return null;

  const profile = await db.query.profiles.findFirst({
    where: eq(schema.profiles.id, userId),
  });
  const todayIso = getTodayIsoLocal(profile?.timezone ?? "UTC");

  const [sprints, days, tasks, subjectsList, notes, milestones] = await Promise.all([
    db
      .select()
      .from(schema.weeklySprints)
      .where(
        and(
          eq(schema.weeklySprints.planId, plan.id),
          eq(schema.weeklySprints.userId, userId)
        )
      )
      .orderBy(asc(schema.weeklySprints.sprintNo)),
    db
      .select()
      .from(schema.studyDays)
      .where(
        and(
          eq(schema.studyDays.planId, plan.id),
          eq(schema.studyDays.userId, userId)
        )
      )
      .orderBy(asc(schema.studyDays.planDayNo)),
    db
      .select()
      .from(schema.studyTasks)
      .where(
        and(
          eq(schema.studyTasks.planId, plan.id),
          eq(schema.studyTasks.userId, userId)
        )
      )
      .orderBy(asc(schema.studyTasks.rank), asc(schema.studyTasks.id)),
    db.select().from(schema.subjects),
    db
      .select()
      .from(schema.sprintNotes)
      .where(
        and(
          eq(schema.sprintNotes.planId, plan.id),
          eq(schema.sprintNotes.userId, userId)
        )
      )
      .orderBy(desc(schema.sprintNotes.updatedAt)),
    db
      .select()
      .from(schema.milestones)
      .where(
        and(
          eq(schema.milestones.planId, plan.id),
          eq(schema.milestones.userId, userId)
        )
      )
      .orderBy(asc(schema.milestones.targetDate)),
  ]);

  const subjectById = new Map(subjectsList.map((s) => [s.id, s]));

  const catchUp = detectMissedWork(
    days.map((d) => ({
      id: d.id,
      sprintId: d.sprintId,
      planDayNo: d.planDayNo,
      sprintDayNo: d.sprintDayNo,
      calendarDate: d.calendarDate,
      status: d.status,
      availableMinutes: d.availableMinutes,
      estMinutes: d.estMinutes,
      actualMinutes: d.actualMinutes,
      isDayOff: d.isDayOff,
      isCatchUpDay: d.isCatchUpDay,
    })),
    tasks.map((t) => ({
      id: t.id,
      dayId: t.dayId,
      sprintId: t.sprintId,
      title: t.title,
      status: t.status,
      estMinutes: t.estMinutes,
      actualMinutes: t.actualMinutes,
      rank: t.rank,
      isCarriedForward: t.isCarriedForward,
      isBacklog: t.isBacklog,
    })),
    todayIso
  );

  const enrichedTasks = tasks.map((t) => ({
    ...t,
    subjectName: t.subjectId ? subjectById.get(t.subjectId)?.name ?? "General" : "Personal",
    subjectSlug: t.subjectId ? subjectById.get(t.subjectId)?.slug ?? "general" : "personal",
  }));

  return {
    plan,
    todayIso,
    sprints,
    days,
    tasks: enrichedTasks,
    subjects: subjectsList,
    notes,
    milestones,
    catchUp,
  };
}

export async function recalculatePlanRollups(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  userId: string,
  planId: number
) {
  const [allDays, allTasks, allSprints] = await Promise.all([
    tx
      .select()
      .from(schema.studyDays)
      .where(and(eq(schema.studyDays.planId, planId), eq(schema.studyDays.userId, userId))),
    tx
      .select()
      .from(schema.studyTasks)
      .where(and(eq(schema.studyTasks.planId, planId), eq(schema.studyTasks.userId, userId))),
    tx
      .select()
      .from(schema.weeklySprints)
      .where(
        and(eq(schema.weeklySprints.planId, planId), eq(schema.weeklySprints.userId, userId))
      ),
  ]);

  for (const day of allDays) {
    if (day.isDayOff) continue;
    const dTasks = allTasks.filter((t) => t.dayId === day.id && t.status !== "backlog");
    const estMinutes = dTasks.reduce((s, t) => s + t.estMinutes, 0);
    const actualMinutes = dTasks.reduce((s, t) => s + t.actualMinutes, 0);
    const completed = dTasks.filter(
      (t) => t.status === "completed" || t.status === "skipped"
    ).length;
    const inProgress = dTasks.some((t) => t.status === "in_progress");

    let status = day.status;
    if (dTasks.length > 0 && completed === dTasks.length) {
      status = "completed";
    } else if (completed > 0 || inProgress) {
      status = completed > 0 ? "partially_completed" : "in_progress";
    }

    await tx
      .update(schema.studyDays)
      .set({ estMinutes, actualMinutes, status })
      .where(eq(schema.studyDays.id, day.id));
  }

  for (const sp of allSprints) {
    const spTasks = allTasks.filter((t) => t.sprintId === sp.id);
    const totalEst = spTasks.reduce((s, t) => s + t.estMinutes, 0);
    const totalActual = spTasks.reduce((s, t) => s + t.actualMinutes, 0);
    await tx
      .update(schema.weeklySprints)
      .set({ totalEstMinutes: totalEst, totalActualMinutes: totalActual })
      .where(eq(schema.weeklySprints.id, sp.id));
  }

  const planActual = allTasks.reduce((s, t) => s + t.actualMinutes, 0);
  const planEst = allTasks.reduce((s, t) => s + t.estMinutes, 0);
  const allClosed =
    allTasks.length > 0 &&
    allTasks.every((t) => t.status === "completed" || t.status === "skipped");

  await tx
    .update(schema.studyPlans)
    .set({
      totalEstMinutes: planEst,
      totalActualMinutes: planActual,
      ...(allClosed ? { status: "completed", completedAt: new Date() } : {}),
      lastActivityAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(schema.studyPlans.id, planId));
}

export async function updateTaskStatus(
  userId: string,
  taskId: number,
  input: z.infer<typeof TaskStatusUpdateSchema>
) {
  const existing = await db.query.studyTasks.findFirst({
    where: and(eq(schema.studyTasks.id, taskId), eq(schema.studyTasks.userId, userId)),
  });
  if (!existing) throw new Error("Task not found.");

  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(schema.studyTasks)
      .set({
        status: input.status,
        ...(input.skipReason !== undefined ? { skipReason: input.skipReason } : {}),
        ...(input.actualMinutes !== undefined ? { actualMinutes: input.actualMinutes } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        ...(input.status === "completed" ? { completedAt: new Date() } : {}),
        isBacklog: input.status === "backlog",
        updatedAt: new Date(),
      })
      .where(and(eq(schema.studyTasks.id, taskId), eq(schema.studyTasks.userId, userId)))
      .returning();

    await tx.insert(schema.taskHistory).values({
      userId,
      planId: existing.planId,
      taskId: existing.id,
      action:
        input.status === "completed"
          ? "completed"
          : input.status === "skipped"
            ? "skipped"
            : input.status === "backlog"
              ? "backlog"
              : "started",
      fromStatus: existing.status,
      toStatus: input.status,
      metadata: input.skipReason ? { skipReason: input.skipReason } : {},
    });

    await recalculatePlanRollups(tx, userId, existing.planId);
    return updated;
  });
}

export async function updateTaskDetails(
  userId: string,
  taskId: number,
  input: z.infer<typeof UpdateTaskDetailsSchema>
) {
  const existing = await db.query.studyTasks.findFirst({
    where: and(eq(schema.studyTasks.id, taskId), eq(schema.studyTasks.userId, userId)),
  });
  if (!existing) throw new Error("Task not found.");

  return db.transaction(async (tx) => {
    let targetSprintId = existing.sprintId;
    if (input.targetDayId && input.targetDayId !== existing.dayId) {
      const targetDay = await tx.query.studyDays.findFirst({
        where: and(
          eq(schema.studyDays.id, input.targetDayId),
          eq(schema.studyDays.userId, userId),
          eq(schema.studyDays.planId, existing.planId)
        ),
      });
      if (!targetDay) throw new Error("Target study day not found.");
      targetSprintId = targetDay.sprintId;
    }

    const [updated] = await tx
      .update(schema.studyTasks)
      .set({
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.estMinutes !== undefined ? { estMinutes: input.estMinutes } : {}),
        ...(input.actualMinutes !== undefined ? { actualMinutes: input.actualMinutes } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        ...(input.isRevision !== undefined ? { isRevision: input.isRevision } : {}),
        ...(input.targetDayId
          ? {
              dayId: input.targetDayId,
              sprintId: targetSprintId,
              isBacklog: false,
              status: existing.status === "backlog" ? "not_started" : existing.status,
            }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.studyTasks.id, taskId))
      .returning();

    await tx.insert(schema.taskHistory).values({
      userId,
      planId: existing.planId,
      taskId: existing.id,
      action: input.targetDayId ? "rescheduled" : "edited",
      fromStatus: existing.status,
      toStatus: updated.status,
      metadata: input.targetDayId ? { targetDayId: input.targetDayId } : {},
    });

    await recalculatePlanRollups(tx, userId, existing.planId);
    return updated;
  });
}

export async function createPersonalTask(
  userId: string,
  input: z.infer<typeof CreatePersonalTaskSchema>
) {
  const day = await db.query.studyDays.findFirst({
    where: and(
      eq(schema.studyDays.id, input.dayId),
      eq(schema.studyDays.planId, input.planId),
      eq(schema.studyDays.userId, userId)
    ),
  });
  if (!day) throw new Error("Study day not found.");

  return db.transaction(async (tx) => {
    const existingTasks = await tx
      .select({ rank: schema.studyTasks.rank })
      .from(schema.studyTasks)
      .where(eq(schema.studyTasks.dayId, day.id));
    const maxRank = existingTasks.reduce((m, t) => Math.max(m, t.rank), 0);

    const [created] = await tx
      .insert(schema.studyTasks)
      .values({
        planId: input.planId,
        sprintId: day.sprintId,
        dayId: day.id,
        userId,
        subjectId: input.subjectId ?? null,
        title: input.title,
        description: input.description ?? null,
        taskType: input.taskType,
        difficulty: input.difficulty,
        priority: input.priority,
        estMinutes: input.estMinutes,
        rank: maxRank + 1,
        isRevision: input.taskType === "revision",
      })
      .returning();

    await tx.insert(schema.taskHistory).values({
      userId,
      planId: input.planId,
      taskId: created.id,
      action: "created",
      toStatus: created.status,
      metadata: { taskType: input.taskType },
    });

    await recalculatePlanRollups(tx, userId, input.planId);
    return created;
  });
}

export async function reorderDayTasks(
  userId: string,
  dayId: number,
  orderedTaskIds: number[]
) {
  const day = await db.query.studyDays.findFirst({
    where: and(eq(schema.studyDays.id, dayId), eq(schema.studyDays.userId, userId)),
  });
  if (!day) throw new Error("Day not found.");

  await db.transaction(async (tx) => {
    for (let i = 0; i < orderedTaskIds.length; i++) {
      await tx
        .update(schema.studyTasks)
        .set({ rank: i + 1, updatedAt: new Date() })
        .where(
          and(
            eq(schema.studyTasks.id, orderedTaskIds[i]),
            eq(schema.studyTasks.dayId, dayId),
            eq(schema.studyTasks.userId, userId)
          )
        );
    }
  });
}

export async function completeSprint(userId: string, planId: number, sprintId: number) {
  const sprint = await db.query.weeklySprints.findFirst({
    where: and(
      eq(schema.weeklySprints.id, sprintId),
      eq(schema.weeklySprints.planId, planId),
      eq(schema.weeklySprints.userId, userId)
    ),
  });
  if (!sprint) throw new Error("Sprint not found.");

  return db.transaction(async (tx) => {
    const sprintTasks = await tx
      .select()
      .from(schema.studyTasks)
      .where(
        and(
          eq(schema.studyTasks.sprintId, sprintId),
          eq(schema.studyTasks.userId, userId)
        )
      );

    const pendingIds = sprintTasks
      .filter((t) => t.status === "not_started" || t.status === "in_progress")
      .map((t) => t.id);

    if (pendingIds.length > 0) {
      await tx
        .update(schema.studyTasks)
        .set({ status: "backlog", isBacklog: true, updatedAt: new Date() })
        .where(inArray(schema.studyTasks.id, pendingIds));
    }

    const finalStatus =
      pendingIds.length > 0 ? "completed_with_backlog" : "completed";

    await tx
      .update(schema.weeklySprints)
      .set({
        status: finalStatus,
        actualEndDate: new Date().toISOString().slice(0, 10),
      })
      .where(eq(schema.weeklySprints.id, sprintId));

    // Mark sprint milestone achieved
    await tx
      .update(schema.milestones)
      .set({ status: "achieved", achievedAt: new Date() })
      .where(
        and(
          eq(schema.milestones.sprintId, sprintId),
          eq(schema.milestones.userId, userId)
        )
      );

    // Activate next sprint if present
    const nextSprint = await tx.query.weeklySprints.findFirst({
      where: and(
        eq(schema.weeklySprints.planId, planId),
        eq(schema.weeklySprints.sprintNo, sprint.sprintNo + 1),
        eq(schema.weeklySprints.userId, userId)
      ),
    });

    if (nextSprint && nextSprint.status === "upcoming") {
      await tx
        .update(schema.weeklySprints)
        .set({
          status: "active",
          actualStartDate: new Date().toISOString().slice(0, 10),
        })
        .where(eq(schema.weeklySprints.id, nextSprint.id));
    }

    await recalculatePlanRollups(tx, userId, planId);
    return { sprintStatus: finalStatus, movedToBacklogCount: pendingIds.length };
  });
}

export async function pausePlan(userId: string, planId: number) {
  const [updated] = await db
    .update(schema.studyPlans)
    .set({ status: "paused", pausedAt: new Date(), updatedAt: new Date() })
    .where(and(eq(schema.studyPlans.id, planId), eq(schema.studyPlans.userId, userId)))
    .returning();
  if (!updated) throw new Error("Plan not found.");
  return updated;
}

export async function resumePlan(userId: string, planId: number) {
  const plan = await db.query.studyPlans.findFirst({
    where: and(eq(schema.studyPlans.id, planId), eq(schema.studyPlans.userId, userId)),
  });
  if (!plan) throw new Error("Plan not found.");

  const todayIso = getTodayIsoLocal();
  const pausedIso = plan.pausedAt
    ? plan.pausedAt.toISOString().slice(0, 10)
    : todayIso;
  const breakDays = Math.max(0, diffDaysIso(pausedIso, todayIso));

  return db.transaction(async (tx) => {
    if (breakDays > 0) {
      const days = await tx
        .select()
        .from(schema.studyDays)
        .where(and(eq(schema.studyDays.planId, planId), eq(schema.studyDays.userId, userId)));

      for (const d of days) {
        if (d.status !== "completed" && d.calendarDate >= pausedIso) {
          await tx
            .update(schema.studyDays)
            .set({ calendarDate: addDaysIso(d.calendarDate, breakDays) })
            .where(eq(schema.studyDays.id, d.id));
        }
      }

      const sprints = await tx
        .select()
        .from(schema.weeklySprints)
        .where(
          and(eq(schema.weeklySprints.planId, planId), eq(schema.weeklySprints.userId, userId))
        );

      for (const sp of sprints) {
        if (sp.status !== "completed" && sp.status !== "completed_with_backlog") {
          await tx
            .update(schema.weeklySprints)
            .set({
              plannedStartDate: addDaysIso(sp.plannedStartDate, breakDays),
              plannedEndDate: addDaysIso(sp.plannedEndDate, breakDays),
            })
            .where(eq(schema.weeklySprints.id, sp.id));
        }
      }
    }

    const newCompletionDate =
      breakDays > 0
        ? addDaysIso(plan.currentCompletionDate, breakDays)
        : plan.currentCompletionDate;

    const [updated] = await tx
      .update(schema.studyPlans)
      .set({
        status: "active",
        pausedAt: null,
        pausedDays: plan.pausedDays + breakDays,
        currentCompletionDate: newCompletionDate,
        updatedAt: new Date(),
      })
      .where(eq(schema.studyPlans.id, planId))
      .returning();

    return updated;
  });
}

export async function renamePlan(userId: string, planId: number, displayName: string) {
  const [updated] = await db
    .update(schema.studyPlans)
    .set({ displayName, updatedAt: new Date() })
    .where(and(eq(schema.studyPlans.id, planId), eq(schema.studyPlans.userId, userId)))
    .returning();
  if (!updated) throw new Error("Plan not found.");
  return updated;
}

export async function deletePlan(userId: string, planId: number) {
  const deleted = await db
    .delete(schema.studyPlans)
    .where(and(eq(schema.studyPlans.id, planId), eq(schema.studyPlans.userId, userId)))
    .returning({ id: schema.studyPlans.id });
  if (deleted.length === 0) throw new Error("Plan not found.");
}

export async function upsertSprintNote(
  userId: string,
  planId: number,
  sprintId: number,
  input: z.infer<typeof SprintNoteUpsertSchema>
) {
  const sprint = await db.query.weeklySprints.findFirst({
    where: and(
      eq(schema.weeklySprints.id, sprintId),
      eq(schema.weeklySprints.planId, planId),
      eq(schema.weeklySprints.userId, userId)
    ),
  });
  if (!sprint) throw new Error("Sprint not found.");

  if (input.noteId) {
    const [updated] = await db
      .update(schema.sprintNotes)
      .set({
        title: input.title,
        keyIdeas: input.keyIdeas,
        approach: input.approach,
        pseudocode: input.pseudocode,
        timeComplexity: input.timeComplexity,
        spaceComplexity: input.spaceComplexity,
        commonPointers: input.commonPointers,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.sprintNotes.id, input.noteId),
          eq(schema.sprintNotes.userId, userId)
        )
      )
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(schema.sprintNotes)
    .values({
      userId,
      planId,
      sprintId,
      taskId: input.taskId ?? null,
      title: input.title,
      keyIdeas: input.keyIdeas,
      approach: input.approach,
      pseudocode: input.pseudocode,
      timeComplexity: input.timeComplexity,
      spaceComplexity: input.spaceComplexity,
      commonPointers: input.commonPointers,
    })
    .returning();
  return created;
}
