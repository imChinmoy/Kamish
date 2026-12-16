import { Skeleton } from "./Skeleton";
import { TextSkeleton } from "./TextSkeleton";

export function QuestionSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading practice question"
      className="kamish-clay border border-border/80 bg-surface p-5 space-y-5"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-24 rounded-full" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="h-6 w-3/4" />
      <TextSkeleton lines={3} />
      <div className="space-y-2.5 pt-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-11 w-full rounded-[var(--radius-md)]" />
        ))}
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Skeleton className="h-9 w-28" />
        <Skeleton className="h-9 w-36" />
      </div>
    </div>
  );
}
