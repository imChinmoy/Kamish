import { Skeleton } from "./Skeleton";
import { AvatarSkeleton } from "./AvatarSkeleton";
import { ButtonSkeleton } from "./ButtonSkeleton";
import { CardSkeleton } from "./CardSkeleton";

export function DashboardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading workspace overview" className="space-y-8">
      {/* Hero Banner Skeleton */}
      <div className="kamish-clay border border-border/80 bg-surface p-6 sm:p-7 space-y-5">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <AvatarSkeleton size="lg" className="rounded-full" />
            <div className="space-y-2.5">
              <Skeleton className="h-5 w-44 rounded-full" />
              <Skeleton className="h-8 w-72 sm:w-96" />
              <Skeleton className="h-4 w-64 sm:w-80" />
            </div>
          </div>
          <div className="flex gap-2.5">
            <ButtonSkeleton size="md" className="w-40" />
            <ButtonSkeleton size="md" className="w-28" />
          </div>
        </div>
        <div className="border-t border-border/60 pt-4 space-y-2">
          <div className="flex justify-between">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-3.5 w-24" />
          </div>
          <Skeleton className="h-2.5 w-full rounded-full" />
        </div>
      </div>

      {/* Main Content + Rail Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <CardSkeleton lines={2} />
            <CardSkeleton lines={2} />
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 md:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <CardSkeleton key={idx} lines={2} showBadge={false} />
            ))}
          </div>
        </div>
        <div className="space-y-4">
          <CardSkeleton lines={3} />
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
        </div>
      </div>
    </div>
  );
}
