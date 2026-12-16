"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";

interface ToggleSquashProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  id?: string;
  className?: string;
}

/** Tactile toggle switch with subtle squash/stretch thumb feedback on press & transition. */
export function ToggleSquash({
  checked,
  onCheckedChange,
  disabled = false,
  label,
  id,
  className,
}: ToggleSquashProps) {
  const { reducedMotion } = useKamishTheme();
  const [pressing, setPressing] = React.useState(false);

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onPointerDown={() => !disabled && setPressing(true)}
      onPointerUp={() => setPressing(false)}
      onPointerLeave={() => setPressing(false)}
      onClick={() => {
        if (!disabled) onCheckedChange(!checked);
      }}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-primary" : "bg-muted-foreground/30",
        !reducedMotion && pressing && "scale-x-[1.06] scale-y-[0.94]",
        className
      )}
      style={{
        transitionDuration: reducedMotion ? "0ms" : "180ms",
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      <span
        className={cn(
          "pointer-events-none block h-5 rounded-full bg-surface shadow-sm ring-0 transition-all",
          pressing && !reducedMotion ? "w-6" : "w-5",
          checked
            ? pressing && !reducedMotion
              ? "translate-x-[1.15rem]"
              : "translate-x-5"
            : "translate-x-0.5"
        )}
        style={{
          transitionDuration: reducedMotion ? "0ms" : "200ms",
          transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      />
    </button>
  );
}
