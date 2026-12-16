import { eq } from "drizzle-orm";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { db, hasConfiguredDatabaseUrl, schema } from "@/lib/db";
import { ensureUserLevelRow } from "@/server/services/gamification";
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
  let avatarUrl: string | null = null;

  if (user && hasConfiguredDatabaseUrl()) {
    try {
      const profile = await db.query.profiles.findFirst({
        where: eq(schema.profiles.id, user.id),
      });
      if (profile) {
        avatarUrl = profile.avatarUrl ?? null;
        const lvl = await ensureUserLevelRow(user.id);
        levelNumber = lvl.levelNumber;
        levelTitle = lvl.levelTitle;
        currentStreak = lvl.currentStreak;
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
          (typeof user.user_metadata?.full_name === "string" &&
            user.user_metadata.full_name) ||
          user.email?.split("@")[0] ||
          "Engineer",
        avatarUrl,
        levelNumber,
        levelTitle,
        currentStreak,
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
