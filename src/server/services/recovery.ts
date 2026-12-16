import { and, asc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import {
  computeCatchUpRecovery,
  previewAvailabilityAdjustment,
} from "@/engine/recovery";
import { generateStudyPlanSchedule } from "@/engine/scheduler";
import { recalculatePlanRollups } from "@/server/services/plans";
import { invalidateUserOverviewCaches } from "@/lib/redis";
import { getTodayIsoLocal } from "@/lib/utils";
import type { CatchUpStrategy, WeeklyAvailability } from "@/types/planly";

export async function applyCatchUpStrategyForPlan(
  userId: string,
  planId: number,
  strategy: CatchUpStrategy
) {
  const plan = await db.query.studyPlans.findFirst({
    where: and(eq(schema.studyPlans.id, planId), eq(schema.studyPlans.userId, userId)),
  });
  if (!plan) throw new Error("Plan not found.");

  const profile = await db.query.profiles.findFirst({
    where: eq(schema.profiles.id, userId),
  });
  const todayIso = getTodayIsoLocal(profile?.timezone ?? "UTC");

  const [days, tasks] = await Promise.all([
    db
      .select()
      .from(schema.studyDays)
      .where(and(eq(schema.studyDays.planId, planId), eq(schema.studyDays.userId, userId)))
      .orderBy(asc(schema.studyDays.planDayNo)),
    db
      .select()
      .from(schema.studyTasks)
      .where(and(eq(schema.studyTasks.planId, planId), eq(schema.studyTasks.userId, userId)))
      .orderBy(asc(schema.studyTasks.rank)),
  ]);

  const recovery = computeCatchUpRecovery({
    days,
    tasks,
    availability: plan.availability,
    todayIso,
    strategy,
  });

  const result = await db.transaction(async (tx) => {
    if (strategy === "move_to_backlog" || strategy === "rebalance_remaining") {
      for (const a of recovery.dayAssignments) {
        await tx
          .update(schema.studyTasks)
          .set({
            dayId: a.targetDayId ?? undefined,
            status: a.newStatus,
            isCarriedForward: a.isCarriedForward,
            isBacklog: a.isBacklog,
            updatedAt: new Date(),
          })
          .where(
            and(eq(schema.studyTasks.id, a.taskId), eq(schema.studyTasks.userId, userId))
          );

        await tx.insert(schema.taskHistory).values({
          userId,
          planId,
          taskId: a.taskId,
          action: a.isBacklog ? "backlog" : "rescheduled",
          toStatus: a.newStatus,
          metadata: { strategy, targetDate: a.targetDate },
        });
      }
    } else if (strategy === "add_catch_up_day") {
      // Shift existing upcoming days forward first (in reverse planDayNo order to avoid date collisions)
      const shiftMap = recovery.shiftedDatesByDayId;
      const daysToShift = days
        .filter((d) => shiftMap[d.id])
        .sort((a, b) => b.planDayNo - a.planDayNo);

      for (const d of daysToShift) {
        await tx
          .update(schema.studyDays)
          .set({
            calendarDate: shiftMap[d.id],
            planDayNo: d.planDayNo + recovery.shiftedDaysCount,
          })
          .where(eq(schema.studyDays.id, d.id));
      }

      const baseDayNo =
        days.filter((d) => !shiftMap[d.id]).reduce((m, d) => Math.max(m, d.planDayNo), 0) +
        1;

      for (let i = 0; i < recovery.newCatchUpDays.length; i++) {
        const cu = recovery.newCatchUpDays[i];
        const estMinutes = cu.tasks.reduce((s, t) => s + t.estMinutes, 0);
        const [newDay] = await tx
          .insert(schema.studyDays)
          .values({
            planId,
            sprintId: cu.sprintId,
            userId,
            planDayNo: baseDayNo + i,
            sprintDayNo: 7 + i + 1,
            calendarDate: cu.calendarDate,
            status: i === 0 ? "not_started" : "upcoming",
            purpose: "Catch-up recovery session",
            availableMinutes: Math.max(estMinutes, 60),
            estMinutes,
            isDayOff: false,
            isCatchUpDay: true,
          })
          .returning();

        const taskIds = cu.tasks.map((t) => t.id);
        if (taskIds.length > 0) {
          await tx
            .update(schema.studyTasks)
            .set({
              dayId: newDay.id,
              sprintId: cu.sprintId,
              isCarriedForward: true,
              isBacklog: false,
              status: "not_started",
              updatedAt: new Date(),
            })
            .where(
              and(inArray(schema.studyTasks.id, taskIds), eq(schema.studyTasks.userId, userId))
            );
        }

        await tx
          .update(schema.weeklySprints)
          .set({ status: "catch_up" })
          .where(eq(schema.weeklySprints.id, cu.sprintId));
      }
    }

    // Mark past missed days cleanly so catch-up doesn't re-trigger on empty days
    for (const d of days) {
      if (d.calendarDate < todayIso && !d.isDayOff && d.status !== "completed") {
        await tx
          .update(schema.studyDays)
          .set({ status: d.actualMinutes > 0 ? "partially_completed" : "missed" })
          .where(eq(schema.studyDays.id, d.id));
      }
    }

    await tx
      .update(schema.studyPlans)
      .set({
        currentCompletionDate: recovery.newCompletionDate,
        health: "on_track",
        updatedAt: new Date(),
      })
      .where(eq(schema.studyPlans.id, planId));

    await recalculatePlanRollups(tx, userId, planId);
    return recovery;
  });
  await invalidateUserOverviewCaches(userId, false);
  return result;
}

export async function previewAvailabilityChangeForPlan(
  userId: string,
  planId: number,
  newAvailability: WeeklyAvailability
) {
  const plan = await db.query.studyPlans.findFirst({
    where: and(eq(schema.studyPlans.id, planId), eq(schema.studyPlans.userId, userId)),
  });
  if (!plan) throw new Error("Plan not found.");

  const profile = await db.query.profiles.findFirst({
    where: eq(schema.profiles.id, userId),
  });
  const todayIso = getTodayIsoLocal(profile?.timezone ?? "UTC");

  const [days, tasks] = await Promise.all([
    db
      .select()
      .from(schema.studyDays)
      .where(and(eq(schema.studyDays.planId, planId), eq(schema.studyDays.userId, userId))),
    db
      .select()
      .from(schema.studyTasks)
      .where(and(eq(schema.studyTasks.planId, planId), eq(schema.studyTasks.userId, userId))),
  ]);

  return previewAvailabilityAdjustment({
    days,
    tasks,
    currentCompletionDate: plan.currentCompletionDate,
    newAvailability,
    todayIso,
  });
}

export async function confirmAvailabilityChangeForPlan(
  userId: string,
  planId: number,
  newAvailability: WeeklyAvailability
) {
  const plan = await db.query.studyPlans.findFirst({
    where: and(eq(schema.studyPlans.id, planId), eq(schema.studyPlans.userId, userId)),
  });
  if (!plan) throw new Error("Plan not found.");

  const preview = await previewAvailabilityChangeForPlan(userId, planId, newAvailability);

  const result = await db.transaction(async (tx) => {
    const existingDays = await tx
      .select()
      .from(schema.studyDays)
      .where(and(eq(schema.studyDays.planId, planId), eq(schema.studyDays.userId, userId)))
      .orderBy(asc(schema.studyDays.planDayNo));

    const sprints = await tx
      .select()
      .from(schema.weeklySprints)
      .where(
        and(eq(schema.weeklySprints.planId, planId), eq(schema.weeklySprints.userId, userId))
      )
      .orderBy(asc(schema.weeklySprints.sprintNo));

    const activeSprint =
      sprints.find((s) => s.status === "active" || s.status === "catch_up") ?? sprints[0];

    const byDate = new Map(existingDays.map((d) => [d.calendarDate, d]));
    let maxDayNo = existingDays.reduce((m, d) => Math.max(m, d.planDayNo), 0);

    for (const slot of preview.repurchasedSchedule) {
      let dayRecord = byDate.get(slot.calendarDate);
      if (!dayRecord) {
        maxDayNo += 1;
        const [createdDay] = await tx
          .insert(schema.studyDays)
          .values({
            planId,
            sprintId: activeSprint.id,
            userId,
            planDayNo: maxDayNo,
            sprintDayNo: ((maxDayNo - 1) % 7) + 1,
            calendarDate: slot.calendarDate,
            status: slot.isDayOff ? "vacation" : "upcoming",
            availableMinutes: slot.availableMinutes,
            estMinutes: slot.estMinutes,
            isDayOff: slot.isDayOff,
          })
          .returning();
        dayRecord = createdDay;
      } else {
        await tx
          .update(schema.studyDays)
          .set({
            availableMinutes: slot.availableMinutes,
            isDayOff: slot.isDayOff,
            status: slot.isDayOff ? "vacation" : dayRecord.status,
          })
          .where(eq(schema.studyDays.id, dayRecord.id));
      }

      for (let idx = 0; idx < slot.taskIds.length; idx++) {
        await tx
          .update(schema.studyTasks)
          .set({
            dayId: dayRecord.id,
            sprintId: dayRecord.sprintId,
            rank: idx + 1,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(schema.studyTasks.id, slot.taskIds[idx]),
              eq(schema.studyTasks.userId, userId)
            )
          );
      }
    }

    await tx
      .update(schema.studyPlans)
      .set({
        availability: newAvailability,
        currentCompletionDate: preview.newCompletionDate,
        updatedAt: new Date(),
      })
      .where(eq(schema.studyPlans.id, planId));

    await recalculatePlanRollups(tx, userId, planId);
    return preview;
  });
  await invalidateUserOverviewCaches(userId, false);
  return result;
}

// Re-export schedule helper cleanly for API routes
export { generateStudyPlanSchedule };
