"use client";

import * as React from "react";
import Link from "next/link";
import { Flame, Trophy, X } from "lucide-react";
import { cn, getTodayIsoLocal } from "@/lib/utils";
import { addDaysIso } from "@/engine/workload";

interface StreakCalendarPopoverProps {
  currentStreak: number;
  longestStreak: number;
  levelNumber: number;
  activeDates: string[];
}

const WEEKDAY_HEADERS = ["M", "T", "W", "T", "F", "S", "S"];

function getMondayAlignedCells(todayIso: string): Array<{
  iso: string;
  dayNum: number;
  isToday: boolean;
  isFuture: boolean;
}> {
  // JS getUTCDay(): 0 = Sun, 1 = Mon ... 6 = Sat. Convert to Mon=0 .. Sun=6
  const todayDate = new Date(`${todayIso}T00:00:00Z`);
  const monBasedIdx = (todayDate.getUTCDay() + 6) % 7;
  // Build 4 full Mon..Sun weeks ending on the Sunday of today's week
  const weekEndOffset = 6 - monBasedIdx;
  const endOfWeekIso = addDaysIso(todayIso, weekEndOffset);
  const startOfGridIso = addDaysIso(endOfWeekIso, -27); // 28 days total

  const cells: Array<{
    iso: string;
    dayNum: number;
    isToday: boolean;
    isFuture: boolean;
  }> = [];

  for (let i = 0; i < 28; i++) {
    const iso = addDaysIso(startOfGridIso, i);
    const dayNum = Number(iso.slice(8, 10));
    cells.push({
      iso,
      dayNum,
      isToday: iso === todayIso,
      isFuture: iso > todayIso,
    });
  }
  return cells;
}

export function StreakCalendarPopover({
  currentStreak,
  longestStreak,
  levelNumber,
  activeDates,
}: StreakCalendarPopoverProps) {
  const [open, setOpen] = React.useState(false);
  const closeTimerRef = React.useRef<number | null>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const todayIso = React.useMemo(
    () => getTodayIsoLocal(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"),
    []
  );
  const activeSet = React.useMemo(() => new Set(activeDates), [activeDates]);
  const cells = React.useMemo(() => getMondayAlignedCells(todayIso), [todayIso]);

  const activeLast28Count = React.useMemo(
    () => cells.filter((c) => !c.isFuture && activeSet.has(c.iso)).length,
    [cells, activeSet]
  );

  function cancelClose() {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }

  function scheduleClose() {
    cancelClose();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 150);
  }

  React.useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKeyDown);
      cancelClose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative hidden sm:inline-flex"
      onMouseEnter={() => {
        cancelClose();
        setOpen(true);
      }}
      onMouseLeave={scheduleClose}
    >
      <Link
        href="/progress"
        onFocus={() => setOpen(true)}
        aria-expanded={open}
        aria-label={`Current streak ${currentStreak} days, Level ${levelNumber}. Hover or focus for streak calendar.`}
        className={cn(
          "inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-border/80 bg-surface-elevated/90 px-3 text-[13px] font-medium text-foreground shadow-[var(--clay-shadow)] transition-all hover:border-primary/40",
          open && "border-primary/50 bg-surface-elevated"
        )}
      >
        <Flame
          className={cn(
            "h-4 w-4 shrink-0",
            currentStreak > 0 ? "text-[var(--warning)]" : "text-muted-foreground"
          )}
        />
        <span className="tabular-nums font-semibold">{currentStreak}d</span>
        <span className="text-muted-foreground/60">·</span>
        <span className="font-mono text-xs font-semibold text-primary">L{levelNumber}</span>
      </Link>

      {open ? (
        <div
          role="dialog"
          aria-label="Study streak mini calendar"
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          className="kamish-clay absolute right-0 top-11 z-50 w-[19.5rem] border border-border/90 bg-popover p-3.5 text-popover-foreground shadow-2xl"
        >
          <div className="flex items-start justify-between gap-2 pb-2.5">
            <div>
              <div className="flex items-center gap-1.5">
                <Flame className="h-4 w-4 text-[var(--warning)]" />
                <span className="text-sm font-semibold tracking-tight">
                  {currentStreak} day streak
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {activeLast28Count} active {activeLast28Count === 1 ? "day" : "days"} in this 4-week window
              </p>
            </div>
            <div className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-border bg-surface px-2 py-1 text-[11px] font-medium text-muted-foreground">
              <Trophy className="h-3 w-3 text-primary" />
              <span className="tabular-nums">Best {longestStreak}d</span>
            </div>
          </div>

          {/* Weekday headings */}
          <div className="grid grid-cols-7 gap-1.5 border-t border-border/70 pt-2.5 text-center text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {WEEKDAY_HEADERS.map((d, idx) => (
              <div key={`${d}-${idx}`}>{d}</div>
            ))}
          </div>

          {/* 4-week grid */}
          <div className="mt-1.5 grid grid-cols-7 gap-1.5">
            {cells.map((cell) => {
              const isActive = activeSet.has(cell.iso);
              const isMissed = !cell.isFuture && !cell.isToday && !isActive;

              return (
                <div
                  key={cell.iso}
                  title={`${cell.iso} · ${
                    cell.isFuture
                      ? "Upcoming"
                      : isActive
                        ? "Active study day"
                        : cell.isToday
                          ? "Today — pending activity"
                          : "Missed day"
                  }`}
                  className={cn(
                    "flex h-9 flex-col items-center justify-center rounded-[var(--radius-sm)] border text-[10px] transition-colors",
                    cell.isFuture && "border-transparent bg-muted/25 text-muted-foreground/35",
                    isActive &&
                      "border-[var(--warning)]/40 bg-[var(--warning)]/14 text-foreground shadow-xs",
                    isMissed &&
                      "border-border/60 bg-surface/65 text-muted-foreground/65",
                    cell.isToday &&
                      !isActive &&
                      "border-primary/60 bg-primary/8 text-foreground ring-1 ring-primary/30"
                  )}
                >
                  <span className="leading-none font-mono text-[9px] opacity-75">
                    {cell.dayNum}
                  </span>
                  {isActive ? (
                    <Flame className="mt-0.5 h-3 w-3 text-[var(--warning)]" />
                  ) : isMissed ? (
                    <X className="mt-0.5 h-3 w-3 text-destructive/75" />
                  ) : cell.isToday ? (
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-primary" />
                  ) : (
                    <span className="mt-1 h-1 w-1 rounded-full bg-muted-foreground/25" />
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-2.5 text-[11px]">
            <div className="flex items-center gap-3 text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Flame className="h-3 w-3 text-[var(--warning)]" />
                Streak
              </span>
              <span className="inline-flex items-center gap-1">
                <X className="h-3 w-3 text-destructive/80" />
                Miss
              </span>
            </div>
            <Link
              href="/progress"
              onClick={() => setOpen(false)}
              className="font-medium text-primary hover:underline"
            >
              Progress →
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
