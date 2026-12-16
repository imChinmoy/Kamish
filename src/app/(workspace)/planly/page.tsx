import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { getAuthenticatedUser, ensureProfileRecord } from "@/lib/auth/session";
import { hasConfiguredDatabaseUrl } from "@/lib/db";
import { listUserPlans } from "@/server/services/plans";
import { getActiveDraftForUser } from "@/server/services/onboarding";
import { PlanlyShowcase } from "@/components/planly/planly-showcase";
import { PlanlyHomeClient } from "@/components/planly/planly-home-client";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";

export const dynamic = "force-dynamic";

export default async function PlanlyPage() {
  const user = await getAuthenticatedUser();

  if (!user || !hasConfiguredDatabaseUrl()) {
    return <PlanlyShowcase isAuthenticated={Boolean(user)} />;
  }

  await ensureProfileRecord(user);
  const [plans, activeDraft] = await Promise.all([
    listUserPlans(user.id),
    getActiveDraftForUser(user.id),
  ]);

  if (plans.length === 0 && !activeDraft) {
    return <PlanlyShowcase isAuthenticated={true} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Planly Roadmaps"
        description="Manage your active preparation sprints, pause for breaks, or build a new study roadmap."
        actions={
          <Button asChild>
            <Link href="/planly/draft">
              <Plus className="h-4 w-4" />
              {activeDraft ? "Resume draft" : "Create new plan"}
            </Link>
          </Button>
        }
      />

      {activeDraft ? (
        <div className="flex flex-col gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-foreground">
              You have an unfinished onboarding draft
              {activeDraft.draft.planName ? `: ${activeDraft.draft.planName}` : ""}
            </p>
            <p className="text-xs text-muted-foreground">
              Resume where you left off or discard it to start fresh.
            </p>
          </div>
          <Button asChild size="sm">
            <Link href="/planly/draft">
              Resume my plan
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      ) : null}

      <PlanlyHomeClient initialPlans={plans} />
    </div>
  );
}
