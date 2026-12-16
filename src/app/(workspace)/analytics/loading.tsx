import { CardSkeleton, ChartSkeleton } from "@/components/feedback/skeleton";

export default function AnalyticsLoading() {
  return (
    <div aria-busy="true" className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <CardSkeleton key={i} lines={1} showBadge={false} />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="kamish-clay border border-border/80 bg-surface p-5 lg:col-span-7">
          <ChartSkeleton />
        </div>
        <div className="kamish-clay border border-border/80 bg-surface p-5 lg:col-span-5">
          <ChartSkeleton />
        </div>
      </div>
    </div>
  );
}
