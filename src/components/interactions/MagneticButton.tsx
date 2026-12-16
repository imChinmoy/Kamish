"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  strength?: number;
  variant?: "primary" | "surface" | "outline";
  size?: "sm" | "md" | "lg";
}

/** Subtle pointer-proximity attraction for high-priority CTAs without layout shift. */
export function MagneticButton({
  children,
  strength = 0.22,
  variant = "primary",
  size = "md",
  className,
  disabled,
  ...props
}: MagneticButtonProps) {
  const { reducedMotion } = useKamishTheme();
  const [offset, setOffset] = React.useState({ x: 0, y: 0 });
  const btnRef = React.useRef<HTMLButtonElement>(null);

  const isCoarsePointer =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(pointer: coarse)").matches;

  const active = !reducedMotion && !disabled && !isCoarsePointer;

  return (
    <button
      ref={btnRef}
      disabled={disabled}
      onMouseMove={(e) => {
        if (!active || !btnRef.current) return;
        const rect = btnRef.current.getBoundingClientRect();
        const relX = e.clientX - (rect.left + rect.width / 2);
        const relY = e.clientY - (rect.top + rect.height / 2);
        const clamp = (v: number) => Math.max(-7, Math.min(7, v));
        setOffset({ x: clamp(relX * strength), y: clamp(relY * strength) });
      }}
      onMouseLeave={() => setOffset({ x: 0, y: 0 })}
      className={cn(
        "relative inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:pointer-events-none disabled:opacity-50",
        variant === "primary" &&
          "bg-primary text-primary-foreground shadow-sm hover:opacity-95",
        variant === "surface" &&
          "border border-border bg-surface text-foreground hover:bg-surface-elevated",
        variant === "outline" &&
          "border border-primary/40 bg-transparent text-primary hover:bg-primary/10",
        size === "sm" && "h-8 px-3 text-xs",
        size === "md" && "h-9 px-4 text-sm",
        size === "lg" && "h-11 px-5 text-sm",
        className
      )}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition:
          offset.x === 0 && offset.y === 0
            ? "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 150ms"
            : "transform 80ms linear, opacity 150ms",
      }}
      {...props}
    >
      {children}
    </button>
  );
}
