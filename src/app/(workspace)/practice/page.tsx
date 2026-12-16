import { requireAuthenticatedUser } from "@/lib/auth/session";
import { hasConfiguredDatabaseUrl } from "@/lib/db";
import { listPracticeRecords } from "@/server/services/productivity";
import { PracticeClient } from "@/components/practice/practice-client";
import { DbSetupBanner } from "@/components/ui/db-setup-banner";
import { PageHeader } from "@/components/layout/page-header";

export default async function PracticePage() {
  const user = await requireAuthenticatedUser("/practice");

  if (!hasConfiguredDatabaseUrl()) {
    return (
      <div className="space-y-6">
        <PageHeader title="Practice Tracker" />
        <DbSetupBanner />
      </div>
    );
  }

  const data = await listPracticeRecords(user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Practice Tracker"
        description="Log problems solved, attempts, accuracy, and duration linked to your study roadmap."
      />
      <PracticeClient
        initialRecords={data.records.map((r) => ({
          ...r,
          solvedAt: r.solvedAt.toISOString(),
        }))}
        subjects={data.subjects.map((s) => ({ id: s.id, name: s.name }))}
        topics={data.topics.map((t) => ({
          id: t.id,
          subjectId: t.subjectId,
          title: t.title,
        }))}
        availableTasks={data.availableTasks}
      />
    </div>
  );
}
