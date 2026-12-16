import { desc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { computeLevelFromXp } from "@/engine/gamification";
import { todayIsoUtc } from "@/lib/utils";

const ensuredChallengeDates = new Set<string>();

export async function ensureDailyChallengesForDate(dateIso = todayIsoUtc()) {
  if (ensuredChallengeDates.has(dateIso)) {
    return db
      .select()
      .from(schema.dailyChallenges)
      .where(eq(schema.dailyChallenges.challengeDate, dateIso));
  }

  const existing = await db
    .select()
    .from(schema.dailyChallenges)
    .where(eq(schema.dailyChallenges.challengeDate, dateIso));

  if (existing.length >= 3) {
    ensuredChallengeDates.add(dateIso);
    return existing;
  }

  const templates = [
    {
      challengeDate: dateIso,
      slug: "daily-roadmap-step",
      title: "Advance a Roadmap Milestone",
      description: "Complete at least 1 topic node in any engineering roadmap.",
      challengeType: "roadmap_topic" as const,
      targetCount: 1,
      xpReward: 45,
    },
    {
      challengeDate: dateIso,
      slug: "daily-practice-duo",
      title: "Pattern Sharpening",
      description: "Log or solve 2 DSA / CS practice problems today.",
      challengeType: "practice_problem" as const,
      targetCount: 2,
      xpReward: 55,
    },
    {
      challengeDate: dateIso,
      slug: "daily-revision-cards",
      title: "Active Recall Check-in",
      description: "Review 3 spaced-repetition flashcards in the Revision Center.",
      challengeType: "revision_review" as const,
      targetCount: 3,
      xpReward: 40,
    },
  ];

  await db.insert(schema.dailyChallenges).values(templates).onConflictDoNothing();
  ensuredChallengeDates.add(dateIso);

  return db
    .select()
    .from(schema.dailyChallenges)
    .where(eq(schema.dailyChallenges.challengeDate, dateIso));
}

export async function ensureUserLevelRow(userId: string) {
  const existing = await db.query.userLevels.findFirst({
    where: eq(schema.userLevels.userId, userId),
  });
  if (existing) return existing;

  const [created] = await db
    .insert(schema.userLevels)
    .values({
      userId,
      totalXp: 0,
      levelNumber: 1,
      levelTitle: "Beginner",
      currentStreak: 0,
      longestStreak: 0,
    })
    .onConflictDoNothing()
    .returning();

  return (
    created ??
    (await db.query.userLevels.findFirst({
      where: eq(schema.userLevels.userId, userId),
    }))!
  );
}

/** Deterministic idempotent XP award guarded by unique (user_id, event_key). */
export async function awardXpAndSync(params: {
  userId: string;
  eventKey: string;
  sourceType:
    | "roadmap_topic"
    | "practice_problem"
    | "study_session"
    | "revision_review"
    | "project_milestone"
    | "mock_interview"
    | "daily_challenge"
    | "achievement";
  sourceId: string;
  xpAmount: number;
  description: string;
}) {
  if (params.xpAmount <= 0) return { awarded: false, totalXp: 0, unlockedAchievements: [] as string[] };

  const today = todayIsoUtc();
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

  const inserted = await db
    .insert(schema.xpTransactions)
    .values({
      userId: params.userId,
      eventKey: params.eventKey,
      sourceType: params.sourceType,
      sourceId: params.sourceId,
      xpAmount: params.xpAmount,
      description: params.description,
    })
    .onConflictDoNothing()
    .returning({ id: schema.xpTransactions.id });

  const levelRow = await ensureUserLevelRow(params.userId);

  if (inserted.length > 0) {
    const newXp = levelRow.totalXp + params.xpAmount;
    const computed = computeLevelFromXp(newXp);
    let nextStreak = levelRow.currentStreak;
    if (levelRow.lastActiveDate !== today) {
      nextStreak = levelRow.lastActiveDate === yesterday ? levelRow.currentStreak + 1 : 1;
    }
    const nextLongest = Math.max(levelRow.longestStreak, nextStreak);

    await db
      .update(schema.userLevels)
      .set({
        totalXp: newXp,
        levelNumber: computed.levelNumber,
        levelTitle: computed.levelTitle,
        currentStreak: nextStreak,
        longestStreak: nextLongest,
        lastActiveDate: today,
        updatedAt: new Date(),
      })
      .where(eq(schema.userLevels.userId, params.userId));
  }

  // Progress matching daily challenges for today
  const challengeTypeMap: Partial<
    Record<
      typeof params.sourceType,
      "roadmap_topic" | "practice_problem" | "revision_review" | "study_minutes"
    >
  > = {
    roadmap_topic: "roadmap_topic",
    practice_problem: "practice_problem",
    revision_review: "revision_review",
  };
  const chType = challengeTypeMap[params.sourceType];
  if (inserted.length > 0 && chType) {
    const todays = await ensureDailyChallengesForDate(today);
    for (const ch of todays.filter((c) => c.challengeType === chType)) {
      const existingProg = (
        await db
          .select()
          .from(schema.userDailyChallenges)
          .where(eq(schema.userDailyChallenges.userId, params.userId))
      ).find((u) => u.challengeId === ch.id);

      const nextCount = (existingProg?.progressCount ?? 0) + 1;
      const nowComplete = !existingProg?.completedAt && nextCount >= ch.targetCount;

      if (existingProg) {
        await db
          .update(schema.userDailyChallenges)
          .set({
            progressCount: nextCount,
            completedAt: existingProg.completedAt ?? (nowComplete ? new Date() : null),
            updatedAt: new Date(),
          })
          .where(eq(schema.userDailyChallenges.id, existingProg.id));
      } else {
        await db.insert(schema.userDailyChallenges).values({
          userId: params.userId,
          challengeId: ch.id,
          progressCount: nextCount,
          completedAt: nowComplete ? new Date() : null,
        });
      }

      if (nowComplete) {
        await awardXpAndSync({
          userId: params.userId,
          eventKey: `challenge:${ch.challengeDate}:${ch.slug}`,
          sourceType: "daily_challenge",
          sourceId: String(ch.id),
          xpAmount: ch.xpReward,
          description: `Daily challenge: ${ch.title}`,
        });
      }
    }
  }

  const unlockedAchievements = await syncUserAchievements(params.userId);
  const refreshed = await ensureUserLevelRow(params.userId);

  return {
    awarded: inserted.length > 0,
    totalXp: refreshed.totalXp,
    unlockedAchievements,
  };
}

export async function syncUserAchievements(userId: string): Promise<string[]> {
  const [
    allAchievements,
    alreadyUnlocked,
    levelRow,
    [{ roadmapDone }],
    [{ sdDone }],
    [{ distinctRoadmaps }],
    [{ practiceCount }],
    [{ reviewCount }],
    [{ interviewCount }],
    projRows,
  ] = await Promise.all([
    db.select().from(schema.achievements),
    db.select().from(schema.userAchievements).where(eq(schema.userAchievements.userId, userId)),
    ensureUserLevelRow(userId),
    db
      .select({ roadmapDone: sql<number>`count(*)::int` })
      .from(schema.userRoadmapProgress)
      .where(sql`${schema.userRoadmapProgress.userId} = ${userId} AND ${schema.userRoadmapProgress.status} = 'completed'`),
    db
      .select({ sdDone: sql<number>`count(*)::int` })
      .from(schema.userRoadmapProgress)
      .innerJoin(schema.roadmaps, eq(schema.userRoadmapProgress.roadmapId, schema.roadmaps.id))
      .where(sql`${schema.userRoadmapProgress.userId} = ${userId} AND ${schema.userRoadmapProgress.status} = 'completed' AND ${schema.roadmaps.category} = 'system-design'`),
    db
      .select({ distinctRoadmaps: sql<number>`count(distinct ${schema.userRoadmapProgress.roadmapId})::int` })
      .from(schema.userRoadmapProgress)
      .where(sql`${schema.userRoadmapProgress.userId} = ${userId} AND ${schema.userRoadmapProgress.status} = 'completed'`),
    db
      .select({ practiceCount: sql<number>`count(*)::int` })
      .from(schema.practiceRecords)
      .where(eq(schema.practiceRecords.userId, userId)),
    db
      .select({ reviewCount: sql<number>`count(*)::int` })
      .from(schema.flashcardReviews)
      .where(eq(schema.flashcardReviews.userId, userId)),
    db
      .select({ interviewCount: sql<number>`count(*)::int` })
      .from(schema.mockInterviews)
      .where(sql`${schema.mockInterviews.userId} = ${userId} AND ${schema.mockInterviews.status} = 'completed'`),
    db
      .select({ completedMilestoneIds: schema.userProjectProgress.completedMilestoneIds })
      .from(schema.userProjectProgress)
      .where(eq(schema.userProjectProgress.userId, userId)),
  ]);

  const unlockedSet = new Set(alreadyUnlocked.map((u) => u.achievementId));
  const milestonesTotal = projRows.reduce(
    (sum, r) => sum + (Array.isArray(r.completedMilestoneIds) ? r.completedMilestoneIds.length : 0),
    0
  );

  const metrics: Record<string, number> = {
    roadmap_topics_completed: roadmapDone,
    streak_days: levelRow.longestStreak,
    practice_problems_solved: practiceCount,
    system_design_topics: sdDone,
    project_milestones_completed: milestonesTotal,
    flashcard_reviews: reviewCount,
    distinct_roadmaps_progressed: distinctRoadmaps,
    mock_interviews_completed: interviewCount,
  };

  const newlyUnlocked: string[] = [];

  for (const ach of allAchievements) {
    if (unlockedSet.has(ach.id)) continue;
    const val = metrics[ach.ruleType] ?? 0;
    if (val >= ach.ruleTarget) {
      const ins = await db
        .insert(schema.userAchievements)
        .values({ userId, achievementId: ach.id })
        .onConflictDoNothing()
        .returning({ id: schema.userAchievements.id });

      if (ins.length > 0) {
        newlyUnlocked.push(ach.title);
        await db
          .insert(schema.xpTransactions)
          .values({
            userId,
            eventKey: `achievement:${ach.slug}`,
            sourceType: "achievement",
            sourceId: String(ach.id),
            xpAmount: ach.xpReward,
            description: `Achievement unlocked: ${ach.title}`,
          })
          .onConflictDoNothing();

        await db
          .update(schema.userLevels)
          .set({
            totalXp: sql`${schema.userLevels.totalXp} + ${ach.xpReward}`,
            updatedAt: new Date(),
          })
          .where(eq(schema.userLevels.userId, userId));
      }
    }
  }

  return newlyUnlocked;
}

export async function getUserGamificationSnapshot(userId: string) {
  const [levelRow, allAchievements, unlockedRows, recentTx, todaysChallenges, userChProgress] =
    await Promise.all([
      ensureUserLevelRow(userId),
      db.select().from(schema.achievements),
      db.select().from(schema.userAchievements).where(eq(schema.userAchievements.userId, userId)),
      db
        .select()
        .from(schema.xpTransactions)
        .where(eq(schema.xpTransactions.userId, userId))
        .orderBy(desc(schema.xpTransactions.createdAt))
        .limit(15),
      ensureDailyChallengesForDate(),
      db
        .select()
        .from(schema.userDailyChallenges)
        .where(eq(schema.userDailyChallenges.userId, userId)),
    ]);

  const levelInfo = computeLevelFromXp(levelRow.totalXp);
  const unlockedMap = new Map(unlockedRows.map((r) => [r.achievementId, r.unlockedAt]));
  const chMap = new Map(userChProgress.map((c) => [c.challengeId, c]));

  return {
    level: {
      ...levelInfo,
      currentStreak: levelRow.currentStreak,
      longestStreak: levelRow.longestStreak,
      lastActiveDate: levelRow.lastActiveDate,
    },
    achievements: allAchievements.map((a) => ({
      ...a,
      unlocked: unlockedMap.has(a.id),
      unlockedAt: unlockedMap.get(a.id) ?? null,
    })),
    recentXp: recentTx,
    dailyChallenges: todaysChallenges.map((c) => {
      const prog = chMap.get(c.id);
      return {
        ...c,
        progressCount: prog?.progressCount ?? 0,
        completed: Boolean(prog?.completedAt),
      };
    }),
  };
}
