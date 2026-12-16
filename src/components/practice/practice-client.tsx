"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Plus, Target, XCircle } from "lucide-react";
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
import { formatShortDate } from "@/lib/utils";
import { toast } from "sonner";
import type { DifficultyLevel } from "@/types/planly";

interface PracticeClientProps {
  initialRecords: Array<{
    id: number;
    subjectId: number;
    subjectName: string;
    topicTitle: string | null;
    problemTitle: string;
    difficulty: DifficultyLevel;
    isCorrect: boolean;
    attempts: number;
    durationMinutes: number;
    notes: string | null;
    solvedAt: string;
  }>;
  subjects: Array<{ id: number; name: string }>;
  topics: Array<{ id: number; subjectId: number; title: string }>;
  availableTasks: Array<{
    id: number;
    planId: number;
    title: string;
    subjectId: number | null;
    topicId: number | null;
  }>;
}

export function PracticeClient(props: PracticeClientProps) {
  const router = useRouter();
  const [records, setRecords] = React.useState(props.initialRecords);
  const [filterSubject, setFilterSubject] = React.useState("all");

  // Form state
  const [problemTitle, setProblemTitle] = React.useState("");
  const [subjectId, setSubjectId] = React.useState<string>(
    props.subjects[0] ? String(props.subjects[0].id) : ""
  );
  const [topicId, setTopicId] = React.useState<string>("none");
  const [taskId, setTaskId] = React.useState<string>("none");
  const [difficulty, setDifficulty] = React.useState<DifficultyLevel>("medium");
  const [isCorrect, setIsCorrect] = React.useState(true);
  const [attempts, setAttempts] = React.useState(1);
  const [durationMinutes, setDurationMinutes] = React.useState(25);
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    setRecords(props.initialRecords);
  }, [props.initialRecords]);

  const filteredTopics = props.topics.filter(
    (t) => String(t.subjectId) === subjectId
  );

  const visibleRecords =
    filterSubject === "all"
      ? records
      : records.filter((r) => String(r.subjectId) === filterSubject);

  const totalSolved = records.length;
  const correctCount = records.filter((r) => r.isCorrect).length;
  const accuracy = totalSolved > 0 ? Math.round((correctCount / totalSolved) * 100) : 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!problemTitle.trim() || !subjectId) return;
    setSubmitting(true);
    try {
      const linkedTask =
        taskId !== "none"
          ? props.availableTasks.find((t) => String(t.id) === taskId)
          : undefined;

      const res = await fetch("/api/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: linkedTask?.planId ?? null,
          taskId: linkedTask?.id ?? null,
          subjectId: Number(subjectId),
          topicId: topicId === "none" ? null : Number(topicId),
          problemTitle: problemTitle.trim(),
          difficulty,
          isCorrect,
          attempts: Number(attempts) || 1,
          durationMinutes: Number(durationMinutes) || 20,
          notes: notes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");

      toast.success(
        linkedTask
          ? "Practice logged and synced to your linked study task!"
          : "Practice record saved"
      );
      setProblemTitle("");
      setNotes("");
      setTaskId("none");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save practice.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Quick Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Problems logged</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{totalSolved}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Solved correctly</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{accuracy}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total practice time</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {records.reduce((s, r) => s + r.durationMinutes, 0)}m
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Log Practice Form */}
        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Plus className="h-4 w-4 text-primary" />
              Log practice problem
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="space-y-1">
                <Label htmlFor="prob-title">Problem title</Label>
                <Input
                  id="prob-title"
                  value={problemTitle}
                  onChange={(e) => setProblemTitle(e.target.value)}
                  placeholder="e.g. Longest Subarray with Sum K"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label>Subject</Label>
                  <Select
                    value={subjectId}
                    onValueChange={(v) => {
                      setSubjectId(v);
                      setTopicId("none");
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {props.subjects.map((s) => (
                        <SelectItem key={s.id} value={String(s.id)}>
                          {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label>Topic (optional)</Label>
                  <Select value={topicId} onValueChange={setTopicId}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Any topic</SelectItem>
                      {filteredTopics.map((t) => (
                        <SelectItem key={t.id} value={String(t.id)}>
                          {t.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {props.availableTasks.length > 0 ? (
                <div className="space-y-1">
                  <Label>Link to study task (optional)</Label>
                  <Select value={taskId} onValueChange={setTaskId}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Standalone practice</SelectItem>
                      {props.availableTasks.map((t) => (
                        <SelectItem key={t.id} value={String(t.id)}>
                          {t.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <Label>Difficulty</Label>
                  <Select
                    value={difficulty}
                    onValueChange={(v) => setDifficulty(v as DifficultyLevel)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="easy">Easy</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="hard">Hard</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="attempts">Attempts</Label>
                  <Input
                    id="attempts"
                    type="number"
                    min={1}
                    max={50}
                    value={attempts}
                    onChange={(e) => setAttempts(Number(e.target.value))}
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="duration">Duration (m)</Label>
                  <Input
                    id="duration"
                    type="number"
                    min={1}
                    max={600}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>Outcome</Label>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={isCorrect ? "default" : "outline"}
                    onClick={() => setIsCorrect(true)}
                    className="flex-1"
                  >
                    Solved correctly
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={!isCorrect ? "destructive" : "outline"}
                    onClick={() => setIsCorrect(false)}
                    className="flex-1"
                  >
                    Needs review
                  </Button>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="prac-notes">Notes / Key takeaway</Label>
                <Textarea
                  id="prac-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Prefix sum map misses 0-index initialization unless map.set(0, -1)..."
                />
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save practice record
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Practice History */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-base">Practice history</CardTitle>
            <Select value={filterSubject} onValueChange={setFilterSubject}>
              <SelectTrigger className="w-40 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All subjects</SelectItem>
                {props.subjects.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent>
            {visibleRecords.length === 0 ? (
              <EmptyState
                icon={Target}
                title="No practice records yet"
                description="Log solved problems on the left to track accuracy, attempts, and speed over time."
              />
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border">
                {visibleRecords.map((r) => (
                  <div key={r.id} className="space-y-1 px-4 py-3 text-xs sm:text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-medium">
                        {r.isCorrect ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                        ) : (
                          <XCircle className="h-4 w-4 text-amber-500 shrink-0" />
                        )}
                        <span>{r.problemTitle}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline" className="capitalize">
                          {r.difficulty}
                        </Badge>
                        <Badge variant="secondary" className="tabular-nums">
                          {r.durationMinutes}m · {r.attempts}{" "}
                          {r.attempts === 1 ? "try" : "tries"}
                        </Badge>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {r.subjectName}
                      {r.topicTitle ? ` · ${r.topicTitle}` : ""} ·{" "}
                      {formatShortDate(r.solvedAt.slice(0, 10))}
                    </p>
                    {r.notes ? (
                      <p className="text-xs text-muted-foreground">{r.notes}</p>
                    ) : null}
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
