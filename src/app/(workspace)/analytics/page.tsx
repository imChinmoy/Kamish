import { requireAuthenticatedUser } from "@/lib/auth/session";
import { hasConfiguredDatabaseUrl } from "@/lib/db";
import { getAnalyticsSummary } from "@/server/services/productivity";
import { AnalyticsClient } from "@/components/analytics/analytics-client";
import { DbSetupBanner } from "@/components/ui/db-setup-banner";
import { PageHeader } from "@/components/layout/page-header";

export default async function AnalyticsPage() {
  const user = await requireAuthenticatedUser("/analytics");

  if (!hasConfiguredDatabaseUrl()) {
    return (
      <div className="space-y-6">
        <PageHeader title="Progress Analytics" />
        <DbSetupBanner />
      </div>
    );
  }

  const data = await getAnalyticsSummary(user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Progress Analytics"
        description="Real-time metrics calculated from your persisted tasks, timer sessions, and practice logs."
      />
      <AnalyticsClient
        overallCompletionPercent={data.overallCompletionPercent}
        completedTasks={data.completedTasks}
        totalTasks={data.totalTasks}
        skippedTasks={data.skippedTasks}
        missedDaysCount={data.missedDaysCount}
        backlogTasksCount={data.backlogTasksCount}
        totalTimerHours={data.totalTimerHours}
        subjectBreakdown={data.subjectBreakdown}
        weeklyPerformance={data.weeklyPerformance}
        practiceStats={data.practiceStats}
        recentSessions={data.recentSessions.map((s) => ({
          id: s.id,
          timerState: s.timerState,
          activeSeconds: s.activeSeconds,
          startedAt: s.startedAt.toISOString(),
        }))}
      />
    </div>
  );
}
