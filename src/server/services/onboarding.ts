import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import {
  computeAdjustedMinutes,
  getSubjectRecommendations,
  topologicallySortTopics,
} from "@/engine/prioritization";
import { generateStudyPlanSchedule } from "@/engine/scheduler";
import { getAllSubjectsWithTopics } from "@/server/repositories/curriculum";
import { slugifyPlanName } from "@/lib/utils";
import type {
  KnowledgeLevel,
  SyllabusSnapshot,
  SyllabusSubjectSnapshot,
  WeeklyAvailability,
} from "@/types/planly";
import type { GeneratePlanSchema, SaveDraftSchema } from "@/lib/validations/planly";
import type { z } from "zod";

export async function getActiveDraftForUser(userId: string) {
  const draft = await db.query.preparationGoals.findFirst({
    where: and(
      eq(schema.preparationGoals.userId, userId),
      eq(schema.preparationGoals.status, "draft")
    ),
    orderBy: desc(schema.preparationGoals.updatedAt),
  });

  if (!draft) return null;

  const userSubjects = await db
    .select()
    .from(schema.userSubjects)
    .where(
      and(
        eq(schema.userSubjects.goalId, draft.id),
        eq(schema.userSubjects.userId, userId)
      )
    );

  const userTopics = await db
    .select()
    .from(schema.userTopics)
    .where(
      and(
        eq(schema.userTopics.goalId, draft.id),
        eq(schema.userTopics.userId, userId)
      )
    );

  const versions = await db
    .select()
    .from(schema.syllabusVersions)
    .where(
      and(
        eq(schema.syllabusVersions.goalId, draft.id),
        eq(schema.syllabusVersions.userId, userId)
      )
    )
    .orderBy(desc(schema.syllabusVersions.versionNo));

  return {
    draft,
    userSubjects,
    userTopics,
    versions,
  };
}

export async function createOrResumeDraft(userId: string) {
  const existing = await getActiveDraftForUser(userId);
  if (existing) return existing;

  const prefs = await db.query.userPreferences.findFirst({
    where: eq(schema.userPreferences.userId, userId),
  });

  const [created] = await db
    .insert(schema.preparationGoals)
    .values({
      userId,
      status: "draft",
      wizardStep: "draft_started",
      availability: prefs?.defaultAvailability ?? {
        mon: 120,
        tue: 120,
        wed: 120,
        thu: 120,
        fri: 120,
        sat: 180,
        sun: 0,
      },
      preferredStudyTime: prefs?.defaultStudyTime ?? "evening",
    })
    .returning();

  return {
    draft: created,
    userSubjects: [],
    userTopics: [],
    versions: [],
  };
}

