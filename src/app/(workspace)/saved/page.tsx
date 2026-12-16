import Link from "next/link";
import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { ArrowRight, Bookmark } from "lucide-react";
import { ensureProfileRecord, getAuthenticatedUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { EmptyStateScene } from "@/components/rive/scenes/EmptyStateScene";
import { sanitizeInternalHref } from "@/lib/security";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function SavedPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/saved");

  await ensureProfileRecord(user);
  const items = await db
    .select()
    .from(schema.userSavedItems)
    .where(eq(schema.userSavedItems.userId, user.id))
    .orderBy(desc(schema.userSavedItems.createdAt));

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <p className="type-label text-primary">Bookmarks</p>
        <h1 className="type-display">Saved Resources</h1>
        <p className="type-secondary">
          Quick access to every roadmap, topic node, learning guide, and project you bookmarked.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border py-12 text-center">
          <EmptyStateScene variant="sheets" />
          <h2 className="type-card mt-3">Nothing bookmarked yet</h2>
          <p className="type-secondary mt-1 text-xs">
            Use the heart icon on any roadmap, guide, or project to pin it here.
          </p>
          <Button asChild size="sm" className="mt-4">
            <Link href="/roadmaps">Explore Roadmaps</Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Link
              key={item.id}
              href={sanitizeInternalHref(item.href, "/explore")}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4 transition-colors hover:border-primary/40"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Bookmark className="h-3.5 w-3.5 text-primary" />
                  <Badge variant="outline" className="text-[10px] capitalize">
                    {item.itemType.replace("_", " ")}
                  </Badge>
                </div>
                <div className="mt-1.5 truncate text-sm font-semibold text-foreground">
                  {item.title}
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
