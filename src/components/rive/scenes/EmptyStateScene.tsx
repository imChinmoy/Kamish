"use client";

import * as React from "react";
import { RiveScene } from "../RiveScene";
import { cn } from "@/lib/utils";

interface EmptyStateSceneProps {
  variant: "sheets" | "questions" | "projects" | "activity";
  className?: string;
}

const VARIANT_IDX = { sheets: 0, questions: 1, projects: 2, activity: 3 } as const;

export function EmptyStateScene({ variant, className }: EmptyStateSceneProps) {
  return (
    <RiveScene
      sceneId="empty-state"
      label={`Empty ${variant} illustration`}
      inputs={{ variant: VARIANT_IDX[variant] }}
      className={cn("mx-auto h-24 w-32", className)}
      fallback={() => (
        <svg viewBox="0 0 140 96" className="h-full w-full">
          <rect
            x="18"
            y="14"
            width="104"
            height="68"
            rx="10"
            fill="var(--surface)"
            stroke="var(--border)"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          <rect x="34" y="30" width="44" height="8" rx="3" fill="var(--primary)" fillOpacity="0.35" />
          <rect x="34" y="45" width="72" height="6" rx="3" fill="var(--muted-foreground)" fillOpacity="0.25" />
          <rect x="34" y="57" width="52" height="6" rx="3" fill="var(--muted-foreground)" fillOpacity="0.2" />
          <circle cx="104" cy="34" r="9" fill="var(--secondary)" stroke="var(--primary)" strokeWidth="1.5" />
        </svg>
      )}
    />
  );
}
