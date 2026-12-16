"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { formatSecondsClock } from "@/lib/utils";

interface AnalyticsClientProps {
  overallCompletionPercent: number;
  completedTasks: number;
  totalTasks: number;
  skippedTasks: number;
  missedDaysCount: number;
  backlogTasksCount: number;
  totalTimerHours: number;
  subjectBreakdown: Array<{
    subjectId: number;
    subjectName: string;
    totalTasks: number;
    completedTasks: number;
    completionPercent: number;
    estHours: number;
    actualHours: number;
  }>;
  weeklyPerformance: Array<{
    sprintLabel: string;
    plannedHours: number;
    actualHours: number;
    completedTasks: number;
    totalTasks: number;
  }>;
  practiceStats: {
    totalSolved: number;
    correctCount: number;
    accuracyPercent: number;
    byDifficulty: { easy: number; medium: number; hard: number };
  };
  recentSessions: Array<{
    id: number;
    timerState: string;
    activeSeconds: number;
    startedAt: string;
  }>;
}

const DIFF_COLORS = ["#10b981", "#3b82f6", "#f59e0b"];

export function AnalyticsClient(props: AnalyticsClientProps) {
  const diffChartData = [
    { name: "Easy", value: props.practiceStats.byDifficulty.easy },
    { name: "Medium", value: props.practiceStats.byDifficulty.medium },
    { name: "Hard", value: props.practiceStats.byDifficulty.hard },
  ].filter((d) => d.value > 0);

  if (props.totalTasks === 0 && props.practiceStats.totalSolved === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No preparation analytics yet"
        description="Complete tasks, log study timer sessions, or record practice problems to populate real-time charts."
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Overall completion</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {props.overallCompletionPercent}%
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {props.completedTasks} of {props.totalTasks} tasks completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Timer hours logged</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {props.totalTimerHours}h
            </p>
            <p className="text-xs text-muted-foreground">
              Excludes paused &amp; inactive intervals
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Practice accuracy</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {props.practiceStats.accuracyPercent}%
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {props.practiceStats.correctCount}/{props.practiceStats.totalSolved} solved
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Missed &amp; backlog</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {props.missedDaysCount}d / {props.backlogTasksCount}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {props.skippedTasks} skipped tasks
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">
              Planned vs. actual study hours per sprint
            </CardTitle>
          </CardHeader>
          <CardContent>
            {props.weeklyPerformance.length === 0 ? (
              <p className="py-12 text-center text-xs text-muted-foreground">
                Generate a study plan to see sprint comparisons.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={props.weeklyPerformance}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="sprintLabel" fontSize={12} />
                    <YAxis fontSize={12} unit="h" />
                    <RechartsTooltip />
                    <Bar dataKey="plannedHours" name="Planned (h)" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="actualHours" name="Actual (h)" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Practice difficulty distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {diffChartData.length === 0 ? (
              <p className="py-12 text-center text-xs text-muted-foreground">
                Log practice problems to see your difficulty breakdown.
              </p>
            ) : (
              <div className="flex h-64 items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={diffChartData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={4}
                    >
                      {diffChartData.map((entry, index) => (
                        <Cell
                          key={entry.name}
                          fill={DIFF_COLORS[index % DIFF_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <RechartsTooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Subject Completion & Recent Timer Sessions */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Subject-wise progress</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {props.subjectBreakdown.map((sub) => (
              <div key={sub.subjectId} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">{sub.subjectName}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {sub.completedTasks}/{sub.totalTasks} tasks ({sub.completionPercent}%) ·{" "}
                    {sub.actualHours}h / {sub.estHours}h
                  </span>
                </div>
                <Progress value={sub.completionPercent} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Clock className="h-4 w-4 text-primary" />
              Recent study timer sessions
            </CardTitle>
          </CardHeader>
          <CardContent>
            {props.recentSessions.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Start a study timer on any task to record historical sessions.
              </p>
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border">
                {props.recentSessions.slice(0, 8).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between px-3 py-2 text-xs"
                  >
                    <span className="text-muted-foreground">
                      {new Date(s.startedAt).toLocaleString()}
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="capitalize">
                        {s.timerState.replaceAll("_", " ")}
                      </Badge>
                      <span className="font-mono font-medium tabular-nums">
                        {formatSecondsClock(s.activeSeconds)}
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
  );
}
