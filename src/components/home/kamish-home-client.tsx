"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Code2,
  Compass,
  Flame,
  FolderGit2,
  Layers,
  Map,
  Network,
  Sparkles,
  Target,
} from "lucide-react";
import { LearningCompanion } from "@/components/rive/scenes/LearningCompanion";
import { RoadmapProgress } from "@/components/rive/scenes/RoadmapProgress";
import { MagneticButton, VelocityTilt } from "@/components/interactions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface KamishHomeProps {
  isAuthenticated: boolean;
  greetingName: string;
  targetRole: string;
  gamification: {
    level: {
      levelNumber: number;
      levelTitle: string;
      totalXp: number;
      progressPercent: number;
      xpToNextLevel: number;
      currentStreak: number;
    };
    dailyChallenges: Array<{
      id: number;
      title: string;
      description: string;
      progressCount: number;
      targetCount: number;
      xpReward: number;
      completed: boolean;
    }>;
  };
  activeRoadmap: {
    slug: string;
    title: string;
    subtitle: string;
    completedTopics: number;
    totalTopics: number;
    completionPercent: number;
  } | null;
  recommendedRoadmaps: Array<{
    slug: string;
    title: string;
    subtitle: string;
    estHours: number;
    category: string;
    completionPercent: number;
  }>;
  activePlan: {
    slug: string;
    displayName: string;
    currentCompletionDate: string;
  } | null;
  todayPlanTasks: Array<{
    id: number;
    title: string;
    status: string;
    estMinutes: number;
  }>;
  suggestedProjects: Array<{
    slug: string;
    title: string;
    tagline: string;
    difficulty: string;
    estHours: number;
    techStack: string[];
  }>;
  weakAreas: Array<{
    subjectName: string;
    accuracy: number;
    attempts: number;
  }>;
  dueFlashcardsCount: number;
  savedSheetsCount: number;
}

