import { Skeleton } from "./Skeleton";

export function SearchSkeleton({ items = 4 }: { items?: number }) {
  return (
    <div aria-busy="true" aria-label="Searching catalog" className="space-y-1.5 p-1.5">
      {Array.from({ length: items }).map((_, i) => (
        <div key={i} className="flex items-center gap-2.5 px-2.5 py-2">
          <Skeleton className="h-4 w-4 shrink-0 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
