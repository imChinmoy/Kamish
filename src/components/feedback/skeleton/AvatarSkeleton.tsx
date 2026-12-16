import { cn } from "@/lib/utils";
import { Skeleton } from "./Skeleton";

export function AvatarSkeleton({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <Skeleton
      className={cn(
        "shrink-0 rounded-full",
        size === "sm" && "h-7 w-7",
        size === "md" && "h-10 w-10",
        size === "lg" && "h-20 w-20 rounded-[var(--radius-md)]",
        className
      )}
    />
  );
}