export async function saveDraftStep(
  userId: string,
  goalId: number,
  input: z.infer<typeof SaveDraftSchema>
) {
  const existing = await db.query.preparationGoals.findFirst({
    where: and(
      eq(schema.preparationGoals.id, goalId),
      eq(schema.preparationGoals.userId, userId),
      eq(schema.preparationGoals.status, "draft")
    ),
  });

  if (!existing) {
    throw new Error("Draft not found or already finalized.");
  }

  return db.transaction(async (tx) => {
    if (input.fullName) {
      await tx
        .update(schema.profiles)
        .set({ fullName: input.fullName, updatedAt: new Date() })
        .where(eq(schema.profiles.id, userId));
    }

    const [updatedGoal] = await tx
      .update(schema.preparationGoals)
      .set({
        ...(input.wizardStep ? { wizardStep: input.wizardStep } : {}),
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.experience !== undefined ? { experience: input.experience } : {}),
        ...(input.interviewTarget !== undefined
          ? { interviewTarget: input.interviewTarget }
          : {}),
        ...(input.companyRegion !== undefined
          ? { companyRegion: input.companyRegion }
          : {}),
        ...(input.preferredLanguage !== undefined
          ? { preferredLanguage: input.preferredLanguage }
          : {}),
        ...(input.preferredStudyTime !== undefined
          ? { preferredStudyTime: input.preferredStudyTime }
          : {}),
        ...(input.targetCompletionDate !== undefined
          ? { targetCompletionDate: input.targetCompletionDate }
          : {}),
        ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
        ...(input.planName !== undefined ? { planName: input.planName } : {}),
        ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
        ...(input.availability !== undefined ? { availability: input.availability } : {}),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(schema.preparationGoals.id, goalId),
          eq(schema.preparationGoals.userId, userId)
        )
      )
      .returning();

    if (input.subjects) {
      const recs = getSubjectRecommendations({
        role: updatedGoal.role ?? "Software Engineer",
        experience: updatedGoal.experience ?? "0-2",
        interviewTarget: updatedGoal.interviewTarget ?? "Product-based companies",
      });

      const allSubjects = await getAllSubjectsWithTopics();
      const slugById = new Map(allSubjects.map((s) => [s.id, s.slug]));

      for (const sel of input.subjects) {
        const slug = slugById.get(sel.subjectId);
        const recWeight =
          recs.find((r) => r.subjectSlug === slug)?.priorityWeight ?? 50;

        await tx
          .insert(schema.userSubjects)
          .values({
            goalId,
            userId,
            subjectId: sel.subjectId,
            selected: sel.selected,
            knowledgeLevel: sel.knowledgeLevel,
            priorityWeight: sel.priorityWeight ?? recWeight,
          })
          .onConflictDoUpdate({
            target: [schema.userSubjects.goalId, schema.userSubjects.subjectId],
            set: {
              selected: sel.selected,
              knowledgeLevel: sel.knowledgeLevel,
              priorityWeight: sel.priorityWeight ?? recWeight,
            },
          });
      }
    }

    if (input.excludedTopicIds !== undefined) {
      const excluded = new Set(input.excludedTopicIds);
      const catalog = await getAllSubjectsWithTopics();
      let idx = 0;
      for (const sub of catalog) {
        for (const t of sub.topics) {
          await tx
            .insert(schema.userTopics)
            .values({
              goalId,
              userId,
              topicId: t.id,
              included: !excluded.has(t.id),
              orderIndex: idx++,
            })
            .onConflictDoUpdate({
              target: [schema.userTopics.goalId, schema.userTopics.topicId],
              set: {
                included: !excluded.has(t.id),
              },
            });
        }
      }
    }

    return updatedGoal;
  });
}

export async function buildSyllabusSnapshotForGoal(
  userId: string,
  goalId: number,
  options?: { saveVersion?: boolean; changeSummary?: string }
): Promise<{ snapshot: SyllabusSnapshot; versionNo: number }> {
  const goal = await db.query.preparationGoals.findFirst({
    where: and(
      eq(schema.preparationGoals.id, goalId),
      eq(schema.preparationGoals.userId, userId)
    ),
  });
  if (!goal) throw new Error("Goal not found.");

  const catalog = await getAllSubjectsWithTopics();
  const userSubs = await db
    .select()
    .from(schema.userSubjects)
    .where(
      and(
        eq(schema.userSubjects.goalId, goalId),
        eq(schema.userSubjects.userId, userId)
      )
    );

  const userTopics = await db
    .select()
    .from(schema.userTopics)
    .where(
      and(
        eq(schema.userTopics.goalId, goalId),
        eq(schema.userTopics.userId, userId)
      )
    );
  const excludedIds = new Set(
    userTopics.filter((ut) => !ut.included).map((ut) => ut.topicId)
  );

  const selectedSubs = userSubs.filter((us) => us.selected);
  const subjectSnapshots: SyllabusSubjectSnapshot[] = [];

  for (const us of selectedSubs) {
    const catSub = catalog.find((s) => s.id === us.subjectId);
    if (!catSub) continue;

    const level: KnowledgeLevel = us.knowledgeLevel ?? "basic";
    const mappedTopics = catSub.topics.map((t) => {
      const adjusted = computeAdjustedMinutes(t.baseEstMinutes, level, t.taskType);
      return {
        topicId: t.id,
        topicSlug: t.slug,
        title: t.title,
        categoryName: t.categoryName,
        subcategoryName: t.subcategoryName,
        taskType: t.taskType,
        difficulty: t.difficulty,
        baseEstMinutes: t.baseEstMinutes,
        adjustedEstMinutes: adjusted,
        priorityRank: t.priorityRank,
        prerequisiteTopicId: t.prerequisiteTopicId,
        included: !excludedIds.has(t.id),
      };
    });

    const sorted = topologicallySortTopics(
      mappedTopics.map((t) => ({ ...t, included: true }))
    ).map((t) => ({
      ...t,
      included: !excludedIds.has(t.topicId),
    }));

    const estMinutes = sorted
      .filter((t) => t.included)
      .reduce((sum, t) => sum + t.adjustedEstMinutes, 0);

    subjectSnapshots.push({
      subjectId: catSub.id,
      subjectSlug: catSub.slug,
      subjectName: catSub.name,
      knowledgeLevel: level,
      priorityWeight: us.priorityWeight,
      estMinutes,
      topics: sorted,
    });
  }

  subjectSnapshots.sort((a, b) => b.priorityWeight - a.priorityWeight);

  const snapshot: SyllabusSnapshot = {
    totalEstMinutes: subjectSnapshots.reduce((s, sub) => s + sub.estMinutes, 0),
    subjects: subjectSnapshots,
  };

  const existingVersions = await db
    .select()
    .from(schema.syllabusVersions)
    .where(
      and(
        eq(schema.syllabusVersions.goalId, goalId),
        eq(schema.syllabusVersions.userId, userId)
      )
    )
    .orderBy(desc(schema.syllabusVersions.versionNo));

  const latestVersion = existingVersions[0];
  let versionNo = latestVersion?.versionNo ?? 0;

  if (options?.saveVersion || !latestVersion) {
    versionNo += 1;
    const [inserted] = await db
      .insert(schema.syllabusVersions)
      .values({
        goalId,
        userId,
        versionNo,
        snapshot,
        changeSummary: options?.changeSummary ?? "Roadmap generated",
      })
      .returning();

    await db
      .update(schema.preparationGoals)
      .set({ activeSnapshotId: inserted.id, updatedAt: new Date() })
      .where(eq(schema.preparationGoals.id, goalId));
  }

  return { snapshot, versionNo };
}

