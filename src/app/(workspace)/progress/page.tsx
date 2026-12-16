import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { ensureProfileRecord, getAuthenticatedUser } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getUserGamificationSnapshot } from "@/server/services/gamification";
import { listRoadmapsWithProgress } from "@/server/services/ecosystem";
import { ProgressClient } from "@/components/progress/progress-client";

export const dynamic = "force-dynamic";

export default async function ProgressPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login?next=/progress");

  await ensureProfileRecord(user);
  const [gamification, roadmapsProgress, [{ practiceCount }], interviews] = await Promise.all([
    getUserGamificationSnapshot(user.id),
    listRoadmapsWithProgress(user.id),
    db
      .select({ practiceCount: sql<number>`count(*)::int` })
      .from(schema.practiceRecords)
      .where(eq(schema.practiceRecords.userId, user.id)),
    db
      .select({ readinessScore: schema.mockInterviews.readinessScore })
      .from(schema.mockInterviews)
      .where(eq(schema.mockInterviews.userId, user.id)),
  ]);

  const completedNodes = roadmapsProgress.reduce((a, r) => a + r.completedTopics, 0);
  const scoredInterviews = interviews.filter((i) => typeof i.readinessScore === "number");
  const interviewAvg =
    scoredInterviews.length > 0
      ? scoredInterviews.reduce((a, b) => a + (b.readinessScore ?? 0), 0) / scoredInterviews.length
      : 0;

  const readinessScore = Math.min(
    100,
    Math.round(
      Math.min(40, practiceCount * 2) +
        Math.min(35, completedNodes * 3) +
        Math.min(25, interviewAvg * 0.25)
    )
  );

  return (
    <ProgressClient
      gamification={gamification}
      roadmapsProgress={roadmapsProgress}
      placementReadinessScore={readinessScore}
      completedProblemsCount={practiceCount}
    />
  );
}
