"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";

interface LiquidHeartProps {
  liked: boolean;
  onToggle: () => void | Promise<void>;
  disabled?: boolean;
  label?: string;
  count?: number;
  className?: string;
}

/** Animated fluid-fill heart exclusively for saving/favoriting roadmaps, guides, and projects. */
export function LiquidHeart({
  liked,
  onToggle,
  disabled = false,
  label = "Save bookmark",
  count,
  className,
}: LiquidHeartProps) {
  const { reducedMotion } = useKamishTheme();
  const clipId = React.useId();
  const [popping, setPopping] = React.useState(false);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    if (!liked && !reducedMotion) {
      setPopping(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setPopping(false), 360);
    }
    await onToggle();
  }

  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={label}
      disabled={disabled}
      onClick={handleClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:opacity-50",
        liked
          ? "border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)]"
          : "border-border bg-surface text-muted-foreground hover:text-foreground",
        className
      )}
    >
      <svg
        viewBox="0 0 24 24"
        className={cn(
          "h-3.5 w-3.5 overflow-visible transition-transform",
          popping && !reducedMotion && "scale-125"
        )}
        style={{ transitionDuration: reducedMotion ? "0ms" : "240ms" }}
        aria-hidden="true"
      >
        <defs>
          <clipPath id={clipId}>
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </clipPath>
        </defs>
        <rect
          x="0"
          y={liked ? "0" : "24"}
          width="24"
          height="24"
          fill="currentColor"
          clipPath={`url(#${clipId})`}
          style={{
            transition: reducedMotion ? "none" : "y 280ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        />
        <path
          d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {count !== undefined ? <span className="tabular-nums">{count}</span> : null}
    </button>
  );
}
