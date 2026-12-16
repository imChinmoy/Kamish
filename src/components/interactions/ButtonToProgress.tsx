"use client";

import * as React from "react";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";

export type ActionButtonStatus = "idle" | "running" | "success" | "error";

interface ButtonToProgressProps {
  idleLabel: string;
  runningLabel?: string;
  successLabel?: string;
  errorLabel?: string;
  icon?: React.ReactNode;
  /** Optional real determinate progress (0..100). If omitted, displays honest indeterminate spinner. */
  progressPercent?: number;
  status?: ActionButtonStatus;
  onAction: () => void | Promise<void>;
  disabled?: boolean;
  className?: string;
  variant?: "primary" | "outline";
}

/** Morphs cleanly from CTA -> honest progress/spinner -> verified completion or retryable error. */
export function ButtonToProgress({
  idleLabel,
  runningLabel = "Working…",
  successLabel = "Done",
  errorLabel = "Retry",
  icon,
  progressPercent,
  status: controlledStatus,
  onAction,
  disabled = false,
  className,
  variant = "primary",
}: ButtonToProgressProps) {
  const { reducedMotion } = useKamishTheme();
  const [internalStatus, setInternalStatus] = React.useState<ActionButtonStatus>("idle");
  const effectiveStatus = controlledStatus ?? internalStatus;

  async function handleClick() {
    if (disabled || effectiveStatus === "running") return;
    if (controlledStatus === undefined) setInternalStatus("running");
    try {
      await onAction();
      if (controlledStatus === undefined) {
        setInternalStatus("success");
        setTimeout(() => setInternalStatus("idle"), 1500);
      }
    } catch {
      if (controlledStatus === undefined) {
        setInternalStatus("error");
        setTimeout(() => setInternalStatus("idle"), 2400);
      }
    }
  }

  const hasDeterminate =
    effectiveStatus === "running" &&
    typeof progressPercent === "number" &&
    Number.isFinite(progressPercent);

  return (
    <button
      type="button"
      disabled={disabled || effectiveStatus === "running"}
      onClick={handleClick}
      className={cn(
        "relative inline-flex h-9 items-center justify-center gap-2 overflow-hidden rounded-md px-4 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-70",
        effectiveStatus === "success"
          ? "bg-[var(--success)] text-white"
          : effectiveStatus === "error"
            ? "border border-[var(--danger)]/50 bg-[var(--danger)]/15 text-[var(--danger)]"
            : variant === "primary"
              ? "bg-primary text-primary-foreground hover:opacity-95"
              : "border border-border bg-surface text-foreground hover:bg-surface-elevated",
        className
      )}
      style={{
        transitionDuration: reducedMotion ? "0ms" : "200ms",
      }}
    >
      {hasDeterminate ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 bg-white/15 transition-all"
          style={{ width: `${Math.max(4, Math.min(100, progressPercent))}%` }}
        />
      ) : null}

      <span className="relative z-10 inline-flex items-center gap-1.5">
        {effectiveStatus === "running" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : effectiveStatus === "success" ? (
          <Check className="h-3.5 w-3.5" />
        ) : effectiveStatus === "error" ? (
          <AlertCircle className="h-3.5 w-3.5" />
        ) : (
          icon
        )}
        <span>
          {effectiveStatus === "running"
            ? hasDeterminate
              ? `${runningLabel} ${Math.round(progressPercent!)}%`
              : runningLabel
            : effectiveStatus === "success"
              ? successLabel
              : effectiveStatus === "error"
                ? errorLabel
                : idleLabel}
        </span>
      </span>
    </button>
  );
}
