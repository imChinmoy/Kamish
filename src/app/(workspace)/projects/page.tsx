import { asc, eq } from "drizzle-orm";
import { ensureProfileRecord, getAuthenticatedUser } from "@/lib/auth/session";
import { db, hasConfiguredDatabaseUrl, schema } from "@/lib/db";
import { PROJECTS_CATALOG } from "@/lib/curriculum/kamish-catalog";
import { ProjectsClient, type ProjectCatalogItem } from "@/components/projects/projects-client";

export const dynamic = "force-dynamic";

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string }>;
}) {
  const user = await getAuthenticatedUser();
  const { slug } = await searchParams;

  let projectsList: ProjectCatalogItem[] = [];

  if (hasConfiguredDatabaseUrl()) {
    try {
      if (user) await ensureProfileRecord(user);
      const [projs, milestones, progressRows, savedRows] = await Promise.all([
        db.select().from(schema.projects),
        db.select().from(schema.projectMilestones).orderBy(asc(schema.projectMilestones.stepOrder)),
        user
          ? db
              .select()
              .from(schema.userProjectProgress)
              .where(eq(schema.userProjectProgress.userId, user.id))
          : Promise.resolve([]),
        user
          ? db
              .select()
              .from(schema.userSavedItems)
              .where(eq(schema.userSavedItems.userId, user.id))
          : Promise.resolve([]),
      ]);

      const progMap = new Map(progressRows.map((p) => [p.projectId, p]));
      const savedSet = new Set(
        savedRows.filter((s) => s.itemType === "project").map((s) => s.itemSlug)
      );

      projectsList = projs.map((p) => {
        const pr = progMap.get(p.id);
        return {
          ...p,
          milestones: milestones.filter((m) => m.projectId === p.id),
          progress: {
            status: pr?.status ?? "not_started",
            completedMilestoneIds: pr?.completedMilestoneIds ?? [],
            repoUrl: pr?.repoUrl ?? "",
          },
          isSaved: savedSet.has(p.slug),
        };
      });
    } catch {
      projectsList = [];
    }
  }

  if (projectsList.length === 0) {
    projectsList = PROJECTS_CATALOG.map((p, i) => ({
      id: i + 1,
      slug: p.slug,
      title: p.title,
      tagline: p.tagline,
      difficulty: p.difficulty,
      category: p.category,
      techStack: p.techStack,
      estHours: p.estHours,
      skillsCovered: p.skillsCovered,
      architectureNotes: p.architectureNotes,
      githubChecklist: p.githubChecklist,
      milestones: p.milestones.map((m, mi) => ({
        id: (i + 1) * 100 + mi + 1,
        ...m,
      })),
      progress: { status: "not_started", completedMilestoneIds: [], repoUrl: "" },
      isSaved: false,
    }));
  }

  return (
    <ProjectsClient
      projects={projectsList}
      initialSlug={slug}
      isAuthenticated={Boolean(user)}
    />
  );
}
