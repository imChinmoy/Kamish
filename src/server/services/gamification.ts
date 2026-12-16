import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { computeLevelFromXp } from "@/engine/gamification";
import { todayIsoUtc } from "@/lib/utils";
import {
  RedisKeys,
  cacheGetOrSet,
  invalidateUserOverviewCaches,
} from "@/lib/redis";

type DbTx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type DbLike = typeof db | DbTx;

export async function ensureDailyChallengesForDate(dateIso = todayIsoUtc()) {
  return await cacheGetOrSet(
    RedisKeys.catalogChallenges(dateIso),
    { ttlSeconds: 21_600, lockTtlMs: 4000 },
    async () => {
      const existing = await db
        .select()
        .from(schema.dailyChallenges)
        .where(eq(schema.dailyChallenges.challengeDate, dateIso));

      if (existing.length >= 3) {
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

      return await db
        .select()
        .from(schema.dailyChallenges)
        .where(eq(schema.dailyChallenges.challengeDate, dateIso));
    }
  );
}

export async function ensureUserLevelRow(userId: string, conn: DbLike = db) {
  const existing = await conn.query.userLevels.findFirst({
    where: eq(schema.userLevels.userId, userId),
  });
  if (existing) return existing;

  const [created] = await conn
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
    (await conn.query.userLevels.findFirst({
      where: eq(schema.userLevels.userId, userId),
    }))!
  );
}

async function applyAtomicXpDelta(
  tx: DbTx,
  userId: string,
  xpDelta: number,
  today: string,
  yesterday: string
) {
  const levelRow = await ensureUserLevelRow(userId, tx);
  let nextStreak = levelRow.currentStreak;
  if (levelRow.lastActiveDate !== today) {
    nextStreak = levelRow.lastActiveDate === yesterday ? levelRow.currentStreak + 1 : 1;
  }
  const nextLongest = Math.max(levelRow.longestStreak, nextStreak);

  // Atomic increment avoids lost updates under concurrent writes
  const [updated] = await tx
    .update(schema.userLevels)
    .set({
      totalXp: sql`${schema.userLevels.totalXp} + ${xpDelta}`,
      currentStreak: nextStreak,
      longestStreak: nextLongest,
      lastActiveDate: today,
      updatedAt: new Date(),
    })
    .where(eq(schema.userLevels.userId, userId))
    .returning();

  const computed = computeLevelFromXp(updated.totalXp);
  if (
    computed.levelNumber !== updated.levelNumber ||
    computed.levelTitle !== updated.levelTitle
  ) {
    await tx
      .update(schema.userLevels)
      .set({
        levelNumber: computed.levelNumber,
        levelTitle: computed.levelTitle,
      })
      .where(eq(schema.userLevels.userId, userId));
  }

  return updated.totalXp;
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
  if (params.xpAmount <= 0) {
    return { awarded: false, totalXp: 0, unlockedAchievements: [] as string[] };
  }

  const today = todayIsoUtc();
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const todaysChallenges = await ensureDailyChallengesForDate(today);

  const txResult = await db.transaction(async (tx) => {
    const inserted = await tx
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

    let latestXp = (await ensureUserLevelRow(params.userId, tx)).totalXp;

    if (inserted.length > 0) {
      latestXp = await applyAtomicXpDelta(tx, params.userId, params.xpAmount, today, yesterday);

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
      const matchingChallenges = chType
        ? todaysChallenges.filter((c) => c.challengeType === chType)
        : [];

      if (matchingChallenges.length > 0) {
        const chIds = matchingChallenges.map((c) => c.id);
        const existingRows = await tx
          .select()
          .from(schema.userDailyChallenges)
          .where(
            and(
              eq(schema.userDailyChallenges.userId, params.userId),
              inArray(schema.userDailyChallenges.challengeId, chIds)
            )
          );
        const existingMap = new Map(existingRows.map((r) => [r.challengeId, r]));

        for (const ch of matchingChallenges) {
          const existingProg = existingMap.get(ch.id);
          const nextCount = (existingProg?.progressCount ?? 0) + 1;
          const nowComplete = !existingProg?.completedAt && nextCount >= ch.targetCount;

          await tx
            .insert(schema.userDailyChallenges)
            .values({
              userId: params.userId,
              challengeId: ch.id,
              progressCount: nextCount,
              completedAt: nowComplete ? new Date() : null,
            })
            .onConflictDoUpdate({
              target: [
                schema.userDailyChallenges.userId,
                schema.userDailyChallenges.challengeId,
              ],
              set: {
                progressCount: nextCount,
                completedAt: existingProg?.completedAt ?? (nowComplete ? new Date() : null),
                updatedAt: new Date(),
              },
            });

          if (nowComplete) {
            const chTx = await tx
              .insert(schema.xpTransactions)
              .values({
                userId: params.userId,
                eventKey: `challenge:${ch.challengeDate}:${ch.slug}`,
                sourceType: "daily_challenge",
                sourceId: String(ch.id),
                xpAmount: ch.xpReward,
                description: `Daily challenge: ${ch.title}`,
              })
              .onConflictDoNothing()
              .returning({ id: schema.xpTransactions.id });

            if (chTx.length > 0) {
              latestXp = await applyAtomicXpDelta(
                tx,
                params.userId,
                ch.xpReward,
                today,
                yesterday
              );
            }
          }
        }
      }
    }

    const unlockedAchievements = await syncUserAchievementsInTx(
      tx,
      params.userId,
      today,
      yesterday
    );
    const refreshed = await ensureUserLevelRow(params.userId, tx);

    return {
      awarded: inserted.length > 0,
      totalXp: Math.max(latestXp, refreshed.totalXp),
      unlockedAchievements,
    };
  });

  await invalidateUserOverviewCaches(params.userId, true);
  return txResult;
}

