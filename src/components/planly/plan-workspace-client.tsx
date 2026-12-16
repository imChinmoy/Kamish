"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart2,
  Bookmark,
  BookmarkCheck,
  CalendarClock,
  CheckCircle2,
  Circle,
  Coffee,
  FileText,
  Layers,
  Loader2,
  Play,
  PlayCircle,
  RotateCcw,
  SlidersHorizontal,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn, formatMinutes, formatShortDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { dispatchStartTaskTimer } from "@/components/timer/study-timer-bar";
import { toast } from "sonner";
import type {
  CatchUpStrategy,
  DayStatus,
  PlanStatus,
  SprintStatus,
  TaskStatus,
  WeekdayKey,
  WeeklyAvailability,
} from "@/types/planly";
import type { AvailabilityAdjustmentPreview, MissedWorkSummary } from "@/engine/recovery";

interface WorkspaceTask {
  id: number;
  planId: number;
  sprintId: number;
  dayId: number;
  subjectId: number | null;
  subjectName: string;
  title: string;
  description: string | null;
  taskType: string;
  difficulty: string;
  status: TaskStatus;
  priority: string;
  estMinutes: number;
  actualMinutes: number;
  isCarriedForward: boolean;
  isBacklog: boolean;
  isRevision: boolean;
}

interface WorkspaceDay {
  id: number;
  sprintId: number;
  planDayNo: number;
  sprintDayNo: number;
  calendarDate: string;
  status: DayStatus;
  purpose: string | null;
  availableMinutes: number;
  estMinutes: number;
  actualMinutes: number;
  isDayOff: boolean;
  isCatchUpDay: boolean;
}

interface WorkspaceSprint {
  id: number;
  sprintNo: number;
  title: string;
  status: SprintStatus;
  objectives: string[];
  focusSubjects: string[];
  plannedStartDate: string;
  plannedEndDate: string;
  totalEstMinutes: number;
  totalActualMinutes: number;
}

interface WorkspaceNote {
  id: number;
  sprintId: number;
  title: string;
  keyIdeas: string;
  approach: string;
  pseudocode: string;
  timeComplexity: string;
  spaceComplexity: string;
  commonPointers: string[];
}

interface PlanWorkspaceProps {
  plan: {
    id: number;
    slug: string;
    displayName: string;
    role: string | null;
    interviewTarget: string | null;
    status: PlanStatus;
    startDate: string;
    initialCompletionDate: string;
    currentCompletionDate: string;
    availability: WeeklyAvailability;
    totalEstMinutes: number;
    totalActualMinutes: number;
  };
  todayIso: string;
  sprints: WorkspaceSprint[];
  days: WorkspaceDay[];
  tasks: WorkspaceTask[];
  notes: WorkspaceNote[];
  catchUp: MissedWorkSummary;
  initialOpenCatchUp?: boolean;
}

const WEEKDAYS: Array<{ key: WeekdayKey; label: string }> = [
  { key: "mon", label: "Monday" },
  { key: "tue", label: "Tuesday" },
  { key: "wed", label: "Wednesday" },
  { key: "thu", label: "Thursday" },
  { key: "fri", label: "Friday" },
  { key: "sat", label: "Saturday" },
  { key: "sun", label: "Sunday" },
];

function sprintBadge(status: SprintStatus) {
  switch (status) {
    case "completed":
      return <Badge variant="success">Completed</Badge>;
    case "completed_with_backlog":
      return <Badge variant="warning">Completed w/ backlog</Badge>;
    case "active":
      return <Badge variant="default">In progress</Badge>;
    case "catch_up":
      return <Badge variant="warning">Catch-up</Badge>;
    case "upcoming":
      return <Badge variant="outline">Upcoming</Badge>;
  }
}

