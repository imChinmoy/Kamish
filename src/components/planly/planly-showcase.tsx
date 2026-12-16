"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  Layers,
  ListChecks,
  RotateCcw,
  Target,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface ShowcaseStage {
  id: string;
  title: string;
  subtitle: string;
  preview: React.ReactNode;
}

const SHOWCASE_STAGES: ShowcaseStage[] = [
  {
    id: "about",
    title: "About you",
    subtitle: "Target role, experience band, interview focus, and region calibrate your baseline.",
    preview: (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-foreground">About you</span>
          <Badge variant="outline">Step 1 of 5</Badge>
        </div>
        <div className="space-y-2.5 text-xs">
          <div>
            <p className="mb-1.5 text-muted-foreground">1. Which role are you preparing for?</p>
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-md border border-border px-2.5 py-1 text-muted-foreground">
                SDE Intern
              </span>
              <span className="rounded-md border border-primary bg-primary/10 px-2.5 py-1 font-medium text-primary">
                Software Engineer
              </span>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-muted-foreground">2. Experience level</p>
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-md border border-primary bg-primary/10 px-2.5 py-1 font-medium text-primary">
                0 - 2 years
              </span>
              <span className="rounded-md border border-border px-2.5 py-1 text-muted-foreground">
                2 - 5 years
              </span>
              <span className="rounded-md border border-border px-2.5 py-1 text-muted-foreground">
                5+ years
              </span>
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-muted-foreground">3. Target interviews</p>
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-md border border-border px-2.5 py-1 text-muted-foreground">
                Startups
              </span>
              <span className="rounded-md border border-primary bg-primary/10 px-2.5 py-1 font-medium text-primary">
                FAANG
              </span>
              <span className="rounded-md border border-border px-2.5 py-1 text-muted-foreground">
                All Product Based
              </span>
            </div>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "goals",
    title: "Understanding your goals",
    subtitle: "Topics are weighted by your comfort level, prerequisite chain, and weekly hours.",
    preview: (
      <div className="space-y-3">
        <p className="text-sm font-semibold text-foreground">Building your personalized roadmap</p>
        {[
          "Understanding your role & target interviews",
          "Estimating preparation hours per knowledge level",
          "Ordering prerequisites & interleaving subjects",
          "Packing weekly sprints around rest days",
          "Crafting daily study & revision tasks",
        ].map((item) => (
          <div
            key={item}
            className="flex items-center gap-2.5 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
            <span>{item}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: "sprints",
    title: "Personalised weekly sprints",
    subtitle: "Structured 7-day sprints keep momentum measurable without overwhelming your week.",
    preview: (
      <div className="space-y-2">
        {[
          { no: 1, title: "Arrays, Strings & Hashing", status: "Completed", hrs: "12h", variant: "success" as const },
          { no: 2, title: "Sorting & Binary Search", status: "Completed", hrs: "13h 30m", variant: "success" as const },
          { no: 3, title: "Linked Lists, Stacks & Queues", status: "In progress", hrs: "15h", variant: "default" as const },
          { no: 4, title: "Trees & Binary Search Trees", status: "Upcoming", hrs: "16h", variant: "outline" as const },
        ].map((sp) => (
          <div
            key={sp.no}
            className="flex items-center justify-between rounded-md border border-border bg-background px-3 py-2 text-xs"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Badge variant="outline" className="shrink-0">
                Sprint {sp.no}
              </Badge>
              <span className="truncate font-medium">{sp.title}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Badge variant={sp.variant}>{sp.status}</Badge>
              <span className="tabular-nums text-muted-foreground">Est. {sp.hrs}</span>
            </div>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: "practice",
    title: "Solve & Practice",
    subtitle: "Daily schedules combine concept warmups, problem practice, and review notes.",
    preview: (
      <div className="space-y-2.5 text-xs">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <span className="font-semibold">Day 1 · Today</span>
          <span className="tabular-nums text-muted-foreground">Est. 2h 15m</span>
        </div>
        {[
          { label: "Learn hashing frequency patterns", time: "30 min", done: true },
          { label: "Solve Two Sum & Subarray Sum K", time: "45 min", done: true },
          { label: "Practice Sliding Window variants", time: "40 min", done: false },
          { label: "Review edge cases & save notes", time: "20 min", done: false },
        ].map((t) => (
          <div
            key={t.label}
            className="flex items-center justify-between rounded-md border border-border px-3 py-2"
          >
            <span className={t.done ? "line-through text-muted-foreground" : "font-medium"}>
              {t.label}
            </span>
            <span className="tabular-nums text-muted-foreground">{t.time}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: "timer",
    title: "Track your time",
    subtitle: "Heartbeat-synced timer excludes paused and tab-closed time automatically.",
    preview: (
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/40 px-4 py-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            <div>
              <p className="text-xs font-medium">Longest Subarray with Sum K</p>
              <p className="text-[11px] text-muted-foreground">Task 2 of 4 · In progress</p>
            </div>
          </div>
          <span className="font-mono text-base font-semibold tabular-nums">18:42</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Actual study minutes roll up into each task, sprint, and planned-vs-actual analytics chart.
        </p>
      </div>
    ),
  },
  {
    id: "progress",
    title: "Progress tracker",
    subtitle: "Every completed task and practice log updates streaks and subject mastery.",
    preview: (
      <div className="grid grid-cols-3 gap-2.5 text-xs">
        <div className="rounded-md border border-border p-3">
          <p className="text-muted-foreground">Completion</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">64%</p>
        </div>
        <div className="rounded-md border border-border p-3">
          <p className="text-muted-foreground">Streak</p>
          <p className="mt-1 flex items-center gap-1 text-lg font-semibold tabular-nums">
            <Flame className="h-4 w-4 text-amber-500" /> 12d
          </p>
        </div>
        <div className="rounded-md border border-border p-3">
          <p className="text-muted-foreground">Sprints</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">2 / 4</p>
        </div>
      </div>
    ),
  },
  {
    id: "missed",
    title: "Missed a Day/Task?",
    subtitle: "Recover cleanly with catch-up days, deadline-safe rebalancing, or backlog triage.",
    preview: (
      <div className="space-y-3 text-xs">
        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-300">
          You missed 1 day with 3 pending tasks (1h 45m). Choose how to recover:
        </div>
        <div className="grid gap-2">
          <div className="flex items-center gap-2 rounded-md border border-primary/40 bg-primary/5 px-3 py-2 font-medium">
            <CalendarClock className="h-4 w-4 text-primary" />
            Add catch-up day & shift remaining schedule
          </div>
          <div className="flex items-center gap-2 rounded-md border border-border px-3 py-2">
            <Layers className="h-4 w-4 text-muted-foreground" />
            Rebalance evenly across upcoming days (keep deadline)
          </div>
          <div className="flex items-center gap-2 rounded-md border border-border px-3 py-2">
            <RotateCcw className="h-4 w-4 text-muted-foreground" />
            Move pending tasks to backlog
          </div>
        </div>
      </div>
    ),
  },
];

export function PlanlyShowcase({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const current = SHOWCASE_STAGES[activeIndex];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <Badge variant="outline" className="gap-1.5">
            <Target className="h-3 w-3 text-primary" />
            Personalized Preparation Roadmap
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Get a preparation roadmap built around your{" "}
            <span className="text-primary">goals</span>
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Answer a few questions, and Planly creates a deterministic daily study schedule
            calibrated to your target role, comfort levels, subjects, and weekly availability.
          </p>
        </div>
        {!isAuthenticated ? (
          <Button asChild variant="outline" size="sm">
            <Link href="/login">Sign in to existing account</Link>
          </Button>
        ) : null}
      </div>

      <div className="grid gap-6 rounded-xl border border-border bg-card p-5 lg:grid-cols-12 lg:p-7">
        {/* Left Timeline Rail */}
        <div className="space-y-1 lg:col-span-5">
          {SHOWCASE_STAGES.map((stage, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  "flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer",
                  active
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold tabular-nums",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground"
                  )}
                >
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-tight">{stage.title}</p>
                  {active ? (
                    <p className="mt-1 text-xs text-muted-foreground">{stage.subtitle}</p>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Live Preview Frame */}
        <div className="flex flex-col justify-between rounded-xl border border-border bg-muted/25 p-5 lg:col-span-7">
          <div>{current.preview}</div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <ListChecks className="h-4 w-4 text-primary" />
              <span>Takes less than 3 minutes · Resumable anytime</span>
            </div>
            <Button asChild>
              <Link href="/planly/draft">
                Create my plan
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