async function syncUserAchievementsInTx(
  tx: DbTx,
  userId: string,
  today: string,
  yesterday: string
): Promise<string[]> {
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
    [{ milestonesTotal }],
  ] = await Promise.all([
    cacheGetOrSet(RedisKeys.catalogAchievements(), { ttlSeconds: 3600 }, async () =>
      db.select().from(schema.achievements)
    ),
    tx
      .select({ achievementId: schema.userAchievements.achievementId })
      .from(schema.userAchievements)
      .where(eq(schema.userAchievements.userId, userId)),
    ensureUserLevelRow(userId, tx),
    tx
      .select({ roadmapDone: sql<number>`count(*)::int` })
      .from(schema.userRoadmapProgress)
      .where(
        and(
          eq(schema.userRoadmapProgress.userId, userId),
          eq(schema.userRoadmapProgress.status, "completed")
        )
      ),
    tx
      .select({ sdDone: sql<number>`count(*)::int` })
      .from(schema.userRoadmapProgress)
      .innerJoin(schema.roadmaps, eq(schema.userRoadmapProgress.roadmapId, schema.roadmaps.id))
      .where(
        and(
          eq(schema.userRoadmapProgress.userId, userId),
          eq(schema.userRoadmapProgress.status, "completed"),
          eq(schema.roadmaps.category, "system-design")
        )
      ),
    tx
      .select({
        distinctRoadmaps: sql<number>`count(distinct ${schema.userRoadmapProgress.roadmapId})::int`,
      })
      .from(schema.userRoadmapProgress)
      .where(
        and(
          eq(schema.userRoadmapProgress.userId, userId),
          eq(schema.userRoadmapProgress.status, "completed")
        )
      ),
    tx
      .select({ practiceCount: sql<number>`count(*)::int` })
      .from(schema.practiceRecords)
      .where(eq(schema.practiceRecords.userId, userId)),
    tx
      .select({ reviewCount: sql<number>`count(*)::int` })
      .from(schema.flashcardReviews)
      .where(eq(schema.flashcardReviews.userId, userId)),
    tx
      .select({ interviewCount: sql<number>`count(*)::int` })
      .from(schema.mockInterviews)
      .where(
        and(
          eq(schema.mockInterviews.userId, userId),
          eq(schema.mockInterviews.status, "completed")
        )
      ),
    tx
      .select({
        milestonesTotal: sql<number>`coalesce(sum(jsonb_array_length(${schema.userProjectProgress.completedMilestoneIds})), 0)::int`,
      })
      .from(schema.userProjectProgress)
      .where(eq(schema.userProjectProgress.userId, userId)),
  ]);

  const unlockedSet = new Set(alreadyUnlocked.map((u) => u.achievementId));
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
      const ins = await tx
        .insert(schema.userAchievements)
        .values({ userId, achievementId: ach.id })
        .onConflictDoNothing()
        .returning({ id: schema.userAchievements.id });

      if (ins.length > 0) {
        newlyUnlocked.push(ach.title);
        const xpIns = await tx
          .insert(schema.xpTransactions)
          .values({
            userId,
            eventKey: `achievement:${ach.slug}`,
            sourceType: "achievement",
            sourceId: String(ach.id),
            xpAmount: ach.xpReward,
            description: `Achievement unlocked: ${ach.title}`,
          })
          .onConflictDoNothing()
          .returning({ id: schema.xpTransactions.id });

        if (xpIns.length > 0) {
          await applyAtomicXpDelta(tx, userId, ach.xpReward, today, yesterday);
        }
      }
    }
  }

  return newlyUnlocked;
}

