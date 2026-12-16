import { and, asc, desc, eq, ilike, lte, or, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { awardXpAndSync, getUserGamificationSnapshot } from "./gamification";
import { todayIsoUtc } from "@/lib/utils";
import type { GlobalSearchResult } from "@/components/interactions/SearchExpand";
import type { RoadmapNodeStatus } from "@/types/kamish";

export async function listRoadmapsWithProgress(userId?: string | null) {
  const [roadmapsList, allTopics, progressRows] = await Promise.all([
    db.select().from(schema.roadmaps).orderBy(asc(schema.roadmaps.displayOrder)),
    db.select({ id: schema.roadmapTopics.id, roadmapId: schema.roadmapTopics.roadmapId }).from(schema.roadmapTopics),
    userId
      ? db
          .select()
          .from(schema.userRoadmapProgress)
          .where(eq(schema.userRoadmapProgress.userId, userId))
      : Promise.resolve([]),
  ]);

  const totalByRoadmap = new Map<number, number>();
  for (const t of allTopics) {
    totalByRoadmap.set(t.roadmapId, (totalByRoadmap.get(t.roadmapId) ?? 0) + 1);
  }

  const completedByRoadmap = new Map<number, number>();
  const inProgressByRoadmap = new Map<number, number>();
  for (const p of progressRows) {
    if (p.status === "completed") {
      completedByRoadmap.set(p.roadmapId, (completedByRoadmap.get(p.roadmapId) ?? 0) + 1);
    } else if (p.status === "in_progress") {
      inProgressByRoadmap.set(p.roadmapId, (inProgressByRoadmap.get(p.roadmapId) ?? 0) + 1);
    }
  }

  return roadmapsList.map((r) => {
    const totalTopics = totalByRoadmap.get(r.id) ?? 0;
    const completedTopics = completedByRoadmap.get(r.id) ?? 0;
    const inProgressTopics = inProgressByRoadmap.get(r.id) ?? 0;
    const completionPercent = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;
    return {
      ...r,
      totalTopics,
      completedTopics,
      inProgressTopics,
      completionPercent,
    };
  });
}

export async function getRoadmapDetail(slug: string, userId?: string | null) {
  const roadmap = await db.query.roadmaps.findFirst({
    where: eq(schema.roadmaps.slug, slug),
  });
  if (!roadmap) return null;

  const [stages, modules, topics, deps, progressRows, savedRows] = await Promise.all([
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
    userId
      ? db
          .select()
          .from(schema.userRoadmapProgress)
          .where(
            and(
              eq(schema.userRoadmapProgress.userId, userId),
              eq(schema.userRoadmapProgress.roadmapId, roadmap.id)
            )
          )
      : Promise.resolve([]),
    userId
      ? db
          .select()
          .from(schema.userSavedItems)
          .where(eq(schema.userSavedItems.userId, userId))
      : Promise.resolve([]),
  ]);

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

  const existing = await db.query.userRoadmapProgress.findFirst({
    where: and(
      eq(schema.userRoadmapProgress.userId, params.userId),
      eq(schema.userRoadmapProgress.topicId, topic.id)
    ),
  });

  const now = new Date();
  if (existing) {
    await db
      .update(schema.userRoadmapProgress)
      .set({
        status: params.status,
        notes: params.notes ?? existing.notes,
        startedAt:
          existing.startedAt ??
          (params.status === "in_progress" || params.status === "completed" ? now : null),
        completedAt: params.status === "completed" ? existing.completedAt ?? now : null,
        updatedAt: now,
      })
      .where(eq(schema.userRoadmapProgress.id, existing.id));
  } else {
    await db.insert(schema.userRoadmapProgress).values({
      userId: params.userId,
      roadmapId: topic.roadmapId,
      topicId: topic.id,
      status: params.status,
      notes: params.notes ?? "",
      startedAt: params.status === "in_progress" || params.status === "completed" ? now : null,
      completedAt: params.status === "completed" ? now : null,
    });
  }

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

  return { topicId: topic.id, status: params.status, xpResult };
}

export async function searchPlatformCatalog(
  userId: string | null,
  query: string
): Promise<GlobalSearchResult[]> {
  const q = query.trim();
  const pattern = `%${q}%`;

  const [roadmapMatches, topicMatches, resourceMatches, projectMatches, placementMatches, sheetMatches] =
    await Promise.all([
      db
        .select()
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
            .innerJoin(schema.roadmaps, eq(schema.roadmapTopics.roadmapId, schema.roadmaps.id))
            .where(
              or(
                ilike(schema.roadmapTopics.title, pattern),
                ilike(schema.roadmapTopics.summary, pattern)
              )
            )
            .limit(6)
        : Promise.resolve([]),
      db
        .select()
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
        .select()
        .from(schema.projects)
        .where(
          q
            ? or(ilike(schema.projects.title, pattern), ilike(schema.projects.tagline, pattern))
            : undefined
        )
        .limit(4),
      db
        .select()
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
      userId && q
        ? db
            .select()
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

  const out: GlobalSearchResult[] = [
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
    ...sheetMatches.map((sh) => ({
      id: `sh-${sh.id}`,
      category: "Study Sheet" as const,
      title: sh.title,
      subtitle: sh.topicSlug,
      href: `/assistant?sheet=${sh.id}`,
    })),
  ];

  return out;
}

export async function getPersonalizedHomeData(userId: string) {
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
  ] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(schema.profiles.id, userId) }),
    db.query.userPreferences.findFirst({ where: eq(schema.userPreferences.userId, userId) }),
    getUserGamificationSnapshot(userId),
    listRoadmapsWithProgress(userId),
    db
      .select()
      .from(schema.studyPlans)
      .where(and(eq(schema.studyPlans.userId, userId), eq(schema.studyPlans.status, "active")))
      .orderBy(desc(schema.studyPlans.lastActivityAt))
      .limit(1),
    db.select().from(schema.projects).limit(3),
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
      .where(and(eq(schema.flashcards.userId, userId), lte(schema.flashcards.nextReviewAt, new Date()))),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.savedStudySheets)
      .where(eq(schema.savedStudySheets.userId, userId)),
  ]);

  const targetRole = (prefs?.targetRole ?? "Software Engineer").toLowerCase();
  const roleKeywordMap: Record<string, string[]> = {
    flutter: ["flutter-mobile", "android", "system-design"],
    mobile: ["flutter-mobile", "android", "frontend"],
    android: ["android", "flutter-mobile", "cs-fundamentals"],
    frontend: ["frontend", "fullstack", "system-design"],
    backend: ["backend", "system-design", "cs-fundamentals"],
    "ai": ["ai-ml", "data-engineering", "backend"],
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

  let todayPlanTasks: Array<{ id: number; title: string; status: string; estMinutes: number }> = [];
  if (activePlans[0]) {
    const todayDay = await db.query.studyDays.findFirst({
      where: and(
        eq(schema.studyDays.planId, activePlans[0].id),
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
        .where(eq(schema.studyTasks.dayId, todayDay.id))
        .orderBy(asc(schema.studyTasks.rank));
    }
  }

  // Weak subject signals from practice accuracy
  const subjectsList = await db.select().from(schema.subjects);
  const subNameMap = new Map(subjectsList.map((s) => [s.id, s.name]));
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
