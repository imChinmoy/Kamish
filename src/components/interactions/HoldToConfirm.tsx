"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";

interface HoldToConfirmProps {
  label: string;
  holdingLabel?: string;
  durationMs?: number;
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
  variant?: "danger" | "warning";
  className?: string;
}

/** Press-and-hold guard for irreversible/destructive actions (reset, delete, clear history). */
export function HoldToConfirm({
  label,
  holdingLabel = "Hold to confirm…",
  durationMs = 1400,
  onConfirm,
  disabled = false,
  variant = "danger",
  className,
}: HoldToConfirmProps) {
  const { reducedMotion } = useKamishTheme();
  const [holding, setHolding] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [confirmed, setConfirmed] = React.useState(false);
  const rafRef = React.useRef<number | null>(null);
  const startRef = React.useRef<number>(0);

  const cancelHold = React.useCallback(() => {
    setHolding(false);
    setProgress(0);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const triggerConfirm = React.useCallback(async () => {
    cancelHold();
    setConfirmed(true);
    try {
      await onConfirm();
    } finally {
      setTimeout(() => setConfirmed(false), 1200);
    }
  }, [cancelHold, onConfirm]);

  const startHold = React.useCallback(() => {
    if (disabled || confirmed) return;
    setHolding(true);
    startRef.current = performance.now();

    const step = (now: number) => {
      const elapsed = now - startRef.current;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        void triggerConfirm();
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, [confirmed, disabled, durationMs, triggerConfirm]);

  React.useEffect(() => () => cancelHold(), [cancelHold]);

  const circumference = 2 * Math.PI * 8;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={startHold}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !holding) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          cancelHold();
        }
      }}
      aria-label={`${label} (press and hold for ${(durationMs / 1000).toFixed(1)} seconds)`}
      className={cn(
        "relative inline-flex select-none items-center gap-2 overflow-hidden rounded-md border px-3.5 py-2 text-xs font-medium transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-50",
        variant === "danger"
          ? "border-[var(--danger)]/40 bg-[var(--danger)]/10 text-[var(--danger)] hover:bg-[var(--danger)]/15"
          : "border-[var(--warning)]/40 bg-[var(--warning)]/10 text-[var(--warning)] hover:bg-[var(--warning)]/15",
        holding && !reducedMotion && "scale-[0.98]",
        className
      )}
    >
      {/* Background progress sweep */}
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 left-0 transition-none",
          variant === "danger" ? "bg-[var(--danger)]/20" : "bg-[var(--warning)]/20"
        )}
        style={{ width: `${progress}%` }}
      />
      <svg className="relative z-10 h-4 w-4 shrink-0 -rotate-90" viewBox="0 0 20 20">
        <circle
          cx="10"
          cy="10"
          r="8"
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="2"
        />
        <circle
          cx="10"
          cy="10"
          r="8"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
        />
      </svg>
      <span className="relative z-10">
        {confirmed ? "Confirmed" : holding ? holdingLabel : label}
      </span>
    </button>
  );
}
