import { and, asc, desc, eq, ilike, lte, or, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { awardXpAndSync, getUserGamificationSnapshot } from "./gamification";
import { getAllSubjectsWithTopics } from "@/server/repositories/curriculum";
import {
  RedisKeys,
  cacheGetOrSet,
  invalidateUserOverviewCaches,
} from "@/lib/redis";
import { todayIsoUtc } from "@/lib/utils";
import type { GlobalSearchResult } from "@/components/interactions/SearchExpand";
import type { RoadmapNodeStatus } from "@/types/kamish";

function escapeLikePattern(raw: string): string {
  return raw.replace(/[\\%_]/g, "\\$&");
}

export async function listRoadmapsWithProgress(userId?: string | null) {
  const [catalogRoadmaps, progressGrouped] = await Promise.all([
    cacheGetOrSet(
      RedisKeys.catalogRoadmaps(),
      { ttlSeconds: 1800, swrSeconds: 300 },
      async () => {
        const [roadmapsList, topicCounts] = await Promise.all([
          db.select().from(schema.roadmaps).orderBy(asc(schema.roadmaps.displayOrder)),
          db
            .select({
              roadmapId: schema.roadmapTopics.roadmapId,
              totalCount: sql<number>`count(*)::int`,
            })
            .from(schema.roadmapTopics)
            .groupBy(schema.roadmapTopics.roadmapId),
        ]);
        const countMap = new Map(topicCounts.map((c) => [c.roadmapId, c.totalCount]));
        return roadmapsList.map((r) => ({
          ...r,
          totalTopics: countMap.get(r.id) ?? 0,
        }));
      }
    ),
    userId
      ? db
          .select({
            roadmapId: schema.userRoadmapProgress.roadmapId,
            status: schema.userRoadmapProgress.status,
            count: sql<number>`count(*)::int`,
          })
          .from(schema.userRoadmapProgress)
          .where(eq(schema.userRoadmapProgress.userId, userId))
          .groupBy(schema.userRoadmapProgress.roadmapId, schema.userRoadmapProgress.status)
      : Promise.resolve([]),
  ]);

  const completedByRoadmap = new Map<number, number>();
  const inProgressByRoadmap = new Map<number, number>();
  for (const p of progressGrouped) {
    if (p.status === "completed") {
      completedByRoadmap.set(p.roadmapId, p.count);
    } else if (p.status === "in_progress") {
      inProgressByRoadmap.set(p.roadmapId, p.count);
    }
  }

  return catalogRoadmaps.map((r) => {
    const completedTopics = completedByRoadmap.get(r.id) ?? 0;
    const inProgressTopics = inProgressByRoadmap.get(r.id) ?? 0;
    const completionPercent =
      r.totalTopics > 0 ? Math.round((completedTopics / r.totalTopics) * 100) : 0;
    return {
      ...r,
      completedTopics,
      inProgressTopics,
      completionPercent,
    };
  });
}

export async function getRoadmapDetail(slug: string, userId?: string | null) {
  const staticDetail = await cacheGetOrSet(
    RedisKeys.roadmapDetail(slug),
    { ttlSeconds: 1800, swrSeconds: 300 },
    async () => {
      const roadmap = await db.query.roadmaps.findFirst({
        where: eq(schema.roadmaps.slug, slug),
      });
      if (!roadmap) return null;

      const [stages, modules, topics, deps] = await Promise.all([
        db
          .select()
          .from(schema.roadmapStages)
          .where(eq(schema.roadmapStages.roadmapId, roadmap.id))
          .orderBy(asc(schema.roadmapStages.stageOrder)),
        db
          .select()
          .from(schema.roadmapModules)
          .where(eq(schema.roadmapModules.roadmapId, roadmap.id))
          .orderBy(asc(schema.roadmapModules.moduleOrder)),
        db
          .select()
          .from(schema.roadmapTopics)
          .where(eq(schema.roadmapTopics.roadmapId, roadmap.id))
          .orderBy(asc(schema.roadmapTopics.stageId), asc(schema.roadmapTopics.id)),
        db
          .select()
          .from(schema.roadmapDependencies)
          .where(eq(schema.roadmapDependencies.roadmapId, roadmap.id)),
      ]);

      return { roadmap, stages, modules, topics, deps };
    }
  );

  if (!staticDetail) return null;
  const { roadmap, stages, modules, topics, deps } = staticDetail;

  const [progressRows, savedRows] = userId
    ? await Promise.all([
        db
          .select({
            topicId: schema.userRoadmapProgress.topicId,
            status: schema.userRoadmapProgress.status,
            notes: schema.userRoadmapProgress.notes,
          })
          .from(schema.userRoadmapProgress)
          .where(
            and(
              eq(schema.userRoadmapProgress.userId, userId),
              eq(schema.userRoadmapProgress.roadmapId, roadmap.id)
            )
          ),
        db
          .select({
            itemType: schema.userSavedItems.itemType,
            itemSlug: schema.userSavedItems.itemSlug,
          })
          .from(schema.userSavedItems)
          .where(eq(schema.userSavedItems.userId, userId)),
      ])
    : [[], []];

  const progressMap = new Map(progressRows.map((p) => [p.topicId, p]));
  const savedSet = new Set(savedRows.map((s) => `${s.itemType}:${s.itemSlug}`));

  const enrichedTopics = topics.map((t) => {
    const p = progressMap.get(t.id);
    return {
      ...t,
      status: (p?.status ?? "not_started") as RoadmapNodeStatus,
      userNotes: p?.notes ?? "",
      isSaved: savedSet.has(`topic:${t.slug}`),
    };
  });

  const completedCount = enrichedTopics.filter((t) => t.status === "completed").length;
  const completionPercent =
    enrichedTopics.length > 0 ? Math.round((completedCount / enrichedTopics.length) * 100) : 0;

  return {
    roadmap: {
      ...roadmap,
      isSaved: savedSet.has(`roadmap:${roadmap.slug}`),
      completionPercent,
      completedCount,
      totalCount: enrichedTopics.length,
    },
    stages,
    modules,
    topics: enrichedTopics,
    dependencies: deps,
  };
}

export async function updateRoadmapTopicProgress(params: {
  userId: string;
  topicId: number;
  status: RoadmapNodeStatus;
  notes?: string;
}) {
  const topic = await db.query.roadmapTopics.findFirst({
    where: eq(schema.roadmapTopics.id, params.topicId),
  });
  if (!topic) {
    throw new Error("Roadmap topic not found.");
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    const existing = await tx.query.userRoadmapProgress.findFirst({
      where: and(
        eq(schema.userRoadmapProgress.userId, params.userId),
        eq(schema.userRoadmapProgress.topicId, topic.id)
      ),
    });

    await tx
      .insert(schema.userRoadmapProgress)
      .values({
        userId: params.userId,
        roadmapId: topic.roadmapId,
        topicId: topic.id,
        status: params.status,
        notes: params.notes ?? existing?.notes ?? "",
        startedAt:
          existing?.startedAt ??
          (params.status === "in_progress" || params.status === "completed" ? now : null),
        completedAt:
          params.status === "completed" ? existing?.completedAt ?? now : null,
      })
      .onConflictDoUpdate({
        target: [
          schema.userRoadmapProgress.userId,
          schema.userRoadmapProgress.topicId,
        ],
        set: {
          status: params.status,
          notes: params.notes ?? existing?.notes ?? "",
          startedAt:
            existing?.startedAt ??
            (params.status === "in_progress" || params.status === "completed" ? now : null),
          completedAt:
            params.status === "completed" ? existing?.completedAt ?? now : null,
          updatedAt: now,
        },
      });
  });

  let xpResult: Awaited<ReturnType<typeof awardXpAndSync>> | null = null;
  if (params.status === "completed") {
    xpResult = await awardXpAndSync({
      userId: params.userId,
      eventKey: `roadmap_topic:${topic.id}`,
      sourceType: "roadmap_topic",
      sourceId: String(topic.id),
      xpAmount: topic.xpReward,
      description: `Completed roadmap topic: ${topic.title}`,
    });
  }

  await invalidateUserOverviewCaches(params.userId, true);
  return { topicId: topic.id, status: params.status, xpResult };
}