export async function restoreSyllabusVersion(
  userId: string,
  goalId: number,
  versionId: number
) {
  const version = await db.query.syllabusVersions.findFirst({
    where: and(
      eq(schema.syllabusVersions.id, versionId),
      eq(schema.syllabusVersions.goalId, goalId),
      eq(schema.syllabusVersions.userId, userId)
    ),
  });

  if (!version) throw new Error("Syllabus version not found.");

  const excludedIds: number[] = [];
  for (const sub of version.snapshot.subjects) {
    for (const t of sub.topics) {
      if (!t.included) excludedIds.push(t.topicId);
    }
  }

  await saveDraftStep(userId, goalId, {
    excludedTopicIds: excludedIds,
  });

  return buildSyllabusSnapshotForGoal(userId, goalId, {
    saveVersion: true,
    changeSummary: `Restored from v${version.versionNo}`,
  });
}

export async function discardDraft(userId: string, goalId: number) {
  await db
    .update(schema.preparationGoals)
    .set({
      status: "discarded",
      wizardStep: "draft_discarded",
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(schema.preparationGoals.id, goalId),
        eq(schema.preparationGoals.userId, userId)
      )
    );
}

export async function checkPlanNameUnique(userId: string, planName: string) {
  const slug = slugifyPlanName(planName);
  const existing = await db.query.studyPlans.findFirst({
    where: and(
      eq(schema.studyPlans.userId, userId),
      eq(schema.studyPlans.slug, slug)
    ),
  });
  return { available: !existing, slug };
}

