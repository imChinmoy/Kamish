"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Coffee,
  Edit3,
  PauseCircle,
  PlayCircle,
  Target,
  Trash2,
} from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatMinutes, formatShortDate } from "@/lib/utils";
import { toast } from "sonner";
import type { PlanHealth, PlanStatus } from "@/types/planly";

export interface PlanSummaryItem {
  id: number;
  slug: string;
  displayName: string;
  role: string | null;
  interviewTarget: string | null;
  status: PlanStatus;
  health: PlanHealth;
  startDate: string;
  currentCompletionDate: string;
  totalEstMinutes: number;
  totalActualMinutes: number;
  stats: {
    totalTasks: number;
    completedTasks: number;
    totalSprints: number;
    completedSprints: number;
    currentSprintNo: number;
    percentCompleted: number;
  };
}

function healthBadge(health: PlanHealth) {
  switch (health) {
    case "on_track":
      return <Badge variant="success">On track</Badge>;
    case "slightly_behind":
      return <Badge variant="warning">Slightly behind</Badge>;
    case "needs_attention":
      return <Badge variant="destructive">Needs catch-up</Badge>;
    case "overloaded":
      return <Badge variant="warning">Tight deadline</Badge>;
  }
}

export function PlanlyHomeClient({ initialPlans }: { initialPlans: PlanSummaryItem[] }) {
  const router = useRouter();
  const [plans, setPlans] = React.useState(initialPlans);
  const [renameTarget, setRenameTarget] = React.useState<PlanSummaryItem | null>(null);
  const [renameValue, setRenameValue] = React.useState("");
  const [deleteTarget, setDeleteTarget] = React.useState<PlanSummaryItem | null>(null);
  const [busyId, setBusyId] = React.useState<number | null>(null);

  const activePlans = plans.filter((p) => p.status !== "completed" && p.status !== "dropped");
  const completedPlans = plans.filter((p) => p.status === "completed");

  async function handlePauseResume(plan: PlanSummaryItem) {
    setBusyId(plan.id);
    const action = plan.status === "paused" ? "resume" : "pause";
    try {
      const res = await fetch(`/api/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) throw new Error("Failed");
      const { plan: updated } = await res.json();
      setPlans((prev) =>
        prev.map((p) => (p.id === plan.id ? { ...p, status: updated.status } : p))
      );
      toast.success(action === "pause" ? "Plan paused" : "Plan resumed");
      router.refresh();
    } catch {
      toast.error("Could not update plan status.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRenameSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!renameTarget || !renameValue.trim()) return;
    setBusyId(renameTarget.id);
    try {
      const res = await fetch(`/api/plans/${renameTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "rename", displayName: renameValue.trim() }),
      });
      if (!res.ok) throw new Error("Failed");
      setPlans((prev) =>
        prev.map((p) =>
          p.id === renameTarget.id ? { ...p, displayName: renameValue.trim() } : p
        )
      );
      toast.success("Plan renamed");
      setRenameTarget(null);
      router.refresh();
    } catch {
      toast.error("Could not rename plan.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteConfirm() {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      const res = await fetch(`/api/plans/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
      setPlans((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      toast.success("Plan deleted");
      setDeleteTarget(null);
      router.refresh();
    } catch {
      toast.error("Could not delete plan.");
    } finally {
      setBusyId(null);
    }
  }

  function renderPlanCard(plan: PlanSummaryItem) {
    const isPaused = plan.status === "paused";
    return (
      <Card key={plan.id} className="flex flex-col justify-between">
        <CardHeader className="space-y-2 pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <CardTitle className="truncate text-base">{plan.displayName}</CardTitle>
              <p className="text-xs text-muted-foreground">
                {plan.role ?? "Preparation Plan"}
                {plan.interviewTarget ? ` · ${plan.interviewTarget}` : ""}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isPaused ? <Badge variant="secondary">Paused</Badge> : healthBadge(plan.health)}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                Sprint {plan.stats.currentSprintNo} of {plan.stats.totalSprints}
              </span>
              <span className="font-medium tabular-nums">
                {plan.stats.percentCompleted}% ({plan.stats.completedTasks}/{plan.stats.totalTasks} tasks)
              </span>
            </div>
            <Progress value={plan.stats.percentCompleted} />
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-md border border-border bg-muted/30 p-3 text-xs">
            <div className="space-y-0.5">
              <p className="flex items-center gap-1 text-muted-foreground">
                <Clock className="h-3.5 w-3.5" />
                Time logged
              </p>
              <p className="font-medium tabular-nums">
                {formatMinutes(plan.totalActualMinutes)} / {formatMinutes(plan.totalEstMinutes)}
              </p>
            </div>
            <div className="space-y-0.5">
              <p className="flex items-center gap-1 text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" />
                Est. completion
              </p>
              <p className="font-medium tabular-nums">
                {formatShortDate(plan.currentCompletionDate)}
              </p>
            </div>
          </div>
        </CardContent>

        <CardFooter className="flex items-center justify-between gap-2 border-t border-border pt-4">
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Rename plan"
              onClick={() => {
                setRenameTarget(plan);
                setRenameValue(plan.displayName);
              }}
              className="h-8 w-8 text-muted-foreground"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </Button>
            {plan.status !== "completed" ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={busyId === plan.id}
                title={isPaused ? "Resume plan" : "Take a break (pause)"}
                onClick={() => handlePauseResume(plan)}
                className="h-8 w-8 text-muted-foreground"
              >
                {isPaused ? (
                  <PlayCircle className="h-3.5 w-3.5 text-primary" />
                ) : (
                  <PauseCircle className="h-3.5 w-3.5" />
                )}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Delete plan"
              onClick={() => setDeleteTarget(plan)}
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>

          <Button asChild size="sm">
            <Link href={`/planly/${plan.slug}`}>
              {isPaused ? (
                <>
                  <Coffee className="h-3.5 w-3.5" />
                  View paused plan
                </>
              ) : (
                <>
                  Open plan
                  <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </Link>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  return (
    <>
      <Tabs defaultValue="active">
        <TabsList>
          <TabsTrigger value="active">Active ({activePlans.length})</TabsTrigger>
          <TabsTrigger value="completed">Completed ({completedPlans.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="active">
          {activePlans.length === 0 ? (
            <EmptyState
              icon={Target}
              title="No active plans yet"
              description="Start a new preparation roadmap tailored to your role, subjects, and weekly hours."
              action={
                <Button asChild>
                  <Link href="/planly/draft">Create my plan</Link>
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">{activePlans.map(renderPlanCard)}</div>
          )}
        </TabsContent>

        <TabsContent value="completed">
          {completedPlans.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No completed plans yet"
              description="Finish all sprints in a study plan to celebrate your milestone here."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">{completedPlans.map(renderPlanCard)}</div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={Boolean(renameTarget)} onOpenChange={(o) => !o && setRenameTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename plan</DialogTitle>
            <DialogDescription>
              Give your roadmap a clear name. Your progress stays unchanged.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRenameSubmit} className="space-y-4">
            <Input
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              maxLength={60}
              placeholder="e.g. FAANG 8-Week Prep"
              autoFocus
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setRenameTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!renameValue.trim() || busyId === renameTarget?.id}>
                Save name
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this plan permanently?</DialogTitle>
            <DialogDescription>
              This cannot be undone. All sprints, daily tasks, and notes for{" "}
              <span className="font-medium text-foreground">{deleteTarget?.displayName}</span>{" "}
              will be removed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busyId === deleteTarget?.id}
              onClick={handleDeleteConfirm}
            >
              Delete permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
