"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Flag,
  Play,
  Plus,
  Target,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { dispatchStartTaskTimer } from "@/components/timer/study-timer-bar";
import { formatMinutes, formatShortDate } from "@/lib/utils";
import { toast } from "sonner";

interface DashboardTask {
  id: number;
  planId: number;
  subjectId: number | null;
  title: string;
  taskType: string;
  status: string;
  estMinutes: number;
  actualMinutes: number;
}

interface DashboardProps {
  greetingName: string;
  todayIso: string;
  activePlan: {
    id: number;
    slug: string;
    displayName: string;
    role: string | null;
    interviewTarget: string | null;
    status: string;
    currentCompletionDate: string;
  } | null;
  currentSprint: {
    id: number;
    sprintNo: number;
    title: string;
    plannedStartDate: string;
    plannedEndDate: string;
    totalEstMinutes: number;
    totalActualMinutes: number;
  } | null;
  todayTasks: DashboardTask[];
  todayCompletionPercent: number;
  overallProgressPercent: number;
  overallCompletedTasks: number;
  overallTotalTasks: number;
  overdueCount: number;
  streakDays: number;
  totalStudyMinutes: number;
  upcomingMilestones: Array<{
    id: number;
    title: string;
    targetDate: string;
  }>;
  recentPractice: Array<{
    id: number;
    problemTitle: string;
    difficulty: string;
    isCorrect: boolean;
    durationMinutes: number;
  }>;
}

