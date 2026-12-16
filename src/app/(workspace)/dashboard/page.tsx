import { requireAuthenticatedUser } from "@/lib/auth/session";
import { hasConfiguredDatabaseUrl } from "@/lib/db";
import { getDashboardOverview } from "@/server/services/productivity";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { DbSetupBanner } from "@/components/ui/db-setup-banner";
import { PageHeader } from "@/components/layout/page-header";

export default async function DashboardPage() {
  const user = await requireAuthenticatedUser("/dashboard");

  if (!hasConfiguredDatabaseUrl()) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Dashboard"
          description="Connect your Supabase PostgreSQL password to load live roadmap metrics."
        />
        <DbSetupBanner />
      </div>
    );
  }

  const data = await getDashboardOverview(user.id);
  const greetingName =
    data.profile?.fullName ||
    (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name) ||
    user.email?.split("@")[0] ||
    "Learner";

  return (
    <DashboardClient
      greetingName={greetingName}
      todayIso={data.todayIso}
      activePlan={data.activePlan}
      currentSprint={data.currentSprint}
      todayTasks={data.todayTasks}
      todayCompletionPercent={data.todayCompletionPercent}
      overallProgressPercent={data.overallProgressPercent}
      overallCompletedTasks={data.overallCompletedTasks}
      overallTotalTasks={data.overallTotalTasks}
      overdueCount={data.overdueTasks.length}
      streakDays={data.streakDays}
      totalStudyMinutes={data.totalStudyMinutes}
      upcomingMilestones={data.upcomingMilestones}
      recentPractice={data.recentPractice}
    />
  );
}
