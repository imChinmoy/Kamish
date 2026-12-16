"use client";

import * as React from "react";
import { RiveScene } from "../RiveScene";
import { cn } from "@/lib/utils";

interface AchievementSceneProps {
  unlocked: boolean;
  tier: "standard" | "rare" | "epic";
  celebrate?: boolean;
  className?: string;
}

export function AchievementScene({
  unlocked,
  tier,
  celebrate = false,
  className,
}: AchievementSceneProps) {
  const diff = tier === "epic" ? 2 : tier === "rare" ? 1 : 0;
  const strokeColor = unlocked
    ? tier === "epic"
      ? "var(--warning)"
      : tier === "rare"
        ? "var(--primary)"
        : "var(--success)"
    : "var(--border)";

  return (
    <RiveScene
      sceneId="achievements"
      label={unlocked ? `${tier} achievement unlocked` : "Locked achievement"}
      inputs={{ isCompleted: unlocked, isCelebrating: celebrate, difficulty: diff }}
      className={cn("h-12 w-12 shrink-0", className)}
      fallback={({ reducedMotion }) => (
        <svg viewBox="0 0 56 56" className="h-full w-full">
          <polygon
            points="28,4 50,16 50,40 28,52 6,40 6,16"
            fill={unlocked ? "var(--surface-elevated)" : "var(--muted)"}
            stroke={strokeColor}
            strokeWidth="2.5"
          />
          {unlocked ? (
            <path
              d="M20 28.5 L25.5 34 L37 22"
              fill="none"
              stroke={strokeColor}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                transition: reducedMotion ? "none" : "stroke 200ms ease",
              }}
            />
          ) : (
            <circle cx="28" cy="28" r="5" fill="var(--muted-foreground)" fillOpacity="0.4" />
          )}
        </svg>
      )}
    />
  );
}
