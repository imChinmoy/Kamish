"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Edit2,
  Play,
  Plus,
  Target,
  XCircle,
} from "lucide-react";
import { cn, formatMinutes, formatShortDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import type { TaskPriority, TaskStatus, TaskType } from "@/types/planly";

interface PlannerDay {
  id: number;
  planId: number;
  sprintId: number;
  planDayNo: number;
  sprintDayNo: number;
  calendarDate: string;
  status: string;
  purpose: string | null;
  availableMinutes: number;
  estMinutes: number;
  actualMinutes: number;
  isDayOff: boolean;
}

interface PlannerTask {
  id: number;
  planId: number;
  sprintId: number;
  dayId: number;
  subjectId: number | null;
  subjectName: string;
  title: string;
  description: string | null;
  taskType: TaskType;
  difficulty: string;
  status: TaskStatus;
  priority: TaskPriority;
  estMinutes: number;
  actualMinutes: number;
  rank: number;
  notes: string | null;
  isRevision: boolean;
}

interface DailyPlannerProps {
  planId: number | null;
  planName: string | null;
  todayIso: string;
  days: PlannerDay[];
  tasks: PlannerTask[];
  subjects: Array<{ id: number; name: string }>;
}

export function DailyPlannerClient(props: DailyPlannerProps) {
  const router = useRouter();
  const initialDay =
    props.days.find((d) => d.calendarDate === props.todayIso) ??
    props.days[0] ??
    null;

  const [selectedDayId, setSelectedDayId] = React.useState<number | null>(
    initialDay?.id ?? null
  );
  const [tasks, setTasks] = React.useState<PlannerTask[]>(props.tasks);

  // Add task dialog
  const [showAddDialog, setShowAddDialog] = React.useState(false);
  const [newTitle, setNewTitle] = React.useState("");
  const [newType, setNewType] = React.useState<TaskType>("personal");
  const [newPriority, setNewPriority] = React.useState<TaskPriority>("medium");
  const [newEstMinutes, setNewEstMinutes] = React.useState(30);
  const [newSubjectId, setNewSubjectId] = React.useState<string>("none");
  const [newDesc, setNewDesc] = React.useState("");

  // Edit / Reschedule task dialog
  const [editTarget, setEditTarget] = React.useState<PlannerTask | null>(null);
  const [editTitle, setEditTitle] = React.useState("");
  const [editEst, setEditEst] = React.useState(30);
  const [editActual, setEditActual] = React.useState(0);
  const [editPriority, setEditPriority] = React.useState<TaskPriority>("medium");
  const [editNotes, setEditNotes] = React.useState("");
  const [editTargetDayId, setEditTargetDayId] = React.useState<string>("");

  // Skip dialog
  const [skipTarget, setSkipTarget] = React.useState<PlannerTask | null>(null);
  const [skipReason, setSkipReason] = React.useState("");

  React.useEffect(() => {
    setTasks(props.tasks);
  }, [props.tasks]);

  React.useEffect(() => {
    const refresh = () => router.refresh();
    window.addEventListener("planly:progress-changed", refresh);
    return () => window.removeEventListener("planly:progress-changed", refresh);
  }, [router]);

  if (!props.planId || props.days.length === 0) {
    return (
      <EmptyState
        icon={Target}
        title="No study plan to schedule yet"
        description="Complete onboarding first to populate your daily study planner."
        action={
          <Button asChild>
            <Link href="/planly/draft">Create my plan</Link>
          </Button>
        }
      />
    );
  }

  const dayIndex = props.days.findIndex((d) => d.id === selectedDayId);
  const currentDay = props.days[dayIndex >= 0 ? dayIndex : 0];
  const dayTasks = tasks
    .filter((t) => t.dayId === currentDay.id && t.status !== "backlog")
    .sort((a, b) => a.rank - b.rank || a.id - b.id);

  const backlogTasks = tasks.filter((t) => t.status === "backlog");

  async function handleToggleComplete(task: PlannerTask) {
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
        nextStatus === "completed" ? "Task completed" : "Task reopened"
      );
      router.refresh();
    } else {
      toast.error("Could not update task.");
    }
  }

  async function handleMoveRank(index: number, direction: -1 | 1) {
    const swapIdx = index + direction;
    if (swapIdx < 0 || swapIdx >= dayTasks.length) return;
    const reordered = [...dayTasks];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(swapIdx, 0, moved);

    const updatedRanks = new Map(reordered.map((t, idx) => [t.id, idx + 1]));
    setTasks((prev) =>
      prev.map((t) =>
        updatedRanks.has(t.id) ? { ...t, rank: updatedRanks.get(t.id)! } : t
      )
    );

    const res = await fetch(`/api/days/${currentDay.id}/reorder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedTaskIds: reordered.map((t) => t.id) }),
    });
    if (!res.ok) {
      toast.error("Failed to save task order.");
      router.refresh();
    }
  }

  async function handleCreatePersonalTask(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || !props.planId) return;
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        planId: props.planId,
        dayId: currentDay.id,
        subjectId: newSubjectId === "none" ? null : Number(newSubjectId),
        title: newTitle.trim(),
        description: newDesc.trim() || undefined,
        taskType: newType,
        priority: newPriority,
        estMinutes: Number(newEstMinutes) || 30,
      }),
    });
    if (res.ok) {
      toast.success("Task added to schedule");
      setShowAddDialog(false);
      setNewTitle("");
      setNewDesc("");
      router.refresh();
    } else {
      toast.error("Could not add task.");
    }
  }

  function openEditDialog(task: PlannerTask) {
    setEditTarget(task);
    setEditTitle(task.title);
    setEditEst(task.estMinutes);
    setEditActual(task.actualMinutes);
    setEditPriority(task.priority);
    setEditNotes(task.notes ?? "");
    setEditTargetDayId(String(task.dayId));
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    const targetDayNum = Number(editTargetDayId);
    const res = await fetch(`/api/tasks/${editTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle.trim(),
        estMinutes: Number(editEst) || 30,
        actualMinutes: Number(editActual) || 0,
        priority: editPriority,
        notes: editNotes,
        ...(targetDayNum && targetDayNum !== editTarget.dayId
          ? { targetDayId: targetDayNum }
          : {}),
      }),
    });
    if (res.ok) {
      toast.success("Task updated");
      setEditTarget(null);
      router.refresh();
    } else {
      toast.error("Could not update task.");
    }
  }

  async function handleSkipConfirm() {
    if (!skipTarget) return;
    const res = await fetch(`/api/tasks/${skipTarget.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: "skipped",
        skipReason: skipReason.trim() || "Skipped",
      }),
    });
    if (res.ok) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === skipTarget.id ? { ...t, status: "skipped" } : t
        )
      );
      toast.success("Task skipped");
      setSkipTarget(null);
      setSkipReason("");
      router.refresh();
    }
  }

  async function handleAssignBacklogToCurrentDay(task: PlannerTask) {
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetDayId: currentDay.id }),
    });
    if (res.ok) {
      toast.success(`Moved "${task.title}" to Day ${currentDay.planDayNo}`);
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      {/* Day Navigation Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={dayIndex <= 0}
            onClick={() => setSelectedDayId(props.days[dayIndex - 1].id)}
            aria-label="Previous day"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <Select
            value={String(currentDay.id)}
            onValueChange={(v) => setSelectedDayId(Number(v))}
          >
            <SelectTrigger className="w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {props.days.map((d) => (
                <SelectItem key={d.id} value={String(d.id)}>
                  Day {d.planDayNo} · {formatShortDate(d.calendarDate)}
                  {d.calendarDate === props.todayIso ? " (Today)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={dayIndex >= props.days.length - 1}
            onClick={() => setSelectedDayId(props.days[dayIndex + 1].id)}
            aria-label="Next day"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="tabular-nums">
            {currentDay.isDayOff
              ? "Rest day"
              : `${formatMinutes(
                  dayTasks.reduce((s, t) => s + t.estMinutes, 0)
                )} / ${formatMinutes(currentDay.availableMinutes)} capacity`}
          </Badge>
          <Button type="button" size="sm" onClick={() => setShowAddDialog(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add task / revision
          </Button>
        </div>
      </div>

      {/* Main Grid: Timeline + Backlog */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">
                Day {currentDay.planDayNo} · {formatShortDate(currentDay.calendarDate)}
              </CardTitle>
              {currentDay.purpose ? (
                <span className="text-xs text-muted-foreground">{currentDay.purpose}</span>
              ) : null}
            </div>
          </CardHeader>
          <CardContent>
            {dayTasks.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title={
                  currentDay.isDayOff ? "Scheduled rest day" : "No tasks on this day"
                }
                description="Add a personal study task, schedule a revision session, or pull an item from your backlog."
                action={
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowAddDialog(true)}
                  >
                    Add task
                  </Button>
                }
              />
            ) : (
              <div className="space-y-2.5">
                {dayTasks.map((t, idx) => {
                  const done = t.status === "completed";
                  const skipped = t.status === "skipped";
                  return (
                    <div
                      key={t.id}
                      className="flex flex-col gap-3 rounded-lg border border-border bg-background p-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <button
                          type="button"
                          onClick={() => handleToggleComplete(t)}
                          className="mt-0.5 shrink-0 text-muted-foreground hover:text-primary cursor-pointer"
                          aria-label={done ? "Reopen task" : "Complete task"}
                        >
                          {done ? (
                            <CheckCircle2 className="h-4 w-4 text-primary" />
                          ) : skipped ? (
                            <XCircle className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <Circle className="h-4 w-4" />
                          )}
                        </button>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p
                              className={cn(
                                "text-sm",
                                done || skipped
                                  ? "line-through text-muted-foreground"
                                  : "font-medium"
                              )}
                            >
                              {t.title}
                            </p>
                            <Badge variant="outline" className="text-[10px] capitalize">
                              {t.taskType}
                            </Badge>
                            <Badge
                              variant={
                                t.priority === "high"
                                  ? "destructive"
                                  : t.priority === "medium"
                                    ? "secondary"
                                    : "outline"
                              }
                              className="text-[10px] capitalize"
                            >
                              {t.priority}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {t.subjectName} · Est. {formatMinutes(t.estMinutes)}
                            {t.actualMinutes > 0
                              ? ` · Logged ${formatMinutes(t.actualMinutes)}`
                              : ""}
                          </p>
                          {t.notes ? (
                            <p className="text-xs text-muted-foreground italic">
                              Note: {t.notes}
                            </p>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          disabled={idx === 0}
                          onClick={() => handleMoveRank(idx, -1)}
                          title="Move up"
                          className="h-7 w-7"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          disabled={idx === dayTasks.length - 1}
                          onClick={() => handleMoveRank(idx, 1)}
                          title="Move down"
                          className="h-7 w-7"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => openEditDialog(t)}
                          title="Edit or reschedule"
                          className="h-7 w-7"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        {!done && !skipped ? (
                          <>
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
                              className="h-7 px-2 text-xs"
                            >
                              <Play className="h-3 w-3" />
                              Start
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => setSkipTarget(t)}
                              className="h-7 px-2 text-xs text-muted-foreground"
                            >
                              Skip
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Backlog Sidebar */}
        <Card className="lg:col-span-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Backlog ({backlogTasks.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            {backlogTasks.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No backlog tasks. Unfinished sprint tasks or deferred items appear here for rescheduling.
              </p>
            ) : (
              <div className="space-y-2">
                {backlogTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-border p-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{t.title}</p>
                      <p className="text-muted-foreground">
                        {t.subjectName} · {formatMinutes(t.estMinutes)}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleAssignBacklogToCurrentDay(t)}
                      className="h-7 shrink-0 px-2 text-xs"
                    >
                      Schedule
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add Personal / Revision Task Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add task to Day {currentDay.planDayNo}</DialogTitle>
            <DialogDescription>
              Schedule a personal study task or targeted revision session.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePersonalTask} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="new-title">Title</Label>
              <Input
                id="new-title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Revise monotonic stack edge cases"
                required
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label>Type</Label>
                <Select
                  value={newType}
                  onValueChange={(v) => setNewType(v as TaskType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="personal">Personal</SelectItem>
                    <SelectItem value="revision">Revision</SelectItem>
                    <SelectItem value="practice">Practice</SelectItem>
                    <SelectItem value="theory">Theory</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Priority</Label>
                <Select
                  value={newPriority}
                  onValueChange={(v) => setNewPriority(v as TaskPriority)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-est">Est. mins</Label>
                <Input
                  id="new-est"
                  type="number"
                  min={5}
                  max={360}
                  value={newEstMinutes}
                  onChange={(e) => setNewEstMinutes(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Subject (optional)</Label>
              <Select value={newSubjectId} onValueChange={setNewSubjectId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">General / Personal</SelectItem>
                  {props.subjects.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="new-desc">Notes (optional)</Label>
              <Textarea
                id="new-desc"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Goals or links..."
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAddDialog(false)}
              >
                Cancel
              </Button>
              <Button type="submit">Add task</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit / Reschedule Task Dialog */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(o) => !o && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit or reschedule task</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="edit-title">Title</Label>
              <Input
                id="edit-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label htmlFor="edit-est">Est. mins</Label>
                <Input
                  id="edit-est"
                  type="number"
                  min={5}
                  max={480}
                  value={editEst}
                  onChange={(e) => setEditEst(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="edit-act">Actual mins</Label>
                <Input
                  id="edit-act"
                  type="number"
                  min={0}
                  max={1440}
                  value={editActual}
                  onChange={(e) => setEditActual(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <Label>Priority</Label>
                <Select
                  value={editPriority}
                  onValueChange={(v) => setEditPriority(v as TaskPriority)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label>Scheduled day</Label>
              <Select value={editTargetDayId} onValueChange={setEditTargetDayId}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {props.days.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      Day {d.planDayNo} · {formatShortDate(d.calendarDate)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="edit-notes">Task notes</Label>
              <Textarea
                id="edit-notes"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit">Save changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Skip Reason Dialog */}
      <Dialog open={Boolean(skipTarget)} onOpenChange={(o) => !o && setSkipTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Skip task</DialogTitle>
            <DialogDescription>
              Provide a reason for skipping &ldquo;{skipTarget?.title}&rdquo;.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={skipReason}
            onChange={(e) => setSkipReason(e.target.value)}
            placeholder="Reason..."
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSkipTarget(null)}>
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
