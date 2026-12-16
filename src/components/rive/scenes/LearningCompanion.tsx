"use client";

import * as React from "react";
import { RiveScene } from "../RiveScene";
import { cn } from "@/lib/utils";

interface LearningCompanionProps {
  mood: "idle" | "focused" | "encouraging" | "celebrating";
  streakDays: number;
  levelNumber: number;
  className?: string;
}

const MOOD_INDEX = { idle: 0, focused: 1, encouraging: 2, celebrating: 3 } as const;

export function LearningCompanion({
  mood,
  streakDays,
  levelNumber,
  className,
}: LearningCompanionProps) {
  const ringGradId = React.useId();
  const moodIdx = MOOD_INDEX[mood];

  return (
    <RiveScene
      sceneId="learning-companion"
      label={`KAMISH companion in ${mood} state`}
      inputs={{
        companionMood: moodIdx,
        isActive: mood === "focused",
        isCelebrating: mood === "celebrating",
      }}
      className={cn("h-20 w-20 shrink-0", className)}
      fallback={({ isVisible, reducedMotion }) => (
        <svg viewBox="0 0 96 96" className="h-full w-full">
          <defs>
            <linearGradient id={ringGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.9" />
              <stop offset="100%" stopColor="var(--success)" stopOpacity="0.65" />
            </linearGradient>
          </defs>
          {/* Outer orbital ring */}
          <circle
            cx="48"
            cy="48"
            r="41"
            fill="var(--surface-elevated)"
            stroke={`url(#${ringGradId})`}
            strokeWidth="2.5"
            strokeDasharray={mood === "focused" ? "10 5" : "none"}
          />
          {/* Core visor */}
          <rect
            x="24"
            y="29"
            width="48"
            height="36"
            rx="12"
            fill="var(--background)"
            stroke="var(--border)"
            strokeWidth="2"
          />
          {/* Eyes responding to companion mood */}
          {mood === "celebrating" ? (
            <>
              <path
                d="M34 46 Q38 40 42 46"
                fill="none"
                stroke="var(--success)"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
              <path
                d="M54 46 Q58 40 62 46"
                fill="none"
                stroke="var(--success)"
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            </>
          ) : (
            <>
              <circle
                cx="38"
                cy="46"
                r={mood === "focused" ? "3.4" : "3"}
                fill="var(--primary)"
                className={cn(!reducedMotion && isVisible && "animate-pulse")}
              />
              <circle
                cx="58"
                cy="46"
                r={mood === "focused" ? "3.4" : "3"}
                fill="var(--primary)"
                className={cn(!reducedMotion && isVisible && "animate-pulse")}
              />
            </>
          )}
          {/* Visor status mouth bar */}
          <rect
            x="38"
            y="55"
            width="20"
            height="3"
            rx="1.5"
            fill={
              mood === "celebrating"
                ? "var(--success)"
                : mood === "encouraging"
                  ? "var(--warning)"
                  : "var(--primary)"
            }
          />
          {/* Level badge node */}
          <circle cx="77" cy="21" r="10" fill="var(--primary)" />
          <text
            x="77"
            y="24.5"
            textAnchor="middle"
            fontSize="9"
            fontWeight="700"
            fill="var(--primary-foreground)"
          >
            L{levelNumber}
          </text>
          {streakDays > 0 ? (
            <title>{`${streakDays}-day consistency streak`}</title>
          ) : null}
        </svg>
      )}
    />
  );
}
