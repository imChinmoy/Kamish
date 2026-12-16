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
      <div className={cn("animate-pulse", reducedMotion && "animate-none", className)}>
        {skeleton}
      </div>
    );
  }

  return (
    <div
      className={cn(className)}
      style={{
        animation: reducedMotion ? "none" : "kamishFadeIn 220ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      <style>{`@keyframes kamishFadeIn { from { opacity: 0.35; transform: translateY(2px); } to { opacity: 1; transform: translateY(0); } }`}</style>
      {children}
    </div>
  );
}
