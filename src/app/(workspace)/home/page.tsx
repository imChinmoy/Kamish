import { ensureProfileRecord, getAuthenticatedUser } from "@/lib/auth/session";
import { hasConfiguredDatabaseUrl } from "@/lib/db";
import { getPersonalizedHomeData, listRoadmapsWithProgress } from "@/server/services/ecosystem";
import { PROJECTS_CATALOG, ROADMAP_CATALOG } from "@/lib/curriculum/kamish-catalog";
import { KamishHomeClient } from "@/components/home/kamish-home-client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getAuthenticatedUser();

  if (user && hasConfiguredDatabaseUrl()) {
    try {
      await ensureProfileRecord(user);
      const data = await getPersonalizedHomeData(user.id);
      return (
        <KamishHomeClient
          isAuthenticated={true}
          greetingName={data.greetingName}
          avatarUrl={data.avatarUrl}
          bannerUrl={data.bannerUrl}
          targetRole={data.targetRole}
          gamification={data.gamification}
          activeRoadmap={data.activeRoadmap}
          recommendedRoadmaps={data.recommendedRoadmaps}
          activePlan={data.activePlan}
          todayPlanTasks={data.todayPlanTasks}
          suggestedProjects={data.suggestedProjects}
          weakAreas={data.weakAreas}
          dueFlashcardsCount={data.dueFlashcardsCount}
          savedSheetsCount={data.savedSheetsCount}
        />
      );
    } catch {
      // fall through to safe overview
    }
  }

  let publicRoadmaps: Array<{
    slug: string;
    title: string;
    subtitle: string;
    estHours: number;
    category: string;
    completionPercent: number;
  }> = [];

  if (hasConfiguredDatabaseUrl()) {
    try {
      const rows = await listRoadmapsWithProgress(null);
      publicRoadmaps = rows.slice(0, 3);
    } catch {
      publicRoadmaps = [];
    }
  }

  if (publicRoadmaps.length === 0) {
    publicRoadmaps = ROADMAP_CATALOG.slice(0, 3).map((r) => ({
      slug: r.slug,
      title: r.title,
      subtitle: r.subtitle,
      estHours: r.estHours,
      category: r.category,
      completionPercent: 0,
    }));
  }

  return (
    <KamishHomeClient
      isAuthenticated={false}
      greetingName="Engineer"
      avatarUrl={null}
      bannerUrl={null}
      targetRole="Software Engineer"
      gamification={{
        level: {
          levelNumber: 1,
          levelTitle: "Beginner",
          totalXp: 0,
          progressPercent: 0,
          xpToNextLevel: 150,
          currentStreak: 0,
        },
        dailyChallenges: [
          {
            id: 1,
            title: "Advance a Roadmap Milestone",
            description: "Sign in and complete your first interactive roadmap topic.",
            progressCount: 0,
            targetCount: 1,
            xpReward: 45,
            completed: false,
          },
        ],
      }}
      activeRoadmap={null}
      recommendedRoadmaps={publicRoadmaps}
      activePlan={null}
      todayPlanTasks={[]}
      suggestedProjects={PROJECTS_CATALOG.slice(0, 3).map((p) => ({
        slug: p.slug,
        title: p.title,
        tagline: p.tagline,
        difficulty: p.difficulty,
        estHours: p.estHours,
        techStack: p.techStack,
      }))}
      weakAreas={[]}
      dueFlashcardsCount={0}
      savedSheetsCount={0}
    />
  );
}
