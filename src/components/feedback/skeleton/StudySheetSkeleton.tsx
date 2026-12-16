import { Skeleton } from "./Skeleton";
import { TextSkeleton } from "./TextSkeleton";

export function StudySheetSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading study sheet"
      className="kamish-clay border border-border/80 bg-surface p-6 space-y-6"
    >
      <div className="space-y-2">
        <Skeleton className="h-4 w-24 rounded-full" />
        <Skeleton className="h-7 w-2/3" />
        <TextSkeleton lines={2} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-[var(--radius-md)] border border-border/70 p-4 space-y-2.5">
          <Skeleton className="h-4 w-1/2" />
          <TextSkeleton lines={3} />
        </div>
        <div className="rounded-[var(--radius-md)] border border-border/70 p-4 space-y-2.5">
          <Skeleton className="h-4 w-1/2" />
          <TextSkeleton lines={3} />
        </div>
      </div>
      <Skeleton className="h-32 w-full rounded-[var(--radius-md)]" />
    </div>
  );
}
