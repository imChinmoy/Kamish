import { notFound } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { hasConfiguredDatabaseUrl } from "@/lib/db";
import { getRoadmapDetail } from "@/server/services/ecosystem";
import { ROADMAP_CATALOG } from "@/lib/curriculum/kamish-catalog";
import {
  RoadmapVisualizerClient,
  type VisualizerDetail,
} from "@/components/roadmaps/roadmap-visualizer-client";

export const dynamic = "force-dynamic";

export default async function RoadmapDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ topic?: string }>;
}) {
  const { slug } = await params;
  const { topic } = await searchParams;
  const user = await getAuthenticatedUser();

  let detail: VisualizerDetail | null = null;

  if (hasConfiguredDatabaseUrl()) {
    try {
      detail = (await getRoadmapDetail(slug, user?.id ?? null)) as VisualizerDetail | null;
    } catch {
      detail = null;
    }
  }

  if (!detail) {
    const fallback = ROADMAP_CATALOG.find((r) => r.slug === slug);
    if (!fallback) notFound();

    let stageSeq = 1;
    let modSeq = 1;
    let topicSeq = 1;
    const stages: VisualizerDetail["stages"] = [];
    const modules: VisualizerDetail["modules"] = [];
    const topics: VisualizerDetail["topics"] = [];
    const slugMap = new Map<string, number>();

    for (let sIdx = 0; sIdx < fallback.stages.length; sIdx++) {
      const s = fallback.stages[sIdx];
      const stageId = stageSeq++;
      stages.push({
        id: stageId,
        stageOrder: sIdx + 1,
        title: s.title,
        description: s.description,
        estHours: 12,
        milestoneTitle: s.milestoneTitle,
        xpReward: s.xpReward,
      });
      for (let mIdx = 0; mIdx < s.modules.length; mIdx++) {
        const m = s.modules[mIdx];
        const modId = modSeq++;
        modules.push({
          id: modId,
          stageId,
          moduleOrder: mIdx + 1,
          title: m.title,
          description: m.description,
        });
        for (const t of m.topics) {
          const tid = topicSeq++;
          slugMap.set(t.slug, tid);
          topics.push({
            id: tid,
            stageId,
            moduleId: modId,
            slug: t.slug,
            title: t.title,
            summary: t.summary,
            whyItMatters: t.whyItMatters,
            estMinutes: t.estMinutes,
            difficulty: t.difficulty,
            xpReward: t.xpReward,
            nodeKind: t.nodeKind,
            posX: t.posX,
            posY: t.posY,
            resources: t.resources,
            practicePrompts: t.practicePrompts,
            isOptional: Boolean(t.isOptional),
            status: "not_started",
            userNotes: "",
            isSaved: false,
          });
        }
      }
    }

    const dependencies: VisualizerDetail["dependencies"] = [];
    let depId = 1;
    for (const s of fallback.stages) {
      for (const m of s.modules) {
        for (const t of m.topics) {
          const tid = slugMap.get(t.slug);
          for (const pSlug of t.prerequisiteSlugs ?? []) {
            const pid = slugMap.get(pSlug);
            if (tid && pid) {
              dependencies.push({
                id: depId++,
                topicId: tid,
                prerequisiteTopicId: pid,
                relationType: "required",
              });
            }
          }
        }
      }
    }

    detail = {
      roadmap: {
        id: 1,
        slug: fallback.slug,
        title: fallback.title,
        subtitle: fallback.subtitle,
        category: fallback.category,
        difficulty: fallback.difficulty,
        estHours: fallback.estHours,
        description: fallback.description,
        objectives: fallback.objectives,
        prerequisites: fallback.prerequisites,
        isSaved: false,
        completionPercent: 0,
        completedCount: 0,
        totalCount: topics.length,
      },
      stages,
      modules,
      topics,
      dependencies,
    };
  }

  return (
    <RoadmapVisualizerClient
      detail={detail}
      initialTopicSlug={topic}
      isAuthenticated={Boolean(user)}
    />
  );
}
