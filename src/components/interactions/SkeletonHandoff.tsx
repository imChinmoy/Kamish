"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";

interface SkeletonHandoffProps {
  loading: boolean;
  skeleton: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/** Smooth non-jarring handoff from matched-geometry skeleton placeholder to loaded UI. */
export function SkeletonHandoff({
  loading,
  skeleton,
  children,
  className,
}: SkeletonHandoffProps) {
  const { reducedMotion } = useKamishTheme();

  if (loading) {
    return (
      <div aria-busy="true" className={cn(className)}>
        {skeleton}
      </div>
    );
  }

  return (
    <div
      aria-busy="false"
      className={cn(!reducedMotion && "kamish-handoff-enter", className)}
    >
      {children}
    </div>
  );
}
