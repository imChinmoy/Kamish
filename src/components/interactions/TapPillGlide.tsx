"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";

export interface PillOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface TapPillGlideProps<T extends string> {
  options: Array<PillOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
  size?: "sm" | "md";
}

/** Gliding active-indicator pill bar for filters, roadmap tabs, theme modes, and time ranges. */
export function TapPillGlide<T extends string>({
  options,
  value,
  onChange,
  ariaLabel = "Filter options",
  className,
  size = "sm",
}: TapPillGlideProps<T>) {
  const { reducedMotion } = useKamishTheme();
  const containerRef = React.useRef<HTMLDivElement>(null);
  const itemRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = React.useState({ left: 0, width: 0, ready: false });

  const measure = React.useCallback(() => {
    const activeEl = itemRefs.current[value];
    const containerEl = containerRef.current;
    if (!activeEl || !containerEl) return;
    setIndicator({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
      ready: true,
    });
  }, [value]);

  const optionsSig = options.map((o) => `${o.value}:${o.count ?? ""}`).join("|");

  React.useLayoutEffect(() => {
    measure();
  }, [measure, optionsSig]);

  React.useEffect(() => {
    const onResize = () => measure();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [measure]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-flex max-w-full flex-wrap items-center gap-0.5 overflow-x-auto rounded-lg border border-border bg-muted/80 p-1",
        className
      )}
    >
      {indicator.ready ? (
        <span
          aria-hidden
          className="pointer-events-none absolute top-1 bottom-1 rounded-md bg-surface shadow-sm ring-1 ring-border/60"
          style={{
            left: indicator.left,
            width: indicator.width,
            transition: reducedMotion
              ? "none"
              : "left 240ms cubic-bezier(0.22, 1, 0.36, 1), width 240ms cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        />
      ) : null}

      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              itemRefs.current[opt.value] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm",
              active
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span>{opt.label}</span>
            {opt.count !== undefined ? (
              <span
                className={cn(
                  "rounded px-1.5 py-0.5 text-[10px] tabular-nums",
                  active ? "bg-primary/15 text-primary" : "bg-background/70 text-muted-foreground"
                )}
              >
                {opt.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
