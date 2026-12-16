import { CardSkeleton, Skeleton } from "@/components/feedback/skeleton";

export default function RoadmapsLoading() {
  return (
    <div aria-busy="true" className="space-y-6">
      <div className="border-b border-border pb-5 space-y-2">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <CardSkeleton key={i} lines={2} />
        ))}
      </div>
    </div>
  );
}
