import { getAuthenticatedUser, ensureProfileRecord } from "@/lib/auth/session";
import { hasConfiguredDatabaseUrl } from "@/lib/db";
import { getAllSubjectsWithTopics } from "@/server/repositories/curriculum";
import { CURRICULUM_CATALOG } from "@/lib/curriculum/catalog";
import { OnboardingWizard, type CatalogSubject } from "@/components/onboarding/onboarding-wizard";

export const dynamic = "force-dynamic";

function catalogFromStatic(): CatalogSubject[] {
  return CURRICULUM_CATALOG.map((s, sIdx) => ({
    id: sIdx + 1,
    slug: s.slug,
    name: s.name,
    description: s.description,
    defaultImportance: s.defaultImportance,
    topics: s.topics.map((t, tIdx) => ({
      id: (sIdx + 1) * 100 + tIdx + 1,
      slug: t.slug,
      title: t.title,
      categoryName: t.categoryName,
      taskType: t.taskType,
      difficulty: t.difficulty,
      baseEstMinutes: t.baseEstMinutes,
      priorityRank: t.priorityRank,
    })),
  }));
}

export default async function PlanlyDraftPage() {
  const user = await getAuthenticatedUser();
  const hasDb = hasConfiguredDatabaseUrl();

  let catalog: CatalogSubject[] = [];
  if (hasDb) {
    try {
      if (user) await ensureProfileRecord(user);
      const rows = await getAllSubjectsWithTopics();
      catalog = rows.map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        description: s.description,
        defaultImportance: s.defaultImportance,
        topics: s.topics.map((t) => ({
          id: t.id,
          slug: t.slug,
          title: t.title,
          categoryName: t.categoryName,
          taskType: t.taskType,
          difficulty: t.difficulty,
          baseEstMinutes: t.baseEstMinutes,
          priorityRank: t.priorityRank,
        })),
      }));
    } catch {
      catalog = catalogFromStatic();
    }
  } else {
    catalog = catalogFromStatic();
  }

  const initialFullName =
    (typeof user?.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
    user?.email?.split("@")[0] ||
    "";

  return (
    <OnboardingWizard
      isAuthenticated={Boolean(user)}
      hasDatabase={hasDb}
      initialFullName={initialFullName}
      catalog={catalog}
    />
  );
}
