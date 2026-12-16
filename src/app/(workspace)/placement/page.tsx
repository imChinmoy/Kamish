import { desc, eq } from "drizzle-orm";
import { ensureProfileRecord, getAuthenticatedUser } from "@/lib/auth/session";
import { db, hasConfiguredDatabaseUrl, schema } from "@/lib/db";
import { PLACEMENT_TRACKS_CATALOG } from "@/lib/curriculum/kamish-catalog";
import { PlacementClient, type PlacementTrackItem } from "@/components/placement/placement-client";

export const dynamic = "force-dynamic";

export default async function PlacementPage({
  searchParams,
}: {
  searchParams: Promise<{ track?: string }>;
}) {
  const user = await getAuthenticatedUser();
  const { track } = await searchParams;

  let tracks: PlacementTrackItem[] = [];
  let latestInterview = null;

  if (hasConfiguredDatabaseUrl()) {
    try {
      if (user) await ensureProfileRecord(user);
      const [rows, interviews] = await Promise.all([
        db.select().from(schema.placementTracks),
        user
          ? db
              .select()
              .from(schema.mockInterviews)
              .where(eq(schema.mockInterviews.userId, user.id))
              .orderBy(desc(schema.mockInterviews.createdAt))
              .limit(1)
          : Promise.resolve([]),
      ]);
      tracks = rows;
      latestInterview = interviews[0] ?? null;
    } catch {
      tracks = [];
    }
  }

  if (tracks.length === 0) {
    tracks = PLACEMENT_TRACKS_CATALOG.map((t, i) => ({ ...t, id: i + 1 }));
  }

  return (
    <PlacementClient
      tracks={tracks}
      initialTrackSlug={track}
      initialInterview={latestInterview}
      isAuthenticated={Boolean(user)}
    />
  );
}
