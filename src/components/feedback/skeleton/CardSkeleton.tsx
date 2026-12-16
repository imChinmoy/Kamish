import { cn } from "@/lib/utils";
import { Skeleton } from "./Skeleton";
import { TextSkeleton } from "./TextSkeleton";

export function CardSkeleton({
  lines = 2,
  showBadge = true,
  className,
}: {
  lines?: number;
  showBadge?: boolean;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "kamish-clay border border-border/80 bg-surface p-5 space-y-3",
        className
      )}
    >
      {showBadge ? (
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-4 w-10" />
        </div>
      ) : null}
      <Skeleton className="h-5 w-3/4" />
      <TextSkeleton lines={lines} />
      <div className="pt-2 border-t border-border/50 flex items-center justify-between">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-3.5 w-5" />
      </div>
    </div>
  );
}