export function KamishHomeClient(props: KamishHomeProps) {
  const [greetingPrefix, setGreetingPrefix] = React.useState("Welcome");

  React.useEffect(() => {
    const h = new Date().getHours();
    setGreetingPrefix(h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");
  }, []);

  const companionMood: "idle" | "focused" | "encouraging" | "celebrating" =
    props.gamification.dailyChallenges.some((c) => c.completed) ||
    props.gamification.level.currentStreak >= 3
      ? "celebrating"
      : props.todayPlanTasks.length > 0
        ? "focused"
        : props.weakAreas.length > 0
          ? "encouraging"
          : "idle";

  return (
    <div className="space-y-8">
      {/* Command Center Header */}
      <section className="relative overflow-hidden rounded-xl border border-border bg-surface p-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col items-start gap-4 sm:flex-row">
            <LearningCompanion
              mood={companionMood}
              streakDays={props.gamification.level.currentStreak}
              levelNumber={props.gamification.level.levelNumber}
            />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="font-mono text-[10px] uppercase text-primary">
                  KAMISH · {props.targetRole}
                </Badge>
                {props.isAuthenticated ? (
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                    <Flame className="h-3.5 w-3.5 text-[var(--warning)]" />
                    {props.gamification.level.currentStreak}d streak ·{" "}
                    {props.gamification.level.totalXp} XP
                  </span>
                ) : null}
              </div>
              <h1 className="type-display">
                {props.isAuthenticated
                  ? `${greetingPrefix}, ${props.greetingName}`
                  : "Build Your Software Engineering Career Systematically"}
              </h1>
              <p className="type-secondary max-w-2xl">
                {props.isAuthenticated
                  ? `Level ${props.gamification.level.levelNumber} ${props.gamification.level.levelTitle} — ${props.gamification.level.xpToNextLevel} XP to your next milestone.`
                  : "Interactive skill-tree roadmaps, pattern-based DSA mastery, system design labs, portfolio project milestones, placement prep, and Groq AI study assistance."}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {props.activeRoadmap ? (
              <MagneticButton onClick={() => (window.location.href = `/roadmaps/${props.activeRoadmap!.slug}`)}>
                <Compass className="h-4 w-4" />
                Continue {props.activeRoadmap.title}
                <ArrowRight className="h-3.5 w-3.5" />
              </MagneticButton>
            ) : (
              <Button asChild>
                <Link href="/roadmaps">
                  <Map className="h-4 w-4" />
                  Explore Roadmaps
                </Link>
              </Button>
            )}
            <Button asChild variant="outline">
              <Link href="/assistant">
                <Bot className="h-4 w-4" />
                AI Mentor
              </Link>
            </Button>
          </div>
        </div>

        {/* XP Level Strip */}
        {props.isAuthenticated ? (
          <div className="mt-5 border-t border-border pt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">
                Level {props.gamification.level.levelNumber} · {props.gamification.level.levelTitle}
              </span>
              <span className="font-mono text-muted-foreground tabular-nums">
                {props.gamification.level.progressPercent}% ({props.gamification.level.xpToNextLevel} XP left)
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${props.gamification.level.progressPercent}%` }}
              />
            </div>
          </div>
        ) : null}
      </section>

      {/* Primary Work Grid: Continue Learning + Daily Challenges + Quick Ecosystem Entry */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Column 1: Active Roadmap + Recommended */}
        <section className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="type-section">Recommended for {props.targetRole}</h2>
            <Link href="/roadmaps" className="text-xs font-medium text-primary hover:underline">
              View all 12 roadmaps →
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {props.activeRoadmap ? (
              <VelocityTilt className="sm:col-span-2">
                <div className="flex flex-col justify-between gap-4 rounded-lg border border-primary/40 bg-surface p-5 sm:flex-row sm:items-center">
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-primary">
                      Active Track
                    </span>
                    <h3 className="text-base font-semibold">{props.activeRoadmap.title}</h3>
                    <p className="type-secondary text-xs">{props.activeRoadmap.subtitle}</p>
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {props.activeRoadmap.completedTopics} / {props.activeRoadmap.totalTopics} topics completed
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <RoadmapProgress
                      progress={props.activeRoadmap.completionPercent}
                      className="h-16 w-16"
                    />
                    <Button asChild size="sm">
                      <Link href={`/roadmaps/${props.activeRoadmap.slug}`}>
                        Resume
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                </div>
              </VelocityTilt>
            ) : null}

            {props.recommendedRoadmaps.slice(0, 2).map((rm) => (
              <Link
                key={rm.slug}
                href={`/roadmaps/${rm.slug}`}
                className="group flex flex-col justify-between rounded-lg border border-border bg-surface p-4 transition-colors hover:border-primary/45"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="uppercase">{rm.category}</span>
                    <span className="tabular-nums">{rm.estHours}h</span>
                  </div>
                  <h3 className="mt-1.5 type-card group-hover:text-primary">{rm.title}</h3>
                  <p className="mt-1 type-secondary line-clamp-2 text-xs">{rm.subtitle}</p>
                </div>
                <div className="mt-4 flex items-center justify-between text-xs font-medium text-primary">
                  <span>{rm.completionPercent}% complete</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Link>
            ))}
          </div>

          {/* Ecosystem Navigation Matrix (Distinct Modules) */}
          <div className="pt-2">
            <h2 className="type-section mb-3">Engineering Ecosystem</h2>
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              {[
                {
                  href: "/dsa",
                  title: "DSA & Problem Solving",
                  desc: "Pattern tracks, AI challenges & assessment evaluation",
                  icon: Code2,
                },
                {
                  href: "/system-design",
                  title: "System Design Studio",
                  desc: "HLD, LLD patterns, scaling case studies & architecture",
                  icon: Network,
                },
                {
                  href: "/placement",
                  title: "Placement Prep",
                  desc: "Quant, logical, HR STAR, resume review & mock interviews",
                  icon: Briefcase,
                },
                {
                  href: "/projects",
                  title: "Projects & Portfolio",
                  desc: "Milestones, deliverables, GitHub readiness & AI planner",
                  icon: FolderGit2,
                },
                {
                  href: "/learn",
                  title: "Dev Learning Guides",
                  desc: "Framework comparisons, checklists & code references",
                  icon: BookOpen,
                },
                {
                  href: "/planly",
                  title: "Timed Sprint Planner",
                  desc: "Custom daily schedules, study timer & missed-day recovery",
                  icon: Target,
                },
              ].map((mod) => {
                const Icon = mod.icon;
                return (
                  <Link
                    key={mod.href}
                    href={mod.href}
                    className="rounded-lg border border-border bg-surface p-3.5 transition-colors hover:border-primary/40 hover:bg-surface-elevated/40"
                  >
                    <Icon className="h-4 w-4 text-primary" />
                    <div className="mt-2 text-xs font-semibold text-foreground">{mod.title}</div>
                    <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                      {mod.desc}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* Column 2: Daily Goals, Sprint Tasks, Revision & Weak Signals */}
        <aside className="space-y-4">
          {/* Daily Challenges */}
          <div className="rounded-lg border border-border bg-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="h-4 w-4 text-primary" />
                <h2 className="type-card">Daily Goals</h2>
              </div>
              <Link href="/progress" className="text-[11px] text-primary hover:underline">
                Progress →
              </Link>
            </div>
            <div className="space-y-2.5">
              {props.gamification.dailyChallenges.map((ch) => (
                <div
                  key={ch.id}
                  className={cn(
                    "rounded-md border p-3 text-xs",
                    ch.completed
                      ? "border-[var(--success)]/40 bg-[var(--success)]/8"
                      : "border-border bg-surface-elevated/40"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-foreground">{ch.title}</span>
                    {ch.completed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
                    ) : (
                      <span className="font-mono text-[10px] text-primary">+{ch.xpReward} XP</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{ch.description}</p>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground tabular-nums">
                    <span>
                      {Math.min(ch.progressCount, ch.targetCount)} / {ch.targetCount}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Upcoming Revisions & Study Sheets */}
          <div className="rounded-lg border border-border bg-surface p-4">
            <div className="mb-2 flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              <h2 className="type-card">Active Recall & Sheets</h2>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <Link
                href="/revision"
                className="rounded-md border border-border bg-surface-elevated/40 p-3 hover:border-primary/40"
              >
                <div className="type-metric text-lg text-foreground">
                  {props.dueFlashcardsCount}
                </div>
                <div className="text-[11px] text-muted-foreground">Cards due</div>
              </Link>
              <Link
                href="/revision"
                className="rounded-md border border-border bg-surface-elevated/40 p-3 hover:border-primary/40"
              >
                <div className="type-metric text-lg text-foreground">
                  {props.savedSheetsCount}
                </div>
                <div className="text-[11px] text-muted-foreground">Study sheets</div>
              </Link>
            </div>
          </div>

          {/* Weak Areas */}
          {props.weakAreas.length > 0 ? (
            <div className="rounded-lg border border-[var(--warning)]/35 bg-[var(--warning)]/8 p-4">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[var(--warning)]">
                <AlertTriangle className="h-4 w-4" />
                Recommended Weak-Topic Review
              </div>
              <div className="space-y-1.5">
                {props.weakAreas.map((w) => (
                  <div key={w.subjectName} className="flex items-center justify-between text-xs">
                    <span>{w.subjectName}</span>
                    <span className="font-mono text-[11px] tabular-nums">{w.accuracy}% acc</span>
                  </div>
                ))}
              </div>
              <Button asChild size="sm" variant="outline" className="mt-3 w-full text-xs">
                <Link href="/dsa">Practice targeted patterns</Link>
              </Button>
            </div>
          ) : null}

          {/* Active Sprint Plan Snapshot */}
          {props.activePlan ? (
            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-primary" />
                  <h2 className="type-card">Today&apos;s Sprint Tasks</h2>
                </div>
                <Link href="/planner" className="text-[11px] text-primary hover:underline">
                  Planner →
                </Link>
              </div>
              <p className="mb-2 text-[11px] text-muted-foreground">
                {props.activePlan.displayName} · Target {props.activePlan.currentCompletionDate}
              </p>
              {props.todayPlanTasks.length === 0 ? (
                <p className="text-xs text-muted-foreground">No sprint tasks scheduled for today.</p>
              ) : (
                <ul className="space-y-1.5">
                  {props.todayPlanTasks.slice(0, 4).map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between rounded border border-border px-2.5 py-1.5 text-xs"
                    >
                      <span className="truncate">{t.title}</span>
                      <span className="ml-2 shrink-0 font-mono text-[10px] text-muted-foreground">
                        {t.estMinutes}m
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <h2 className="type-card">Need a Timed Sprint Schedule?</h2>
              </div>
              <p className="mt-1 type-secondary text-xs">
                Generate a deadline-aware daily planner with weekly sprints and catch-up recovery.
              </p>
              <Button asChild size="sm" variant="outline" className="mt-3 w-full text-xs">
                <Link href="/planly/draft">Build timed study plan</Link>
              </Button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