export function PlanWorkspaceClient(props: PlanWorkspaceProps) {
  const router = useRouter();
  const [tasks, setTasks] = React.useState(props.tasks);
  const [showRevisionOnly, setShowRevisionOnly] = React.useState(false);

  // Dialog states
  const [showCatchUpModal, setShowCatchUpModal] = React.useState(
    Boolean(props.initialOpenCatchUp && props.catchUp.required)
  );
  const [catchUpBusy, setCatchUpBusy] = React.useState(false);

  const [showAdjustModal, setShowAdjustModal] = React.useState(false);
  const [adjustAvail, setAdjustAvail] = React.useState<WeeklyAvailability>(
    props.plan.availability
  );
  const [adjustPreview, setAdjustPreview] =
    React.useState<AvailabilityAdjustmentPreview | null>(null);
  const [adjustBusy, setAdjustBusy] = React.useState(false);

  const [completeSprintTarget, setCompleteSprintTarget] =
    React.useState<WorkspaceSprint | null>(null);
  const [perfSprintTarget, setPerfSprintTarget] =
    React.useState<WorkspaceSprint | null>(null);
  const [notesSprintTarget, setNotesSprintTarget] =
    React.useState<WorkspaceSprint | null>(null);
  const [skipTaskTarget, setSkipTaskTarget] =
    React.useState<WorkspaceTask | null>(null);
  const [skipReason, setSkipReason] = React.useState("");

  // Sprint Note Form State
  const [noteTitle, setNoteTitle] = React.useState("");
  const [noteKeyIdeas, setNoteKeyIdeas] = React.useState("");
  const [noteApproach, setNoteApproach] = React.useState("");
  const [notePseudocode, setNotePseudocode] = React.useState("");
  const [noteTime, setNoteTime] = React.useState("");
  const [noteSpace, setNoteSpace] = React.useState("");
  const [notePointers, setNotePointers] = React.useState("");
  const [noteId, setNoteId] = React.useState<number | undefined>(undefined);
  const [savingNote, setSavingNote] = React.useState(false);

  React.useEffect(() => {
    setTasks(props.tasks);
  }, [props.tasks]);

  React.useEffect(() => {
    const onProgress = () => router.refresh();
    window.addEventListener("planly:progress-changed", onProgress);
    return () => window.removeEventListener("planly:progress-changed", onProgress);
  }, [router]);

  const activeSprint =
    props.sprints.find((s) => s.status === "active" || s.status === "catch_up") ??
    props.sprints[0];
  const completedSprintsCount = props.sprints.filter(
    (s) => s.status === "completed" || s.status === "completed_with_backlog"
  ).length;
  const totalTasksCount = tasks.length;
  const completedTasksCount = tasks.filter((t) => t.status === "completed").length;
  const overallPercent =
    totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

  const revisionTasks = tasks.filter((t) => t.isRevision);
  const isPaused = props.plan.status === "paused";

  function openNotesForSprint(sprint: WorkspaceSprint) {
    const existing = props.notes.find((n) => n.sprintId === sprint.id);
    setNoteId(existing?.id);
    setNoteTitle(existing?.title ?? `Sprint ${sprint.sprintNo} Study Notes`);
    setNoteKeyIdeas(existing?.keyIdeas ?? "");
    setNoteApproach(existing?.approach ?? "");
    setNotePseudocode(existing?.pseudocode ?? "");
    setNoteTime(existing?.timeComplexity ?? "");
    setNoteSpace(existing?.spaceComplexity ?? "");
    setNotePointers((existing?.commonPointers ?? []).join("\n"));
    setNotesSprintTarget(sprint);
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!notesSprintTarget) return;
    setSavingNote(true);
    try {
      const res = await fetch(`/api/plans/${props.plan.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noteId,
          sprintId: notesSprintTarget.id,
          title: noteTitle.trim() || `Sprint ${notesSprintTarget.sprintNo} Notes`,
          keyIdeas: noteKeyIdeas,
          approach: noteApproach,
          pseudocode: notePseudocode,
          timeComplexity: noteTime,
          spaceComplexity: noteSpace,
          commonPointers: notePointers
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Sprint notes saved");
      setNotesSprintTarget(null);
      router.refresh();
    } catch {
      toast.error("Could not save notes.");
    } finally {
      setSavingNote(false);
    }
  }

  async function handleToggleComplete(task: WorkspaceTask) {
    if (isPaused) {
      toast.error("Your plan is paused. Resume it to complete tasks.");
      return;
    }
    const nextStatus: TaskStatus =
      task.status === "completed" ? "not_started" : "completed";
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
      );
      toast.success(
        nextStatus === "completed" ? "Task completed" : "Task marked not started"
      );
      router.refresh();
    } else {
      toast.error("Could not update task.");
    }
  }

  async function handleToggleRevision(task: WorkspaceTask) {
    const nextVal = !task.isRevision;
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isRevision: nextVal }),
    });
    if (res.ok) {
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, isRevision: nextVal } : t))
      );
      toast.success(
        nextVal ? "Marked task for revision" : "Removed task from revision list"
      );
      router.refresh();
    }
  }

  async function handleSkipConfirm() {
    if (!skipTaskTarget) return;
    const res = await fetch(`/api/tasks/${skipTaskTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "skipped",
        skipReason: skipReason.trim() || "Skipped by learner",
      }),
    });
    if (res.ok) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === skipTaskTarget.id ? { ...t, status: "skipped" } : t
        )
      );
      toast.success("Task skipped");
      setSkipTaskTarget(null);
      setSkipReason("");
      router.refresh();
    } else {
      toast.error("Could not skip task.");
    }
  }

  async function handlePauseResume() {
    const action = isPaused ? "resume" : "pause";
    const res = await fetch(`/api/plans/${props.plan.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      toast.success(
        isPaused
          ? "Plan resumed — future dates shifted cleanly around your break"
          : "Plan paused — your progress is safely held"
      );
      router.refresh();
    } else {
      toast.error("Could not update plan.");
    }
  }

  async function handleCompleteSprintConfirm() {
    if (!completeSprintTarget) return;
    const res = await fetch(`/api/plans/${props.plan.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "complete_sprint",
        sprintId: completeSprintTarget.id,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      toast.success(
        data.movedToBacklogCount > 0
          ? `Sprint ${completeSprintTarget.sprintNo} completed (${data.movedToBacklogCount} pending tasks moved to backlog)`
          : `Sprint ${completeSprintTarget.sprintNo} completed!`
      );
      setCompleteSprintTarget(null);
      router.refresh();
    } else {
      toast.error("Could not complete sprint.");
    }
  }

  async function handleApplyCatchUp(strategy: CatchUpStrategy) {
    setCatchUpBusy(true);
    try {
      const res = await fetch(`/api/plans/${props.plan.id}/catch-up`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strategy }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Missed tasks recovered and schedule updated.");
      setShowCatchUpModal(false);
      router.refresh();
    } catch {
      toast.error("Could not apply catch-up strategy.");
    } finally {
      setCatchUpBusy(false);
    }
  }

  async function handlePreviewAdjust() {
    setAdjustBusy(true);
    try {
      const res = await fetch(`/api/plans/${props.plan.id}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "preview", availability: adjustAvail }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed");
      }
      const data = await res.json();
      setAdjustPreview(data.preview);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not preview adjustment.");
    } finally {
      setAdjustBusy(false);
    }
  }

  async function handleConfirmAdjust() {
    setAdjustBusy(true);
    try {
      const res = await fetch(`/api/plans/${props.plan.id}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "confirm", availability: adjustAvail }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Plan availability adjusted while preserving completed progress.");
      setShowAdjustModal(false);
      setAdjustPreview(null);
      router.refresh();
    } catch {
      toast.error("Could not apply adjustment.");
    } finally {
      setAdjustBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Plan Header */}
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/planly"
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Planly
            </Link>
            <span className="text-xs text-muted-foreground">/</span>
            <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
              {props.plan.displayName}
            </h1>
            {isPaused ? <Badge variant="secondary">Paused</Badge> : null}
          </div>
          <p className="text-xs text-muted-foreground">
            Currently on: Sprint {activeSprint?.sprintNo ?? 1} · Started{" "}
            {formatShortDate(props.plan.startDate)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={showRevisionOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setShowRevisionOnly((v) => !v)}
          >
            <Bookmark className="h-3.5 w-3.5" />
            Revision list ({revisionTasks.length})
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setAdjustAvail(props.plan.availability);
              setAdjustPreview(null);
              setShowAdjustModal(true);
            }}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Adjust plan
          </Button>
          {props.plan.status !== "completed" ? (
            <Button type="button" variant="outline" size="sm" onClick={handlePauseResume}>
              {isPaused ? (
                <>
                  <PlayCircle className="h-3.5 w-3.5 text-primary" />
                  Resume plan
                </>
              ) : (
                <>
                  <Coffee className="h-3.5 w-3.5" />
                  Take a break
                </>
              )}
            </Button>
          ) : null}
        </div>
      </div>

      {/* Paused Banner */}
      {isPaused ? (
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium">
              Taking a break — your progress is saved
            </p>
            <p className="text-xs text-muted-foreground">
              Resume anytime and Planly will shift your remaining schedule cleanly around the break.
            </p>
          </div>
          <Button type="button" size="sm" onClick={handlePauseResume}>
            Resume plan
          </Button>
        </div>
      ) : null}

      {/* Catch-up Recovery Banner */}
      {props.catchUp.required && !isPaused ? (
        <div className="flex flex-col gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-medium text-foreground">
                You missed {props.catchUp.missedDaysCount}{" "}
                {props.catchUp.missedDaysCount === 1 ? "day" : "days"} with{" "}
                {props.catchUp.pendingTasksCount} pending{" "}
                {props.catchUp.pendingTasksCount === 1 ? "task" : "tasks"} (
                {formatMinutes(props.catchUp.estimatedCatchUpMinutes)})
              </p>
              <p className="text-xs text-muted-foreground">
                Catch up today without overloading future study days.
              </p>
            </div>
          </div>
          <Button type="button" size="sm" onClick={() => setShowCatchUpModal(true)}>
            Catch-up options
          </Button>
        </div>
      ) : null}

      {/* Summary Metric Strip */}
      <div className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-xs text-muted-foreground">Time spent</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {formatMinutes(props.plan.totalActualMinutes)}
          </p>
          <p className="text-[11px] text-muted-foreground tabular-nums">
            of {formatMinutes(props.plan.totalEstMinutes)} planned
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-muted-foreground">Sprints completed</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {completedSprintsCount} of {props.sprints.length}
          </p>
          <p className="text-[11px] text-muted-foreground">weekly sprints</p>
        </div>
        <div className="p-4">
          <p className="text-xs text-muted-foreground">Est. completion</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">
            {formatShortDate(props.plan.currentCompletionDate)}
          </p>
          {props.plan.currentCompletionDate !== props.plan.initialCompletionDate ? (
            <p className="text-[11px] text-muted-foreground">
              Original: {formatShortDate(props.plan.initialCompletionDate)}
            </p>
          ) : (
            <p className="text-[11px] text-muted-foreground">On initial target</p>
          )}
        </div>
        <div className="p-4">
          <p className="text-xs text-muted-foreground">Overall progress</p>
          <p className="mt-1 text-lg font-semibold tabular-nums">{overallPercent}%</p>
          <Progress value={overallPercent} className="mt-2" />
        </div>
      </div>

      {/* Revision List View */}
      {showRevisionOnly ? (
        <Card>
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">
                Revision list ({revisionTasks.length})
              </h2>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowRevisionOnly(false)}
              >
                Back to sprints
              </Button>
            </div>
            {revisionTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No tasks marked for revision yet. Bookmark any task inside your sprints to revisit it here.
              </p>
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border">
                {revisionTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium">{t.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {t.subjectName} · {formatMinutes(t.estMinutes)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          dispatchStartTaskTimer({
                            planId: t.planId,
                            taskId: t.id,
                            subjectId: t.subjectId,
                            taskTitle: t.title,
                          })
                        }
                      >
                        <Play className="h-3 w-3" />
                        Revise
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => handleToggleRevision(t)}
                      >
                        <BookmarkCheck className="h-4 w-4 text-primary" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        /* Sprints Accordion */
        <Accordion
          type="multiple"
          defaultValue={activeSprint ? [`sprint-${activeSprint.id}`] : []}
          className="space-y-3"
        >
          {props.sprints.map((sp) => {
            const spDays = props.days.filter((d) => d.sprintId === sp.id);
            const spTasks = tasks.filter((t) => t.sprintId === sp.id);
            const spDone = spTasks.filter((t) => t.status === "completed").length;
            const spPct =
              spTasks.length > 0 ? Math.round((spDone / spTasks.length) * 100) : 0;

            return (
              <AccordionItem key={sp.id} value={`sprint-${sp.id}`}>
                <AccordionTrigger>
                  <div className="flex flex-1 flex-wrap items-center justify-between gap-2 pr-3">
                    <div className="flex items-center gap-2.5">
                      <Badge variant="outline">Sprint {sp.sprintNo}</Badge>
                      <span className="font-semibold text-sm sm:text-base">
                        {sp.title.replace(/^Sprint \d+\s*·\s*/, "")}
                      </span>
                      {sprintBadge(sp.status)}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
                      <span>
                        {spDone}/{spTasks.length} tasks ({spPct}%)
                      </span>
                      <span>Est. {formatMinutes(sp.totalEstMinutes)}</span>
                    </div>
                  </div>
                </AccordionTrigger>

                <AccordionContent className="space-y-4">
                  {/* Sprint Header Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3 text-xs">
                    <div className="space-y-0.5">
                      <p className="font-medium text-foreground">
                        {formatShortDate(sp.plannedStartDate)} –{" "}
                        {formatShortDate(sp.plannedEndDate)}
                      </p>
                      {sp.objectives.length > 0 ? (
                        <p className="text-muted-foreground">{sp.objectives[0]}</p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openNotesForSprint(sp)}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Study notes
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setPerfSprintTarget(sp)}
                      >
                        <BarChart2 className="h-3.5 w-3.5" />
                        Performance
                      </Button>
                      {sp.status === "active" || sp.status === "catch_up" ? (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => setCompleteSprintTarget(sp)}
                        >
                          Complete sprint
                        </Button>
                      ) : null}
                    </div>
                  </div>

                  {/* Days inside Sprint */}
                  <div className="space-y-2.5">
                    {spDays.map((day) => {
                      const dayTasks = spTasks
                        .filter((t) => t.dayId === day.id && t.status !== "backlog")
                        .sort((a, b) => Number(a.id) - Number(b.id));
                      const isToday = day.calendarDate === props.todayIso;

                      return (
                        <div
                          key={day.id}
                          className={cn(
                            "rounded-lg border p-3.5",
                            isToday
                              ? "border-primary/40 bg-primary/5"
                              : "border-border bg-background"
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold">
                                Day {day.sprintDayNo}
                              </span>
                              <span className="text-xs text-muted-foreground tabular-nums">
                                {formatShortDate(day.calendarDate)}
                              </span>
                              {isToday ? <Badge variant="default">Today</Badge> : null}
                              {day.isDayOff ? <Badge variant="outline">Day off</Badge> : null}
                              {day.isCatchUpDay ? (
                                <Badge variant="warning">Catch-up day</Badge>
                              ) : null}
                              {day.status === "missed" ? (
                                <Badge variant="destructive">Missed</Badge>
                              ) : null}
                            </div>
                            <span className="text-xs text-muted-foreground tabular-nums">
                              {day.isDayOff
                                ? "Rest & recovery"
                                : `Est. ${formatMinutes(day.estMinutes)}`}
                            </span>
                          </div>

                          {dayTasks.length > 0 ? (
                            <div className="mt-3 divide-y divide-border rounded-md border border-border bg-card">
                              {dayTasks.map((t) => {
                                const done = t.status === "completed";
                                const skipped = t.status === "skipped";
                                return (
                                  <div
                                    key={t.id}
                                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs sm:text-sm"
                                  >
                                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                      <button
                                        type="button"
                                        onClick={() => handleToggleComplete(t)}
                                        aria-label={
                                          done ? "Reopen task" : "Mark task complete"
                                        }
                                        className="shrink-0 text-muted-foreground hover:text-primary cursor-pointer"
                                      >
                                        {done ? (
                                          <CheckCircle2 className="h-4 w-4 text-primary" />
                                        ) : skipped ? (
                                          <XCircle className="h-4 w-4 text-muted-foreground" />
                                        ) : (
                                          <Circle className="h-4 w-4" />
                                        )}
                                      </button>
                                      <div className="min-w-0">
                                        <p
                                          className={cn(
                                            "truncate",
                                            done || skipped
                                              ? "line-through text-muted-foreground"
                                              : "font-medium"
                                          )}
                                        >
                                          {t.title}
                                        </p>
                                        <p className="text-[11px] text-muted-foreground">
                                          {t.subjectName} · {t.taskType} ·{" "}
                                          {formatMinutes(t.estMinutes)}
                                          {t.actualMinutes > 0
                                            ? ` (logged ${formatMinutes(t.actualMinutes)})`
                                            : ""}
                                          {t.isCarriedForward ? " · Carried" : ""}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-1 shrink-0">
                                      {!done && !skipped ? (
                                        <>
                                          <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            onClick={() =>
                                              dispatchStartTaskTimer({
                                                planId: t.planId,
                                                taskId: t.id,
                                                subjectId: t.subjectId,
                                                taskTitle: t.title,
                                              })
                                            }
                                            className="h-7 px-2 text-xs"
                                          >
                                            <Play className="h-3 w-3" />
                                            Timer
                                          </Button>
                                          <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => setSkipTaskTarget(t)}
                                            className="h-7 px-2 text-xs text-muted-foreground"
                                          >
                                            Skip
                                          </Button>
                                        </>
                                      ) : null}
                                      <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        title={
                                          t.isRevision
                                            ? "Remove from revision list"
                                            : "Mark for revision"
                                        }
                                        onClick={() => handleToggleRevision(t)}
                                        className="h-7 w-7"
                                      >
                                        {t.isRevision ? (
                                          <BookmarkCheck className="h-3.5 w-3.5 text-primary" />
                                        ) : (
                                          <Bookmark className="h-3.5 w-3.5 text-muted-foreground" />
                                        )}
                                      </Button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      )}

      {/* Catch-up Recovery Modal */}
      <Dialog open={showCatchUpModal} onOpenChange={setShowCatchUpModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Recover missed study tasks</DialogTitle>
            <DialogDescription>
              You missed {props.catchUp.missedDaysCount} day(s) with{" "}
              {props.catchUp.pendingTasksCount} incomplete tasks (
              {formatMinutes(props.catchUp.estimatedCatchUpMinutes)}). Choose a recovery strategy:
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2.5 py-2">
            <button
              type="button"
              disabled={catchUpBusy}
              onClick={() => handleApplyCatchUp("rebalance_remaining")}
              className="flex w-full items-start gap-3 rounded-lg border border-primary/40 bg-primary/5 p-3.5 text-left hover:bg-primary/10 cursor-pointer"
            >
              <Layers className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div>
                <p className="text-sm font-semibold">
                  Rebalance across upcoming days (Recommended)
                </p>
                <p className="text-xs text-muted-foreground">
                  Spreads pending tasks across future active days within a safe load cap while respecting your target deadline.
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={catchUpBusy}
              onClick={() => handleApplyCatchUp("add_catch_up_day")}
              className="flex w-full items-start gap-3 rounded-lg border border-border p-3.5 text-left hover:bg-muted/50 cursor-pointer"
            >
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-semibold">Add catch-up day</p>
                <p className="text-xs text-muted-foreground">
                  Inserts a dedicated catch-up day today and shifts later days forward in exact order.
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={catchUpBusy}
              onClick={() => handleApplyCatchUp("move_to_backlog")}
              className="flex w-full items-start gap-3 rounded-lg border border-border p-3.5 text-left hover:bg-muted/50 cursor-pointer"
            >
              <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-semibold">Move to backlog &amp; continue today</p>
                <p className="text-xs text-muted-foreground">
                  Keeps upcoming dates unchanged and archives overdue tasks into your backlog.
                </p>
              </div>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Adjust Plan Availability Modal */}
      <Dialog open={showAdjustModal} onOpenChange={setShowAdjustModal}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Adjust weekly availability</DialogTitle>
            <DialogDescription>
              Update your study hours per weekday. Completed tasks remain untouched; remaining tasks repack cleanly.
            </DialogDescription>
          </DialogHeader>

          <div className="divide-y divide-border rounded-lg border border-border">
            {WEEKDAYS.map((day) => {
              const hrs = Math.round((adjustAvail[day.key] ?? 0) / 60);
              return (
                <div
                  key={day.key}
                  className="flex items-center justify-between px-3.5 py-2 text-sm"
                >
                  <span>{day.label}</span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => {
                        setAdjustPreview(null);
                        setAdjustAvail((p) => ({
                          ...p,
                          [day.key]: Math.max(0, (p[day.key] ?? 0) - 60),
                        }));
                      }}
                    >
                      -
                    </Button>
                    <span className="w-14 text-center text-xs font-medium tabular-nums">
                      {hrs}h
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => {
                        setAdjustPreview(null);
                        setAdjustAvail((p) => ({
                          ...p,
                          [day.key]: Math.min(720, (p[day.key] ?? 0) + 60),
                        }));
                      }}
                    >
                      +
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          {adjustPreview ? (
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3.5 text-xs space-y-1">
              <p className="font-semibold text-foreground">Adjustment impact preview</p>
              <p className="text-muted-foreground">
                Completion date: {formatShortDate(adjustPreview.oldCompletionDate)} →{" "}
                <span className="font-semibold text-foreground">
                  {formatShortDate(adjustPreview.newCompletionDate)}
                </span>{" "}
                ({adjustPreview.daysDelta === 0
                  ? "no shift"
                  : adjustPreview.daysDelta > 0
                    ? `+${adjustPreview.daysDelta} days`
                    : `${adjustPreview.daysDelta} days earlier`}
                )
              </p>
              <p className="text-muted-foreground">
                Remaining workload: {adjustPreview.remainingTasksCount} tasks (
                {formatMinutes(adjustPreview.remainingMinutes)})
              </p>
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowAdjustModal(false)}
            >
              Cancel
            </Button>
            {!adjustPreview ? (
              <Button type="button" disabled={adjustBusy} onClick={handlePreviewAdjust}>
                {adjustBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Preview impact
              </Button>
            ) : (
              <Button type="button" disabled={adjustBusy} onClick={handleConfirmAdjust}>
                {adjustBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Confirm adjustment
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Complete Sprint Confirmation */}
      <Dialog
        open={Boolean(completeSprintTarget)}
        onOpenChange={(o) => !o && setCompleteSprintTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Finish Sprint {completeSprintTarget?.sprintNo}?
            </DialogTitle>
            <DialogDescription>
              {(() => {
                const pending = tasks.filter(
                  (t) =>
                    t.sprintId === completeSprintTarget?.id &&
                    (t.status === "not_started" || t.status === "in_progress")
                ).length;
                return pending > 0
                  ? `You have ${pending} pending task(s) in this sprint. Completing Sprint ${completeSprintTarget?.sprintNo} moves them to backlog and unlocks the next sprint.`
                  : `All tasks in Sprint ${completeSprintTarget?.sprintNo} are finished. Complete this sprint to unlock the next sprint.`;
              })()}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCompleteSprintTarget(null)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleCompleteSprintConfirm}>
              Complete sprint
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sprint Performance Chart Modal */}
      <Dialog
        open={Boolean(perfSprintTarget)}
        onOpenChange={(o) => !o && setPerfSprintTarget(null)}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              Sprint {perfSprintTarget?.sprintNo} Performance
            </DialogTitle>
            <DialogDescription>
              Planned vs. actual study minutes across each day in this sprint.
            </DialogDescription>
          </DialogHeader>
          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={props.days
                  .filter((d) => d.sprintId === perfSprintTarget?.id)
                  .map((d) => ({
                    day: `Day ${d.sprintDayNo}`,
                    Planned: d.estMinutes,
                    Actual: d.actualMinutes,
                  }))}
              >
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="day" fontSize={12} />
                <YAxis fontSize={12} unit="m" />
                <RechartsTooltip />
                <Bar dataKey="Planned" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Actual" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </DialogContent>
      </Dialog>

      {/* Sprint Notes Modal */}
      <Dialog
        open={Boolean(notesSprintTarget)}
        onOpenChange={(o) => !o && setNotesSprintTarget(null)}
      >
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Sprint {notesSprintTarget?.sprintNo} Study Notes
            </DialogTitle>
            <DialogDescription>
              Capture key ideas, approaches, pseudocode, complexity, and common pointers for fast revision.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveNote} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="note-title">Title</Label>
              <Input
                id="note-title"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="note-ideas">Key ideas</Label>
              <Textarea
                id="note-ideas"
                value={noteKeyIdeas}
                onChange={(e) => setNoteKeyIdeas(e.target.value)}
                placeholder="Enter key ideas..."
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="note-approach">Approach</Label>
              <Textarea
                id="note-approach"
                value={noteApproach}
                onChange={(e) => setNoteApproach(e.target.value)}
                placeholder="Enter approach..."
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="note-pseudo">Pseudocode</Label>
              <Textarea
                id="note-pseudo"
                value={notePseudocode}
                onChange={(e) => setNotePseudocode(e.target.value)}
                placeholder="Enter pseudocode..."
                className="font-mono text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="note-time">Time complexity</Label>
                <Input
                  id="note-time"
                  value={noteTime}
                  onChange={(e) => setNoteTime(e.target.value)}
                  placeholder="e.g. O(N)"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="note-space">Space complexity</Label>
                <Input
                  id="note-space"
                  value={noteSpace}
                  onChange={(e) => setNoteSpace(e.target.value)}
                  placeholder="e.g. O(1)"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="note-pointers">Common pointers (one per line)</Label>
              <Textarea
                id="note-pointers"
                value={notePointers}
                onChange={(e) => setNotePointers(e.target.value)}
                placeholder="Check integer overflow on prefix sums..."
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setNotesSprintTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingNote}>
                {savingNote ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save notes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Skip Task Reason Modal */}
      <Dialog
        open={Boolean(skipTaskTarget)}
        onOpenChange={(o) => !o && setSkipTaskTarget(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Skip task</DialogTitle>
            <DialogDescription>
              Optionally note why you&apos;re skipping &ldquo;{skipTaskTarget?.title}&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={skipReason}
            onChange={(e) => setSkipReason(e.target.value)}
            placeholder="e.g. Already mastered this pattern"
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSkipTaskTarget(null)}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleSkipConfirm}>
              Confirm skip
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
