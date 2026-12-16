import { eq } from "drizzle-orm";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { db, hasConfiguredDatabaseUrl, schema } from "@/lib/db";
import { ensureUserLevelRow, getUserStreakActivityDates } from "@/server/services/gamification";
import { AppShell, type AppShellUser } from "@/components/layout/app-shell";
import { RiveProvider } from "@/components/rive/RiveProvider";
import { StudyTimerBar } from "@/components/timer/study-timer-bar";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getAuthenticatedUser();

  let levelNumber = 1;
  let levelTitle = "Beginner";
  let currentStreak = 0;
  let longestStreak = 0;
  let streakActivityDates: string[] = [];
  let avatarUrl: string | null = null;
  let profileFullName: string | null = null;

  if (user && hasConfiguredDatabaseUrl()) {
    try {
      const profile = await db.query.profiles.findFirst({
        where: eq(schema.profiles.id, user.id),
      });
      if (profile) {
        avatarUrl = profile.avatarUrl ?? null;
        profileFullName = profile.fullName ?? null;
        const [lvl, activityDates] = await Promise.all([
          ensureUserLevelRow(user.id),
          getUserStreakActivityDates(user.id),
        ]);
        levelNumber = lvl.levelNumber;
        levelTitle = lvl.levelTitle;
        currentStreak = lvl.currentStreak;
        longestStreak = lvl.longestStreak;
        streakActivityDates = activityDates;
      }
    } catch {
      // ignore fallback layout level query
    }
  }

  const shellUser: AppShellUser | null = user
    ? {
        id: user.id,
        email: user.email ?? "",
        fullName:
          profileFullName ||
          (typeof user.user_metadata?.full_name === "string" &&
            user.user_metadata.full_name) ||
          user.email?.split("@")[0] ||
          "Engineer",
        avatarUrl,
        levelNumber,
        levelTitle,
        currentStreak,
        longestStreak,
        streakActivityDates,
      }
    : null;

  return (
    <RiveProvider>
      <AppShell user={shellUser}>
        {children}
        {user ? <StudyTimerBar /> : null}
      </AppShell>
    </RiveProvider>
  );
}
