import { QuestionSkeleton, TableSkeleton } from "@/components/feedback/skeleton";

export default function DsaLoading() {
  return (
    <div aria-busy="true" className="space-y-6">
      <QuestionSkeleton />
      <TableSkeleton rows={5} />
    </div>
  );
}
