import { Skeleton } from "./Skeleton";
import { AvatarSkeleton } from "./AvatarSkeleton";
import { TextSkeleton } from "./TextSkeleton";

export function AssistantSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading AI assistant workspace"
      className="grid gap-5 lg:grid-cols-[260px_1fr]"
    >
      <div className="kamish-clay border border-border/80 bg-surface p-4 space-y-3">
        <Skeleton className="h-9 w-full" />
        <div className="space-y-2 pt-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      </div>
      <div className="kamish-clay border border-border/80 bg-surface p-5 flex flex-col justify-between min-h-[480px]">
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <AvatarSkeleton size="sm" />
            <div className="flex-1 rounded-[var(--radius-md)] border border-border/70 p-4">
              <TextSkeleton lines={3} />
            </div>
          </div>
          <div className="flex items-start gap-3 justify-end">
            <div className="w-2/3 rounded-[var(--radius-md)] border border-primary/20 p-4">
              <TextSkeleton lines={2} />
            </div>
          </div>
        </div>
        <Skeleton className="h-11 w-full rounded-[var(--radius-md)]" />
      </div>
    </div>
  );
}
