import { notFound } from "next/navigation";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { hasConfiguredDatabaseUrl } from "@/lib/db";
import { getPlanWorkspaceData } from "@/server/services/plans";
import { PlanWorkspaceClient } from "@/components/planly/plan-workspace-client";
import { DbSetupBanner } from "@/components/ui/db-setup-banner";
import { PageHeader } from "@/components/layout/page-header";

export default async function PlanDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ catchup?: string }>;
}) {
  const { slug } = await params;
  const { catchup } = await searchParams;
  const user = await requireAuthenticatedUser(`/planly/${slug}`);

  if (!hasConfiguredDatabaseUrl()) {
    return (
      <div className="space-y-6">
        <PageHeader title="Study Plan" />
        <DbSetupBanner />
      </div>
    );
  }

  const workspace = await getPlanWorkspaceData(user.id, slug);
  if (!workspace) {
    notFound();
  }

  return (
    <PlanWorkspaceClient
      plan={workspace.plan}
      todayIso={workspace.todayIso}
      sprints={workspace.sprints}
      days={workspace.days}
      tasks={workspace.tasks}
      notes={workspace.notes}
      catchUp={workspace.catchUp}
      initialOpenCatchUp={catchup === "1"}
    />
  );
}