function getGreetingPrefix() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function DashboardClient(props: DashboardProps) {
  const router = useRouter();
  const [tasks, setTasks] = React.useState(props.todayTasks);
  const [busyTaskId, setBusyTaskId] = React.useState<number | null>(null);
  const [greetingPrefix, setGreetingPrefix] = React.useState("Welcome back");

  React.useEffect(() => {
    setGreetingPrefix(getGreetingPrefix());
  }, []);

  React.useEffect(() => {
    setTasks(props.todayTasks);
  }, [props.todayTasks]);

  React.useEffect(() => {
    const refresh = () => router.refresh();
    window.addEventListener("planly:progress-changed", refresh);
    return () => window.removeEventListener("planly:progress-changed", refresh);
  }, [router]);

  const completedToday = tasks.filter((t) => t.status === "completed").length;
  const remainingToday = tasks.filter(
    (t) => t.status === "not_started" || t.status === "in_progress"
  ).length;
  const liveTodayPercent =
    tasks.length > 0 ? Math.round((completedToday / tasks.length) * 100) : 0;

  async function toggleTaskComplete(task: DashboardTask) {
    setBusyTaskId(task.id);
    const nextStatus = task.status === "completed" ? "not_started" : "completed";
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) throw new Error("Failed");
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
      );
      toast.success(
        nextStatus === "completed" ? "Task marked complete" : "Task reopened"
      );
      router.refresh();
    } catch {
      toast.error("Could not update task.");
    } finally {
      setBusyTaskId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Greeting & Goal Header */}
      <div className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {greetingPrefix}, {props.greetingName}
          </h1>
          <p className="text-sm text-muted-foreground">
            {props.activePlan ? (
              <>
                Active roadmap:{" "}
                <span className="font-medium text-foreground">
                  {props.activePlan.displayName}
                </span>{" "}
                · Target completion {formatShortDate(props.activePlan.currentCompletionDate)}
              </>
            ) : (
              "Create a personalized preparation roadmap to structure your daily study."
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/practice">
              <Plus className="h-3.5 w-3.5" />
              Log practice
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href="/planner">
              <CalendarDays className="h-3.5 w-3.5" />
              Daily planner
            </Link>
          </Button>
          {props.activePlan ? (
            <Button asChild size="sm">
              <Link href={`/planly/${props.activePlan.slug}`}>
                Open roadmap
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          ) : (
            <Button asChild size="sm">
              <Link href="/planly/draft">
                Create plan
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Overdue Alert */}
      {props.overdueCount > 0 && props.activePlan ? (
        <div className="flex flex-col gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-medium text-foreground">
                You have {props.overdueCount} overdue{" "}
                {props.overdueCount === 1 ? "task" : "tasks"} from earlier study days
              </p>
              <p className="text-xs text-muted-foreground">
                Review and recover them without overloading tomorrow&apos;s schedule.
              </p>
            </div>
          </div>
          <Button asChild size="sm" variant="outline">
            <Link href={`/planly/${props.activePlan.slug}?catchup=1`}>
              Recover missed tasks
            </Link>
          </Button>
        </div>
      ) : null}

      {/* Top Metrics Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Today&apos;s completion</p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-semibold tabular-nums">
                {liveTodayPercent}%
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {remainingToday} remaining
              </span>
            </div>
            <Progress value={liveTodayPercent} className="mt-2.5" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Overall roadmap</p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-semibold tabular-nums">
                {props.overallProgressPercent}%
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {props.overallCompletedTasks}/{props.overallTotalTasks} tasks
              </span>
            </div>
            <Progress value={props.overallProgressPercent} className="mt-2.5" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Study streak</p>
            <div className="mt-2 flex items-center gap-2">
              <Flame className="h-5 w-5 text-amber-500" />
              <span className="text-2xl font-semibold tabular-nums">
                {props.streakDays} {props.streakDays === 1 ? "day" : "days"}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Calculated from completed tasks &amp; timed sessions
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total time tracked</p>
            <div className="mt-2 flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              <span className="text-2xl font-semibold tabular-nums">
                {formatMinutes(props.totalStudyMinutes)}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Active study timer minutes logged
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Split */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Today's Schedule */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-base">Today&apos;s study schedule</CardTitle>
              <p className="text-xs text-muted-foreground">
                {formatShortDate(props.todayIso)}
              </p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/planner">Full planner</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {!props.activePlan ? (
              <EmptyState
                icon={Target}
                title="No active study plan"
                description="Complete the 5-step Planly onboarding to generate your daily tasks."
                action={
                  <Button asChild size="sm">
                    <Link href="/planly/draft">Create my plan</Link>
                  </Button>
                }
              />
            ) : tasks.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No tasks scheduled for today"
                description="Today is a rest day or all scheduled tasks are finished. Add a personal task or check your sprint schedule."
                action={
                  <Button asChild size="sm" variant="outline">
                    <Link href="/planner">Open planner</Link>
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border">
                {tasks.map((task) => {
                  const done = task.status === "completed";
                  return (
                    <div
                      key={task.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <button
                          type="button"
                          disabled={busyTaskId === task.id}
                          onClick={() => toggleTaskComplete(task)}
                          aria-label={done ? "Mark incomplete" : "Mark complete"}
                          className="shrink-0 text-muted-foreground hover:text-primary cursor-pointer"
                        >
                          {done ? (
                            <CheckCircle2 className="h-4 w-4 text-primary" />
                          ) : (
                            <Circle className="h-4 w-4" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm ${
                              done ? "line-through text-muted-foreground" : "font-medium"
                            }`}
                          >
                            {task.title}
                          </p>
                          <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                            <span className="capitalize">{task.taskType}</span>
                            <span>·</span>
                            <span className="tabular-nums">
                              Est. {formatMinutes(task.estMinutes)}
                            </span>
                            {task.actualMinutes > 0 ? (
                              <>
                                <span>·</span>
                                <span className="tabular-nums">
                                  Logged {formatMinutes(task.actualMinutes)}
                                </span>
                              </>
                            ) : null}
                          </div>
                        </div>
                      </div>

                      {!done ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            dispatchStartTaskTimer({
                              planId: task.planId,
                              taskId: task.id,
                              subjectId: task.subjectId,
                              taskTitle: task.title,
                            })
                          }
                        >
                          <Play className="h-3 w-3" />
                          Start
                        </Button>
                      ) : (
                        <Badge variant="success">Done</Badge>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Current Sprint, Milestones & Recent Practice */}
        <div className="space-y-6 lg:col-span-5">
          {props.currentSprint && props.activePlan ? (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Current weekly sprint</CardTitle>
                  <Badge variant="default">Sprint {props.currentSprint.sprintNo}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="font-medium">{props.currentSprint.title}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {formatShortDate(props.currentSprint.plannedStartDate)} –{" "}
                  {formatShortDate(props.currentSprint.plannedEndDate)} ·{" "}
                  {formatMinutes(props.currentSprint.totalActualMinutes)} /{" "}
                  {formatMinutes(props.currentSprint.totalEstMinutes)}
                </p>
                <Button asChild size="sm" variant="outline" className="w-full">
                  <Link href={`/planly/${props.activePlan.slug}`}>
                    Inspect sprint tasks
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Flag className="h-4 w-4 text-primary" />
                Upcoming milestones
              </CardTitle>
            </CardHeader>
            <CardContent>
              {props.upcomingMilestones.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No upcoming milestones yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {props.upcomingMilestones.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate font-medium">{m.title}</span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {formatShortDate(m.targetDate)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="h-4 w-4 text-primary" />
                Recent practice
              </CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/practice">View all</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {props.recentPractice.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Log problems you solve in Practice to track accuracy and speed.
                </p>
              ) : (
                <div className="space-y-2">
                  {props.recentPractice.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate font-medium">{p.problemTitle}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge variant={p.isCorrect ? "success" : "warning"}>
                          {p.isCorrect ? "Solved" : "Review"}
                        </Badge>
                        <span className="tabular-nums text-muted-foreground">
                          {p.durationMinutes}m
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