export async function generatePlanFromDraft(
  userId: string,
  input: z.infer<typeof GeneratePlanSchema>
) {
  const goal = await db.query.preparationGoals.findFirst({
    where: and(
      eq(schema.preparationGoals.id, input.goalId),
      eq(schema.preparationGoals.userId, userId),
      eq(schema.preparationGoals.status, "draft")
    ),
  });
  if (!goal) throw new Error("Draft not found or already generated.");

  const { snapshot } = await buildSyllabusSnapshotForGoal(userId, goal.id);
  const schedule = generateStudyPlanSchedule({
    syllabus: snapshot,
    availability: input.availability as WeeklyAvailability,
    startDate: input.startDate,
    targetCompletionDate: input.targetCompletionDate ?? goal.targetCompletionDate,
  });

  // Ensure unique slug
  let slug = slugifyPlanName(input.planName);
  const existingSlug = await db.query.studyPlans.findFirst({
    where: and(
      eq(schema.studyPlans.userId, userId),
      eq(schema.studyPlans.slug, slug)
    ),
  });
  if (existingSlug) {
    slug = `${slug}-${Date.now().toString().slice(-4)}`;
  }

  return db.transaction(async (tx) => {
    await tx
      .update(schema.preparationGoals)
      .set({
        status: "generated",
        wizardStep: "plan_generated",
        planName: input.planName,
        startDate: input.startDate,
        targetCompletionDate: input.targetCompletionDate ?? goal.targetCompletionDate,
        availability: input.availability,
        updatedAt: new Date(),
      })
      .where(eq(schema.preparationGoals.id, goal.id));

    const [plan] = await tx
      .insert(schema.studyPlans)
      .values({
        userId,
        goalId: goal.id,
        slug,
        displayName: input.planName,
        role: goal.role,
        interviewTarget: goal.interviewTarget,
        status: "active",
        health: schedule.feasibility.feasible ? "on_track" : "overloaded",
        startDate: input.startDate,
        targetCompletionDate: input.targetCompletionDate ?? goal.targetCompletionDate,
        initialCompletionDate: schedule.completionDate,
        currentCompletionDate: schedule.completionDate,
        availability: input.availability,
        totalEstMinutes: schedule.totalEstMinutes,
        totalActualMinutes: 0,
      })
      .returning();

    for (const sp of schedule.sprints) {
      const [insertedSprint] = await tx
        .insert(schema.weeklySprints)
        .values({
          planId: plan.id,
          userId,
          sprintNo: sp.sprintNo,
          title: sp.title,
          status: sp.sprintNo === 1 ? "active" : "upcoming",
          objectives: sp.objectives,
          focusSubjects: sp.focusSubjects,
          plannedStartDate: sp.plannedStartDate,
          plannedEndDate: sp.plannedEndDate,
          actualStartDate: sp.sprintNo === 1 ? sp.plannedStartDate : null,
          initialDaysAssigned: sp.initialDaysAssigned,
          totalEstMinutes: sp.totalEstMinutes,
        })
        .returning();

      for (const day of sp.days) {
        const [insertedDay] = await tx
          .insert(schema.studyDays)
          .values({
            planId: plan.id,
            sprintId: insertedSprint.id,
            userId,
            planDayNo: day.planDayNo,
            sprintDayNo: day.sprintDayNo,
            calendarDate: day.calendarDate,
            status: day.isDayOff ? "vacation" : day.planDayNo === 1 ? "not_started" : "upcoming",
            purpose: day.purpose,
            availableMinutes: day.availableMinutes,
            estMinutes: day.estMinutes,
            isDayOff: day.isDayOff,
            isCatchUpDay: day.isCatchUpDay,
          })
          .returning();

        if (day.tasks.length > 0) {
          await tx.insert(schema.studyTasks).values(
            day.tasks.map((t) => ({
              planId: plan.id,
              sprintId: insertedSprint.id,
              dayId: insertedDay.id,
              userId,
              subjectId: t.subjectId > 0 ? t.subjectId : null,
              topicId: t.topicId,
              title: t.title,
              description: t.description,
              taskType: t.taskType,
              difficulty: t.difficulty,
              status: "not_started" as const,
              priority: t.priority,
              estMinutes: t.estMinutes,
              rank: t.rank,
              isRevision: t.isRevision,
            }))
          );
        }
      }
    }

    if (schedule.milestones.length > 0) {
      const insertedSprints = await tx
        .select()
        .from(schema.weeklySprints)
        .where(eq(schema.weeklySprints.planId, plan.id));
      const sprintByNo = new Map(insertedSprints.map((s) => [s.sprintNo, s.id]));

      await tx.insert(schema.milestones).values(
        schedule.milestones.map((m) => ({
          userId,
          planId: plan.id,
          sprintId: sprintByNo.get(m.sprintNo) ?? null,
          title: m.title,
          description: m.description,
          targetDate: m.targetDate,
          status: "upcoming" as const,
        }))
      );
    }

    return plan;
  });
}