export async function searchPlatformCatalog(
  userId: string | null,
  query: string
): Promise<GlobalSearchResult[]> {
  const q = query.trim().slice(0, 80);
  const pattern = `%${escapeLikePattern(q)}%`;

  const [publicResults, sheetMatches] = await Promise.all([
    cacheGetOrSet(
      RedisKeys.searchCatalog(q || "__default__"),
      { ttlSeconds: 300, stampedeProtection: false },
      async () => {
        const [roadmapMatches, topicMatches, resourceMatches, projectMatches, placementMatches] =
          await Promise.all([
            db
              .select({
                id: schema.roadmaps.id,
                title: schema.roadmaps.title,
                slug: schema.roadmaps.slug,
                estHours: schema.roadmaps.estHours,
                subtitle: schema.roadmaps.subtitle,
              })
              .from(schema.roadmaps)
              .where(
                q
                  ? or(
                      ilike(schema.roadmaps.title, pattern),
                      ilike(schema.roadmaps.subtitle, pattern)
                    )
                  : undefined
              )
              .orderBy(asc(schema.roadmaps.displayOrder))
              .limit(5),
            q
              ? db
                  .select({
                    id: schema.roadmapTopics.id,
                    title: schema.roadmapTopics.title,
                    slug: schema.roadmapTopics.slug,
                    roadmapSlug: schema.roadmaps.slug,
                    roadmapTitle: schema.roadmaps.title,
                  })
                  .from(schema.roadmapTopics)
                  .innerJoin(
                    schema.roadmaps,
                    eq(schema.roadmapTopics.roadmapId, schema.roadmaps.id)
                  )
                  .where(
                    or(
                      ilike(schema.roadmapTopics.title, pattern),
                      ilike(schema.roadmapTopics.summary, pattern)
                    )
                  )
                  .limit(6)
              : Promise.resolve([]),
            db
              .select({
                id: schema.learningResources.id,
                title: schema.learningResources.title,
                slug: schema.learningResources.slug,
                resourceType: schema.learningResources.resourceType,
              })
              .from(schema.learningResources)
              .where(
                q
                  ? or(
                      ilike(schema.learningResources.title, pattern),
                      ilike(schema.learningResources.summary, pattern)
                    )
                  : undefined
              )
              .limit(4),
            db
              .select({
                id: schema.projects.id,
                title: schema.projects.title,
                slug: schema.projects.slug,
                estHours: schema.projects.estHours,
                category: schema.projects.category,
              })
              .from(schema.projects)
              .where(
                q
                  ? or(
                      ilike(schema.projects.title, pattern),
                      ilike(schema.projects.tagline, pattern)
                    )
                  : undefined
              )
              .limit(4),
            db
              .select({
                id: schema.placementTracks.id,
                title: schema.placementTracks.title,
                slug: schema.placementTracks.slug,
                trackKind: schema.placementTracks.trackKind,
              })
              .from(schema.placementTracks)
              .where(
                q
                  ? or(
                      ilike(schema.placementTracks.title, pattern),
                      ilike(schema.placementTracks.description, pattern)
                    )
                  : undefined
              )
              .limit(3),
          ]);

        const publicOut: GlobalSearchResult[] = [
          ...roadmapMatches.map((r) => ({
            id: `rm-${r.id}`,
            category: "Roadmap" as const,
            title: r.title,
            subtitle: `${r.estHours}h · ${r.subtitle}`,
            href: `/roadmaps/${r.slug}`,
          })),
          ...topicMatches.map((t) => ({
            id: `tp-${t.id}`,
            category: "Topic" as const,
            title: t.title,
            subtitle: t.roadmapTitle,
            href: `/roadmaps/${t.roadmapSlug}?topic=${encodeURIComponent(t.slug)}`,
          })),
          ...resourceMatches.map((res) => ({
            id: `res-${res.id}`,
            category: "Resource" as const,
            title: res.title,
            subtitle: res.resourceType,
            href: `/learn?slug=${encodeURIComponent(res.slug)}`,
          })),
          ...projectMatches.map((p) => ({
            id: `proj-${p.id}`,
            category: "Project" as const,
            title: p.title,
            subtitle: `${p.estHours}h · ${p.category}`,
            href: `/projects?slug=${encodeURIComponent(p.slug)}`,
          })),
          ...placementMatches.map((pl) => ({
            id: `pl-${pl.id}`,
            category: "Placement" as const,
            title: pl.title,
            subtitle: pl.trackKind,
            href: `/placement?track=${encodeURIComponent(pl.slug)}`,
          })),
        ];
        return publicOut;
      }
    ),
    userId && q
      ? db
          .select({
            id: schema.savedStudySheets.id,
            title: schema.savedStudySheets.title,
            topicSlug: schema.savedStudySheets.topicSlug,
          })
          .from(schema.savedStudySheets)
          .where(
            and(
              eq(schema.savedStudySheets.userId, userId),
              ilike(schema.savedStudySheets.title, pattern)
            )
          )
          .limit(4)
      : Promise.resolve([]),
  ]);

  return [
    ...publicResults,
    ...sheetMatches.map((sh) => ({
      id: `sh-${sh.id}`,
      category: "Study Sheet" as const,
      title: sh.title,
      subtitle: sh.topicSlug,
      href: `/assistant?sheet=${sh.id}`,
    })),
  ];
}

