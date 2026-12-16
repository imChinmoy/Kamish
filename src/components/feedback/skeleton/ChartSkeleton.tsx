import { cn } from "@/lib/utils";
import { Skeleton } from "./Skeleton";

export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-busy="true"
      aria-label="Loading chart"
      className={cn("h-64 w-full flex flex-col justify-between p-2", className)}
    >
      <div className="flex items-end gap-3 h-52 pt-4">
        {[58, 82, 46, 90, 68, 76, 52].map((pct, i) => (
          <div key={i} className="flex-1 flex flex-col justify-end h-full gap-1.5">
            <Skeleton className="w-full rounded-t-md" style={{ height: `${pct}%` }} />
          </div>
        ))}
      </div>
      <div className="flex justify-between pt-2 border-t border-border/60">
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} className="h-3 w-8" />
        ))}
      </div>
    </div>
  );
}
