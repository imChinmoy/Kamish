import { eq } from "drizzle-orm";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { db, hasConfiguredDatabaseUrl, schema } from "@/lib/db";
import { LEARNING_RESOURCES_CATALOG } from "@/lib/curriculum/kamish-catalog";
import { LearnHubClient, type LearningResourceItem } from "@/components/learn/learn-hub-client";

export const dynamic = "force-dynamic";

export default async function LearnPage({
  searchParams,
}: {
  searchParams: Promise<{ slug?: string }>;
}) {
  const user = await getAuthenticatedUser();
  const { slug } = await searchParams;

  let resources: LearningResourceItem[] = [];
  if (hasConfiguredDatabaseUrl()) {
    try {
      const [rows, saved] = await Promise.all([
        db.select().from(schema.learningResources),
        user
          ? db
              .select()
              .from(schema.userSavedItems)
              .where(eq(schema.userSavedItems.userId, user.id))
          : Promise.resolve([]),
      ]);
      const savedSet = new Set(
        saved.filter((s) => s.itemType === "resource").map((s) => s.itemSlug)
      );
      resources = rows.map((r) => ({ ...r, isSaved: savedSet.has(r.slug) }));
    } catch {
      resources = [];
    }
  }

  if (resources.length === 0) {
    resources = LEARNING_RESOURCES_CATALOG.map((r, i) => ({
      ...r,
      id: i + 1,
      isSaved: false,
    }));
  }

  return (
    <LearnHubClient
      resources={resources}
      initialSlug={slug}
      isAuthenticated={Boolean(user)}
    />
  );
}