export async function getPersonalizedHomeData(userId: string) {
  return await cacheGetOrSet(
    RedisKeys.userHome(userId),
    { ttlSeconds: 90, swrSeconds: 30 },
    async () => {
      const today = todayIsoUtc();
      const [
        profile,
        prefs,
        gamification,
        roadmapsList,
        activePlans,
        projectsList,
        practiceRows,
        dueCardsCountRows,
        sheetsCountRows,
        subjectsCatalog,
      ] = await Promise.all([
        db.query.profiles.findFirst({ where: eq(schema.profiles.id, userId) }),
        db.query.userPreferences.findFirst({
          where: eq(schema.userPreferences.userId, userId),
        }),
        getUserGamificationSnapshot(userId),
        listRoadmapsWithProgress(userId),
        db
          .select()
          .from(schema.studyPlans)
          .where(
            and(
              eq(schema.studyPlans.userId, userId),
              eq(schema.studyPlans.status, "active")
            )
          )
          .orderBy(desc(schema.studyPlans.lastActivityAt))
          .limit(1),
        db
          .select({
            slug: schema.projects.slug,
            title: schema.projects.title,
            tagline: schema.projects.tagline,
            difficulty: schema.projects.difficulty,
            estHours: schema.projects.estHours,
            techStack: schema.projects.techStack,
          })
          .from(schema.projects)
          .limit(3),
        db
          .select({
            id: schema.practiceRecords.id,
            subjectId: schema.practiceRecords.subjectId,
            isCorrect: schema.practiceRecords.isCorrect,
            problemTitle: schema.practiceRecords.problemTitle,
            difficulty: schema.practiceRecords.difficulty,
            solvedAt: schema.practiceRecords.solvedAt,
          })
          .from(schema.practiceRecords)
          .where(eq(schema.practiceRecords.userId, userId))
          .orderBy(desc(schema.practiceRecords.solvedAt))
          .limit(30),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(schema.flashcards)
          .where(
            and(
              eq(schema.flashcards.userId, userId),
              lte(schema.flashcards.nextReviewAt, new Date())
            )
          ),
        db
          .select({ count: sql<number>`count(*)::int` })
          .from(schema.savedStudySheets)
          .where(eq(schema.savedStudySheets.userId, userId)),
        getAllSubjectsWithTopics(),
      ]);

      const targetRole = (prefs?.targetRole ?? "Software Engineer").toLowerCase();
      const roleKeywordMap: Record<string, string[]> = {
        flutter: ["flutter-mobile", "android", "system-design"],
        mobile: ["flutter-mobile", "android", "frontend"],
        android: ["android", "flutter-mobile", "cs-fundamentals"],
        frontend: ["frontend", "fullstack", "system-design"],
        backend: ["backend", "system-design", "cs-fundamentals"],
        ai: ["ai-ml", "data-engineering", "backend"],
        ml: ["ai-ml", "data-engineering", "languages"],
        data: ["data-engineering", "ai-ml", "backend"],
        devops: ["devops-cloud", "cybersecurity", "backend"],
        security: ["cybersecurity", "backend", "devops-cloud"],
      };

      let matchedSlugs = ["fullstack", "backend", "system-design"];
      for (const [k, slugs] of Object.entries(roleKeywordMap)) {
        if (targetRole.includes(k)) {
          matchedSlugs = slugs;
          break;
        }
      }

      const activeRoadmap =
        roadmapsList.find((r) => r.completedTopics > 0 || r.inProgressTopics > 0) ??
        roadmapsList.find((r) => r.slug === matchedSlugs[0]) ??
        roadmapsList[0] ??
        null;

      const recommendedRoadmaps = roadmapsList
        .filter((r) => matchedSlugs.includes(r.slug) || r.isFeatured)
        .slice(0, 3);

      let todayPlanTasks: Array<{
        id: number;
        title: string;
        status: string;
        estMinutes: number;
      }> = [];
      if (activePlans[0]) {
        const todayDay = await db.query.studyDays.findFirst({
          where: and(
            eq(schema.studyDays.planId, activePlans[0].id),
            eq(schema.studyDays.userId, userId),
            eq(schema.studyDays.calendarDate, today)
          ),
        });
        if (todayDay) {
          todayPlanTasks = await db
            .select({
              id: schema.studyTasks.id,
              title: schema.studyTasks.title,
              status: schema.studyTasks.status,
              estMinutes: schema.studyTasks.estMinutes,
            })
            .from(schema.studyTasks)
            .where(
              and(
                eq(schema.studyTasks.dayId, todayDay.id),
                eq(schema.studyTasks.userId, userId)
              )
            )
            .orderBy(asc(schema.studyTasks.rank));
        }
      }

      const subNameMap = new Map(subjectsCatalog.map((s) => [s.id, s.name]));
      const subStats = new Map<number, { total: number; correct: number }>();
      for (const r of practiceRows) {
        const cur = subStats.get(r.subjectId) ?? { total: 0, correct: 0 };
        cur.total += 1;
        if (r.isCorrect) cur.correct += 1;
        subStats.set(r.subjectId, cur);
      }
      const weakAreas = Array.from(subStats.entries())
        .map(([subId, st]) => ({
          subjectId: subId,
          subjectName: subNameMap.get(subId) ?? "General",
          accuracy: Math.round((st.correct / st.total) * 100),
          attempts: st.total,
        }))
        .filter((x) => x.accuracy < 75)
        .sort((a, b) => a.accuracy - b.accuracy)
        .slice(0, 3);

      return {
        greetingName: profile?.fullName || profile?.email?.split("@")[0] || "Engineer",
        avatarUrl: profile?.avatarUrl ?? null,
        bannerUrl: profile?.bannerUrl ?? null,
        targetRole: prefs?.targetRole ?? "Software Engineer",
        careerStage: prefs?.careerStage ?? "student",
        gamification,
        activeRoadmap,
        recommendedRoadmaps,
        activePlan: activePlans[0] ?? null,
        todayPlanTasks,
        suggestedProjects: projectsList,
        weakAreas,
        recentPractice: practiceRows.slice(0, 5),
        dueFlashcardsCount: dueCardsCountRows[0]?.count ?? 0,
        savedSheetsCount: sheetsCountRows[0]?.count ?? 0,
      };
    }
  );
}