export async function syncUserAchievements(userId: string): Promise<string[]> {
  const today = todayIsoUtc();
  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  return await db.transaction(async (tx) => {
    return await syncUserAchievementsInTx(tx, userId, today, yesterday);
  });
}

export async function getUserGamificationSnapshot(userId: string) {
  return await cacheGetOrSet(
    RedisKeys.userProgress(userId),
    { ttlSeconds: 90, swrSeconds: 30 },
    async () => {
      const todaysChallenges = await ensureDailyChallengesForDate();
      const chIds = todaysChallenges.map((c) => c.id);

      const [levelRow, allAchievements, unlockedRows, recentTx, userChProgress] =
        await Promise.all([
          ensureUserLevelRow(userId),
          cacheGetOrSet(RedisKeys.catalogAchievements(), { ttlSeconds: 3600 }, async () =>
            db.select().from(schema.achievements)
          ),
          db
            .select()
            .from(schema.userAchievements)
            .where(eq(schema.userAchievements.userId, userId)),
          db
            .select()
            .from(schema.xpTransactions)
            .where(eq(schema.xpTransactions.userId, userId))
            .orderBy(desc(schema.xpTransactions.createdAt))
            .limit(15),
          chIds.length > 0
            ? db
                .select()
                .from(schema.userDailyChallenges)
                .where(
                  and(
                    eq(schema.userDailyChallenges.userId, userId),
                    inArray(schema.userDailyChallenges.challengeId, chIds)
                  )
                )
            : Promise.resolve([]),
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
  );
}

/**
 * Aggregates real persisted active study dates (YYYY-MM-DD UTC) over the last 35 days
 * from XP awards, focus sessions, practice solves, and completed study tasks.
 */
export async function getUserStreakActivityDates(userId: string): Promise<string[]> {
  const cutoff = new Date(Date.now() - 36 * 86_400_000);
  const [xpRows, sessionRows, practiceRows, taskRows, levelRow] = await Promise.all([
    db
      .select({ dt: schema.xpTransactions.createdAt })
      .from(schema.xpTransactions)
      .where(
        and(
          eq(schema.xpTransactions.userId, userId),
          gte(schema.xpTransactions.createdAt, cutoff)
        )
      )
      .limit(200),
    db
      .select({ dt: schema.studySessions.startedAt })
      .from(schema.studySessions)
      .where(
        and(
          eq(schema.studySessions.userId, userId),
          gte(schema.studySessions.startedAt, cutoff)
        )
      )
      .limit(200),
    db
      .select({ dt: schema.practiceRecords.solvedAt })
      .from(schema.practiceRecords)
      .where(
        and(
          eq(schema.practiceRecords.userId, userId),
          gte(schema.practiceRecords.solvedAt, cutoff)
        )
      )
      .limit(200),
    db
      .select({ dt: schema.studyTasks.completedAt })
      .from(schema.studyTasks)
      .where(
        and(
          eq(schema.studyTasks.userId, userId),
          gte(schema.studyTasks.completedAt, cutoff)
        )
      )
      .limit(200),
    db.query.userLevels.findFirst({
      columns: { lastActiveDate: true },
      where: eq(schema.userLevels.userId, userId),
    }),
  ]);

  const dateSet = new Set<string>();
  const addDate = (d: Date | string | null | undefined) => {
    if (!d) return;
    if (typeof d === "string") {
      if (/^\d{4}-\d{2}-\d{2}/.test(d)) dateSet.add(d.slice(0, 10));
      return;
    }
    dateSet.add(d.toISOString().slice(0, 10));
  };

  for (const r of xpRows) addDate(r.dt);
  for (const r of sessionRows) addDate(r.dt);
  for (const r of practiceRows) addDate(r.dt);
  for (const r of taskRows) addDate(r.dt);
  addDate(levelRow?.lastActiveDate);

  return Array.from(dateSet).sort();
}
