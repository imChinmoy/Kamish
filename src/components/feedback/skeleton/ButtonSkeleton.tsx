import { cn } from "@/lib/utils";
import { Skeleton } from "./Skeleton";

export function ButtonSkeleton({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <Skeleton
      className={cn(
        "rounded-[var(--radius-md)]",
        size === "sm" && "h-8 w-24",
        size === "md" && "h-9 w-32",
        size === "lg" && "h-10 w-36",
        className
      )}
    />
  );
}
