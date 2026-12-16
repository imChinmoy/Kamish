"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";

interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  strength?: number;
  variant?: "primary" | "surface" | "outline";
  size?: "sm" | "md" | "lg";
}

/** Subtle pointer-proximity attraction using rAF DOM transforms without React rerenders. */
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
  const [isCoarsePointer, setIsCoarsePointer] = React.useState(false);
  const btnRef = React.useRef<HTMLButtonElement>(null);
  const rafRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      setIsCoarsePointer(window.matchMedia("(pointer: coarse)").matches);
    }
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const active = !reducedMotion && !disabled && !isCoarsePointer;

  return (
    <button
      ref={btnRef}
      disabled={disabled}
      onMouseMove={(e) => {
        if (!active || !btnRef.current) return;
        const clientX = e.clientX;
        const clientY = e.clientY;
        if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
        rafRef.current = requestAnimationFrame(() => {
          const btn = btnRef.current;
          if (!btn) return;
          const rect = btn.getBoundingClientRect();
          const relX = clientX - (rect.left + rect.width / 2);
          const relY = clientY - (rect.top + rect.height / 2);
          const clamp = (v: number) => Math.max(-7, Math.min(7, v));
          btn.style.transition = "transform 80ms linear, opacity 150ms";
          btn.style.transform = `translate3d(${clamp(relX * strength)}px, ${clamp(relY * strength)}px, 0)`;
        });
      }}
      onMouseLeave={() => {
        if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
        if (btnRef.current) {
          btnRef.current.style.transition =
            "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 150ms";
          btnRef.current.style.transform = "translate3d(0px, 0px, 0)";
        }
      }}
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
      {...props}
    >
      {children}
    </button>
  );
}
