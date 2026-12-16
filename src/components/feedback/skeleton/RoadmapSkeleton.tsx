import { Skeleton } from "./Skeleton";
import { CardSkeleton } from "./CardSkeleton";

export function RoadmapSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading roadmap" className="space-y-6">
      <div className="border-b border-border pb-5 space-y-2.5">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-80" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="kamish-clay border border-border/80 bg-surface p-6 space-y-6">
          <div className="flex items-center justify-between">
            <Skeleton className="h-8 w-56" />
            <div className="flex gap-2">
              <Skeleton className="h-8 w-8" />
              <Skeleton className="h-8 w-8" />
              <Skeleton className="h-8 w-16" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="rounded-[var(--radius-md)] border border-border/70 bg-surface-elevated/40 p-4 space-y-2.5"
              >
                <div className="flex justify-between">
                  <Skeleton className="h-4 w-16 rounded-full" />
                  <Skeleton className="h-4 w-8" />
                </div>
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-3 w-full" />
              </div>
            ))}
          </div>
        </div>
        <CardSkeleton lines={5} />
      </div>
    </div>
  );
}
