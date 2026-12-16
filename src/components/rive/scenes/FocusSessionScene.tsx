"use client";

import * as React from "react";
import { RiveScene } from "../RiveScene";
import { cn } from "@/lib/utils";

interface FocusSessionSceneProps {
  isActive: boolean;
  progress?: number;
  celebrate?: boolean;
  className?: string;
}

export function FocusSessionScene({
  isActive,
  progress = 0,
  celebrate = false,
  className,
}: FocusSessionSceneProps) {
  return (
    <RiveScene
      sceneId="focus-session"
      label={isActive ? "Focus session running" : "Focus session paused"}
      inputs={{ isActive, progress, isCelebrating: celebrate }}
      className={cn("h-9 w-9 shrink-0", className)}
      fallback={({ isVisible, reducedMotion }) => (
        <svg viewBox="0 0 40 40" className="h-full w-full">
          <circle
            cx="20"
            cy="20"
            r="16"
            fill="var(--surface)"
            stroke="var(--border)"
            strokeWidth="2.5"
          />
          <circle
            cx="20"
            cy="20"
            r="16"
            fill="none"
            stroke={isActive ? "var(--primary)" : "var(--muted-foreground)"}
            strokeWidth="2.5"
            strokeDasharray={isActive ? "24 14" : "100 0"}
            strokeLinecap="round"
            className={cn(isActive && isVisible && !reducedMotion && "origin-center animate-spin")}
            style={{ animationDuration: "6s" }}
          />
          <circle
            cx="20"
            cy="20"
            r="4.5"
            fill={isActive ? "var(--success)" : "var(--muted-foreground)"}
          />
        </svg>
      )}
    />
  );
}
