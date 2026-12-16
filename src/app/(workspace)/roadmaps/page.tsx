import { eq } from "drizzle-orm";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { db, hasConfiguredDatabaseUrl, schema } from "@/lib/db";
import { listRoadmapsWithProgress } from "@/server/services/ecosystem";
import { ROADMAP_CATALOG } from "@/lib/curriculum/kamish-catalog";
import { RoadmapsDirectoryClient, type RoadmapSummaryItem } from "@/components/roadmaps/roadmaps-directory-client";

export const dynamic = "force-dynamic";

export default async function RoadmapsPage() {
  const user = await getAuthenticatedUser();
  let roadmaps: RoadmapSummaryItem[] = [];

  if (hasConfiguredDatabaseUrl()) {
    try {
      const [rows, saved] = await Promise.all([
        listRoadmapsWithProgress(user?.id ?? null),
        user
          ? db
              .select()
              .from(schema.userSavedItems)
              .where(eq(schema.userSavedItems.userId, user.id))
          : Promise.resolve([]),
      ]);
      const savedSet = new Set(
        saved.filter((s) => s.itemType === "roadmap").map((s) => s.itemSlug)
      );
      roadmaps = rows.map((r) => ({ ...r, isSaved: savedSet.has(r.slug) }));
    } catch {
      roadmaps = [];
    }
  }

  if (roadmaps.length === 0) {
    roadmaps = ROADMAP_CATALOG.map((r, idx) => ({
      id: idx + 1,
      slug: r.slug,
      title: r.title,
      subtitle: r.subtitle,
      category: r.category,
      difficulty: r.difficulty,
      estHours: r.estHours,
      tags: r.tags,
      isFeatured: r.isFeatured,
      totalTopics: r.stages.reduce(
        (acc, st) => acc + st.modules.reduce((mAcc, m) => mAcc + m.topics.length, 0),
        0
      ),
      completedTopics: 0,
      inProgressTopics: 0,
      completionPercent: 0,
      isSaved: false,
    }));
  }

  return (
    <RoadmapsDirectoryClient
      roadmaps={roadmaps}
      isAuthenticated={Boolean(user)}
    />
  );
}
