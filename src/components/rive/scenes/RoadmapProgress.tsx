"use client";

import * as React from "react";
import { RiveScene } from "../RiveScene";
import { cn } from "@/lib/utils";

interface RoadmapProgressProps {
  progress: number;
  isCompleted?: boolean;
  isLoading?: boolean;
  className?: string;
}

export function RoadmapProgress({
  progress,
  isCompleted = false,
  isLoading = false,
  className,
}: RoadmapProgressProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const r = 34;
  const c = 2 * Math.PI * r;
  const dashOffset = c - (clamped / 100) * c;

  return (
    <RiveScene
      sceneId="roadmap-progress"
      label={`Roadmap progress ${clamped}%`}
      inputs={{ progress: clamped, isCompleted, isLoading }}
      className={cn("h-20 w-20 shrink-0", className)}
      fallback={({ reducedMotion }) => (
        <svg viewBox="0 0 88 88" className="h-full w-full">
          <circle
            cx="44"
            cy="44"
            r={r}
            fill="var(--surface)"
            stroke="var(--border)"
            strokeWidth="6"
          />
          <circle
            cx="44"
            cy="44"
            r={r}
            fill="none"
            stroke={isCompleted ? "var(--success)" : "var(--primary)"}
            strokeWidth="6"
            strokeDasharray={c}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            transform="rotate(-90 44 44)"
            style={{
              transition: reducedMotion ? "none" : "stroke-dashoffset 400ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
          <text
            x="44"
            y="48"
            textAnchor="middle"
            fontSize="14"
            fontWeight="700"
            fill="var(--foreground)"
            className="tabular-nums"
          >
            {clamped}%
          </text>
        </svg>
      )}
    />
  );
}
