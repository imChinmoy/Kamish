import { requireAuthenticatedUser } from "@/lib/auth/session";
import { hasConfiguredDatabaseUrl } from "@/lib/db";
import { getPlanWorkspaceData, listUserPlans } from "@/server/services/plans";
import { getAllSubjectsWithTopics } from "@/server/repositories/curriculum";
import { DailyPlannerClient } from "@/components/planner/daily-planner-client";
import { DbSetupBanner } from "@/components/ui/db-setup-banner";
import { PageHeader } from "@/components/layout/page-header";
import { getTodayIsoLocal } from "@/lib/utils";

export default async function DailyPlannerPage() {
  const user = await requireAuthenticatedUser("/planner");

  if (!hasConfiguredDatabaseUrl()) {
    return (
      <div className="space-y-6">
        <PageHeader title="Daily Planner" />
        <DbSetupBanner />
      </div>
    );
  }

  const [plans, subjects] = await Promise.all([
    listUserPlans(user.id),
    getAllSubjectsWithTopics(),
  ]);

  const activePlan = plans.find((p) => p.status === "active") ?? plans[0] ?? null;
  const workspace = activePlan
    ? await getPlanWorkspaceData(user.id, activePlan.slug)
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Study Planner"
        description={
          activePlan
            ? `Interactive schedule for ${activePlan.displayName}`
            : "Organize daily sessions, personal tasks, and revision blocks."
        }
      />
      <DailyPlannerClient
        planId={activePlan?.id ?? null}
        planName={activePlan?.displayName ?? null}
        todayIso={workspace?.todayIso ?? getTodayIsoLocal()}
        days={workspace?.days ?? []}
        tasks={workspace?.tasks ?? []}
        subjects={subjects.map((s) => ({ id: s.id, name: s.name }))}
      />
    </div>
  );
}
