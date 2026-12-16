"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Code2,
  Compass,
  FolderGit2,
  Layers,
  Map,
  Network,
  Sparkles,
  Target,
  Terminal,
} from "lucide-react";
import { LearningCompanion } from "@/components/rive/scenes/LearningCompanion";
import { RoadmapProgress } from "@/components/rive/scenes/RoadmapProgress";
import { MagneticButton, OriginAwareMenu, VelocityTilt } from "@/components/interactions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface KamishHomeProps {
  isAuthenticated: boolean;
  greetingName: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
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
  const router = useRouter();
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
      {/* Decongested Executive Command Hero */}
      <section className="kamish-clay relative overflow-hidden border border-border/85 bg-surface p-6 sm:p-8">
        {props.bannerUrl ? (
          <>
            <Image
              src={props.bannerUrl}
              alt="Profile cover banner"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 1280px"
              className="pointer-events-none object-cover opacity-22"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-gradient-to-r from-surface via-surface/94 to-surface/78"
            />
          </>
        ) : null}

        <div className="relative z-10 grid gap-6 lg:grid-cols-[1.4fr_0.95fr] lg:items-center">
          {/* Left Zone: Calm Title + Single Primary CTA + Organized Dropdowns */}
          <div className="min-w-0 space-y-4">
            <div className="space-y-2">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-primary">
                {props.targetRole} Track
              </p>
              <h1 className="type-display text-balance">
                {props.isAuthenticated
                  ? `${greetingPrefix}, ${props.greetingName}`
                  : "Build Your Software Engineering Career Systematically"}
              </h1>
              <p className="type-secondary max-w-xl">
                {props.isAuthenticated
                  ? props.activeRoadmap
                    ? `Active focus: ${props.activeRoadmap.title} (${props.activeRoadmap.completionPercent}% complete).`
                    : "Choose a developer roadmap or generate a timed weekly sprint."
                  : "Interactive skill-tree roadmaps, pattern-based DSA mastery, system design labs, portfolio projects, and Groq AI study assistance."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {props.activeRoadmap ? (
                <MagneticButton
                  onClick={() => router.push(`/roadmaps/${props.activeRoadmap!.slug}`)}
                >
                  <Compass className="h-4 w-4" />
                  Continue Track
                  <ArrowRight className="h-3.5 w-3.5" />
                </MagneticButton>
              ) : (
                <Button asChild className="h-10">
                  <Link href="/roadmaps">
                    <Map className="h-4 w-4" />
                    Explore Roadmaps
                  </Link>
                </Button>
              )}

              <OriginAwareMenu
                align="start"
                label="Switch Track"
                trigger={
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 gap-2 rounded-[var(--radius-md)] border-border/80 bg-surface-elevated/80 px-3.5 text-[13px] font-medium shadow-[var(--clay-shadow)] hover:border-primary/40"
                  >
                    <Map className="h-4 w-4 text-primary" />
                    <span>Switch Track</span>
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                }
                items={[
                  ...(props.activeRoadmap
                    ? [
                        {
                          id: `active-${props.activeRoadmap.slug}`,
                          label: `${props.activeRoadmap.title} (Active)`,
                          icon: <Compass className="h-3.5 w-3.5 text-primary" />,
                          onSelect: () => router.push(`/roadmaps/${props.activeRoadmap!.slug}`),
                        },
                      ]
                    : []),
                  ...props.recommendedRoadmaps.slice(0, 3).map((rm) => ({
                    id: `track-${rm.slug}`,
                    label: rm.title,
                    icon: <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />,
                    onSelect: () => router.push(`/roadmaps/${rm.slug}`),
                  })),
                  {
                    id: "all-roadmaps",
                    label: "Browse all 12 roadmaps",
                    icon: <Sparkles className="h-3.5 w-3.5 text-primary" />,
                    onSelect: () => router.push("/roadmaps"),
                  },
                ]}
              />

              <OriginAwareMenu
                align="start"
                label="Quick Actions"
                trigger={
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-10 gap-1.5 rounded-[var(--radius-md)] border border-border/60 bg-surface/60 px-3 text-[13px] font-medium text-muted-foreground hover:border-border hover:bg-surface-elevated hover:text-foreground"
                  >
                    <span>Quick Actions</span>
                    <ChevronDown className="h-3.5 w-3.5" />
                  </Button>
                }
                items={[
                  {
                    id: "ai-mentor",
                    label: "Ask AI Mentor",
                    icon: <Bot className="h-3.5 w-3.5 text-primary" />,
                    onSelect: () => router.push("/assistant"),
                  },
                  {
                    id: "daily-planner",
                    label: "Open Daily Planner",
                    icon: <CalendarDays className="h-3.5 w-3.5" />,
                    onSelect: () => router.push("/planner"),
                  },
                  {
                    id: "practice-log",
                    label: "Log Practice Problem",
                    icon: <Terminal className="h-3.5 w-3.5" />,
                    onSelect: () => router.push("/practice"),
                  },
                  {
                    id: "new-sprint",
                    label: "Build Timed Sprint Plan",
                    icon: <Target className="h-3.5 w-3.5" />,
                    onSelect: () => router.push("/planly/draft"),
                  },
                ]}
              />
            </div>
          </div>

          {/* Right Zone: Calm Clay Companion & Level Summary */}
          <div className="kamish-clay-inset flex flex-col justify-between gap-4 border border-border/80 bg-surface-elevated/60 p-4 sm:p-5">
            <div className="flex items-center gap-3.5">
              <div className="relative shrink-0">
                <LearningCompanion
                  mood={companionMood}
                  streakDays={props.gamification.level.currentStreak}
                  levelNumber={props.gamification.level.levelNumber}
                />
                {props.avatarUrl ? (
                  <Image
                    src={props.avatarUrl}
                    alt={props.greetingName}
                    width={28}
                    height={28}
                    className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full border-2 border-surface object-cover shadow-sm"
                  />
                ) : null}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                    Level {props.gamification.level.levelNumber} ·{" "}
                    {props.gamification.level.levelTitle}
                  </span>
                  <span className="shrink-0 font-mono text-xs font-semibold text-primary tabular-nums">
                    {props.gamification.level.totalXp} XP
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                  {props.isAuthenticated
                    ? `${props.gamification.level.xpToNextLevel} XP to reach next rank`
                    : "Sign in to sync XP, streaks & milestones"}
                </p>
              </div>
            </div>

            {props.isAuthenticated ? (
              <div className="space-y-2.5 border-t border-border/60 pt-3">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                  <span>Rank progress</span>
                  <span className="font-mono">{props.gamification.level.progressPercent}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-background/80 p-0.5 shadow-inner">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${props.gamification.level.progressPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between pt-0.5 text-xs">
                  <Link
                    href="/planner"
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    Today: <span className="font-medium text-foreground">{props.todayPlanTasks.length}</span> sprint tasks
                  </Link>
                  {props.activePlan ? (
                    <Link
                      href={`/planly/${props.activePlan.slug}`}
                      className="font-mono text-[11px] font-medium text-primary hover:underline"
                    >
                      Target {props.activePlan.currentCompletionDate} →
                    </Link>
                  ) : (
                    <Link
                      href="/planly/draft"
                      className="text-[11px] font-medium text-primary hover:underline"
                    >
                      Set sprint target →
                    </Link>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between border-t border-border/60 pt-3 text-xs">
                <span className="text-muted-foreground">Ready to track daily streaks</span>
                <Link href="/login" className="font-medium text-primary hover:underline">
                  Sign in →
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Primary Work Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Column 1: Active Roadmap + Recommended + Ecosystem */}
        <section className="space-y-6 lg:col-span-2">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="type-section">Recommended for {props.targetRole}</h2>
              <Link href="/roadmaps" className="text-xs font-medium text-primary hover:underline">
                View all 12 roadmaps &rarr;
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {props.activeRoadmap ? (
                <VelocityTilt className="sm:col-span-2">
                  <div className="kamish-clay-interactive flex flex-col justify-between gap-4 border border-primary/35 bg-surface p-5 sm:flex-row sm:items-center">
                    <div className="space-y-1.5">
                      <span className="inline-flex items-center rounded-full bg-primary/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                        Active Track
                      </span>
                      <h3 className="text-base font-semibold text-foreground">
                        {props.activeRoadmap.title}
                      </h3>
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
                  className="kamish-clay-interactive group flex flex-col justify-between border border-border/85 bg-surface p-5 hover:border-primary/45"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span className="rounded-full bg-surface-elevated px-2 py-0.5 font-medium uppercase">
                        {rm.category}
                      </span>
                      <span className="tabular-nums">{rm.estHours}h</span>
                    </div>
                    <h3 className="mt-2.5 type-card group-hover:text-primary">{rm.title}</h3>
                    <p className="mt-1 type-secondary line-clamp-2 text-xs">{rm.subtitle}</p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs font-medium text-primary">
                    <span>{rm.completionPercent}% complete</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Ecosystem Navigation Matrix */}
          <div className="space-y-3.5">
            <h2 className="type-section">Engineering Ecosystem</h2>
            <div className="grid gap-3.5 sm:grid-cols-2 md:grid-cols-3">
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
                    className="kamish-clay-interactive group border border-border/85 bg-surface p-4 hover:border-primary/45"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-sm)] bg-primary/12 text-primary shadow-xs">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="mt-3 text-xs font-semibold text-foreground group-hover:text-primary">
                      {mod.title}
                    </div>
                    <div className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                      {mod.desc}
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* Column 2: Daily Goals, Revisions, Weak Areas & Sprint Snapshot */}
        <aside className="space-y-4">
          <div className="kamish-clay border border-border/85 bg-surface p-5">
            <div className="mb-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] bg-primary/12 text-primary">
                  <Award className="h-3.5 w-3.5" />
                </div>
                <h2 className="type-card">Daily Goals</h2>
              </div>
              <Link
                href="/progress"
                prefetch={props.isAuthenticated ? undefined : false}
                className="text-[11px] font-medium text-primary hover:underline"
              >
                Progress &rarr;
              </Link>
            </div>
            <div className="space-y-2.5">
              {props.gamification.dailyChallenges.map((ch) => (
                <div
                  key={ch.id}
                  className={cn(
                    "kamish-clay-inset border p-3 text-xs",
                    ch.completed
                      ? "border-[var(--success)]/40 bg-[var(--success)]/10"
                      : "border-border/70 bg-surface-elevated/45"
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-medium text-foreground">{ch.title}</span>
                    {ch.completed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
                    ) : (
                      <span className="font-mono text-[10px] font-semibold text-primary">
                        +{ch.xpReward} XP
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">{ch.description}</p>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-muted-foreground tabular-nums">
                    <span>
                      {Math.min(ch.progressCount, ch.targetCount)} / {ch.targetCount}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="kamish-clay border border-border/85 bg-surface p-5">
            <div className="mb-3 flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] bg-primary/12 text-primary">
                <Layers className="h-3.5 w-3.5" />
              </div>
              <h2 className="type-card">Active Recall &amp; Sheets</h2>
            </div>
            <div className="grid grid-cols-2 gap-3 text-center">
              <Link
                href="/revision"
                prefetch={props.isAuthenticated ? undefined : false}
                className="kamish-clay-inset border border-border/75 bg-surface-elevated/50 p-3 transition-colors hover:border-primary/45"
              >
                <div className="type-metric text-xl text-foreground">
                  {props.dueFlashcardsCount}
                </div>
                <div className="text-[11px] text-muted-foreground">Cards due</div>
              </Link>
              <Link
                href="/revision"
                prefetch={props.isAuthenticated ? undefined : false}
                className="kamish-clay-inset border border-border/75 bg-surface-elevated/50 p-3 transition-colors hover:border-primary/45"
              >
                <div className="type-metric text-xl text-foreground">
                  {props.savedSheetsCount}
                </div>
                <div className="text-[11px] text-muted-foreground">Study sheets</div>
              </Link>
            </div>
          </div>

          {props.weakAreas.length > 0 ? (
            <div className="kamish-clay border border-[var(--warning)]/35 bg-[var(--warning)]/8 p-5">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[var(--warning)]">
                <AlertTriangle className="h-4 w-4" />
                Weak-Topic Review Recommended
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

          {props.activePlan ? (
            <div className="kamish-clay border border-border/85 bg-surface p-5">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] bg-primary/12 text-primary">
                    <CalendarDays className="h-3.5 w-3.5" />
                  </div>
                  <h2 className="type-card">Today&apos;s Sprint Tasks</h2>
                </div>
                <Link
                  href="/planner"
                  prefetch={props.isAuthenticated ? undefined : false}
                  className="text-[11px] font-medium text-primary hover:underline"
                >
                  Planner &rarr;
                </Link>
              </div>
              <p className="mb-2.5 text-[11px] text-muted-foreground">
                {props.activePlan.displayName} · Target {props.activePlan.currentCompletionDate}
              </p>
              {props.todayPlanTasks.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No sprint tasks scheduled for today.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {props.todayPlanTasks.slice(0, 4).map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between rounded-[var(--radius-sm)] border border-border/80 bg-surface-elevated/40 px-3 py-2 text-xs"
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
            <div className="kamish-clay border border-border/85 bg-surface p-5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <h2 className="type-card">Need a Timed Sprint Schedule?</h2>
              </div>
              <p className="mt-1 type-secondary text-xs">
                Generate a deadline-aware daily planner with weekly sprints and catch-up recovery.
              </p>
              <Button asChild size="sm" variant="outline" className="mt-3.5 w-full text-xs">
                <Link href="/planly/draft">Build timed study plan</Link>
              </Button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
