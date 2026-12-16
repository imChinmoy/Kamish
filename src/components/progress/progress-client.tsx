"use client";

import * as React from "react";
import Link from "next/link";
import { Award, BarChart3, Flame, History, Map, Target, Zap } from "lucide-react";
import { AchievementScene } from "@/components/rive/scenes/AchievementScene";
import { LearningCompanion } from "@/components/rive/scenes/LearningCompanion";
import { VelocityTilt } from "@/components/interactions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LEVEL_THRESHOLDS } from "@/engine/gamification";
import { cn } from "@/lib/utils";

export interface ProgressPageProps {
  gamification: {
    level: {
      levelNumber: number;
      levelTitle: string;
      totalXp: number;
      progressPercent: number;
      xpToNextLevel: number;
      currentStreak: number;
      longestStreak: number;
    };
    achievements: Array<{
      id: number;
      slug: string;
      title: string;
      description: string;
      category: string;
      tier: "standard" | "rare" | "epic";
      xpReward: number;
      unlocked: boolean;
      unlockedAt: string | Date | null;
    }>;
    recentXp: Array<{
      id: number;
      sourceType: string;
      xpAmount: number;
      description: string;
      createdAt: string | Date;
    }>;
  };
  roadmapsProgress: Array<{
    slug: string;
    title: string;
    completedTopics: number;
    totalTopics: number;
    completionPercent: number;
  }>;
  placementReadinessScore: number;
  completedProblemsCount: number;
}

export function ProgressClient(props: ProgressPageProps) {
  const unlockedCount = props.gamification.achievements.filter((a) => a.unlocked).length;

  return (
    <div className="space-y-8">
      {/* Level & Readiness Header */}
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <LearningCompanion
            mood={unlockedCount > 0 ? "celebrating" : "focused"}
            streakDays={props.gamification.level.currentStreak}
            levelNumber={props.gamification.level.levelNumber}
          />
          <div>
            <p className="type-label text-primary">Developer Progression & Mastery</p>
            <h1 className="type-display">
              Level {props.gamification.level.levelNumber} · {props.gamification.level.levelTitle}
            </h1>
            <p className="type-secondary text-xs tabular-nums">
              {props.gamification.level.totalXp} Total XP · Best streak:{" "}
              {props.gamification.level.longestStreak} days
            </p>
          </div>
        </div>

        <Button asChild variant="outline" size="sm">
          <Link href="/analytics">
            <BarChart3 className="h-3.5 w-3.5" />
            Sprint Time & Analytics
          </Link>
        </Button>
      </div>

      {/* Metrics Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "Total XP",
            value: String(props.gamification.level.totalXp),
            sub: `${props.gamification.level.xpToNextLevel} XP to next level`,
            icon: Zap,
          },
          {
            label: "Study Streak",
            value: `${props.gamification.level.currentStreak} days`,
            sub: `Longest: ${props.gamification.level.longestStreak} days`,
            icon: Flame,
          },
          {
            label: "Achievements",
            value: `${unlockedCount} / ${props.gamification.achievements.length}`,
            sub: "Verified milestones",
            icon: Award,
          },
          {
            label: "Placement Readiness",
            value: `${props.placementReadinessScore}%`,
            sub: `${props.completedProblemsCount} problems practiced`,
            icon: Target,
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{stat.label}</span>
                <Icon className="h-4 w-4 text-primary" />
              </div>
              <div className="type-metric mt-2 text-2xl text-foreground">{stat.value}</div>
              <div className="type-meta mt-0.5">{stat.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Level Ladder */}
      <section className="rounded-lg border border-border bg-surface p-5">
        <h2 className="type-section mb-4">Engineering Rank Ladder</h2>
        <div className="grid gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
          {LEVEL_THRESHOLDS.map((lvl) => {
            const reached = props.gamification.level.totalXp >= lvl.minXp;
            return (
              <div
                key={lvl.levelNumber}
                className={cn(
                  "rounded-md border p-3 text-center",
                  reached
                    ? "border-primary/40 bg-primary/10 text-foreground"
                    : "border-border bg-surface-elevated/30 text-muted-foreground"
                )}
              >
                <div className="font-mono text-[11px] font-semibold">L{lvl.levelNumber}</div>
                <div className="mt-0.5 text-xs font-semibold">{lvl.title}</div>
                <div className="mt-1 text-[10px] tabular-nums">{lvl.minXp} XP</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Achievements Grid */}
      <section className="space-y-3">
        <h2 className="type-section">Verified Achievements</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {props.gamification.achievements.map((ach) => (
            <VelocityTilt key={ach.id} maxAngle={3}>
              <div
                className={cn(
                  "flex items-start gap-3.5 rounded-lg border p-4",
                  ach.unlocked
                    ? "border-primary/40 bg-surface"
                    : "border-border bg-surface/50 opacity-75"
                )}
              >
                <AchievementScene
                  unlocked={ach.unlocked}
                  tier={ach.tier}
                  celebrate={ach.unlocked}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-foreground">
                      {ach.title}
                    </span>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {ach.tier}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{ach.description}</p>
                  <div className="mt-2 font-mono text-[11px] text-primary">
                    +{ach.xpReward} XP · {ach.unlocked ? "Unlocked" : "Locked"}
                  </div>
                </div>
              </div>
            </VelocityTilt>
          ))}
        </div>
      </section>

      {/* Roadmap Mastery + XP Ledger */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-surface p-5">
          <div className="mb-4 flex items-center gap-2">
            <Map className="h-4 w-4 text-primary" />
            <h2 className="type-section">Skill Track Completion</h2>
          </div>
          <div className="space-y-3">
            {props.roadmapsProgress.map((rm) => (
              <Link key={rm.slug} href={`/roadmaps/${rm.slug}`} className="block space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">{rm.title}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {rm.completedTopics}/{rm.totalTopics} ({rm.completionPercent}%)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${rm.completionPercent}%` }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface p-5">
          <div className="mb-4 flex items-center gap-2">
            <History className="h-4 w-4 text-primary" />
            <h2 className="type-section">Verified XP Ledger</h2>
          </div>
          {props.gamification.recentXp.length === 0 ? (
            <p className="type-secondary text-xs">
              Complete roadmap nodes, practice problems, or flashcard reviews to record XP events.
            </p>
          ) : (
            <div className="space-y-2">
              {props.gamification.recentXp.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-foreground">{tx.description}</div>
                    <div className="text-[10px] uppercase text-muted-foreground">
                      {tx.sourceType.replace("_", " ")}
                    </div>
                  </div>
                  <span className="ml-2 shrink-0 font-mono font-semibold text-primary tabular-nums">
                    +{tx.xpAmount} XP
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
