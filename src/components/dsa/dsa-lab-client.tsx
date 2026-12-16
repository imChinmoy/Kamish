"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Code2, Sparkles, Terminal } from "lucide-react";
import { ButtonToProgress, TapPillGlide, type ActionButtonStatus } from "@/components/interactions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface DsaTopicItem {
  id: number;
  slug: string;
  title: string;
  categoryName: string;
  difficulty: string;
  baseEstMinutes: number;
  objectives: string[];
  solvedCount: number;
  accuracyPercent: number | null;
}

interface GeneratedQ {
  id: number;
  questionType: "mcq" | "dsa" | "coding" | "system_design";
  topicSlug: string;
  title: string;
  difficulty: string;
  promptMarkdown: string;
  options: string[];
  starterCode: string;
  explanation: string;
  hints: string[];
}

export function DsaLabClient({
  isAuthenticated,
  topics,
  initialQuestions,
}: {
  isAuthenticated: boolean;
  topics: DsaTopicItem[];
  initialQuestions: GeneratedQ[];
}) {
  const categories = Array.from(new Set(topics.map((t) => t.categoryName)));
  const [selectedCategory, setSelectedCategory] = React.useState<string>("all");
  const [diffFilter, setDiffFilter] = React.useState<"all" | "easy" | "medium" | "hard">("all");
  const [activeTopic, setActiveTopic] = React.useState<DsaTopicItem>(topics[0]);
  const [qType, setQType] = React.useState<"dsa" | "mcq" | "coding">("dsa");
  const [qDiff, setQDiff] = React.useState<"easy" | "medium" | "hard">("medium");
  const [genStatus, setGenStatus] = React.useState<ActionButtonStatus>("idle");
  const [questions, setQuestions] = React.useState<GeneratedQ[]>(initialQuestions);
  const [activeQ, setActiveQ] = React.useState<GeneratedQ | null>(initialQuestions[0] ?? null);
  const [answer, setAnswer] = React.useState("");
  const [evalFeedback, setEvalFeedback] = React.useState<{
    isCorrect: boolean;
    scorePercent: number;
    feedback: string;
  } | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const visibleTopics = topics.filter((t) => {
    if (selectedCategory !== "all" && t.categoryName !== selectedCategory) return false;
    if (diffFilter !== "all" && t.difficulty !== diffFilter) return false;
    return true;
  });

  const weakTopics = topics.filter((t) => t.accuracyPercent !== null && t.accuracyPercent < 70);

  async function generateProblem() {
    if (!isAuthenticated) {
      toast.info("Sign in to generate personalized AI coding & MCQ drills.");
      return;
    }
    setGenStatus("running");
    setEvalFeedback(null);
    try {
      const res = await fetch("/api/ai/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "generate_question",
          payload: {
            questionType: qType,
            topicSlug: activeTopic.slug,
            topicTitle: activeTopic.title,
            difficulty: qDiff,
          },
        }),
      });
      const data = (await res.json()) as { error?: string; question?: GeneratedQ };
      if (!res.ok || !data.question) throw new Error(data.error ?? "Failed to generate question.");
      setQuestions((prev) => [data.question!, ...prev]);
      setActiveQ(data.question);
      setAnswer(data.question.starterCode || "");
      setGenStatus("success");
      toast.success("AI challenge ready!");
      setTimeout(() => setGenStatus("idle"), 1500);
    } catch (err) {
      setGenStatus("error");
      toast.error(err instanceof Error ? err.message : "Could not generate question.");
      setTimeout(() => setGenStatus("idle"), 2000);
    }
  }

  async function evaluateAnswer() {
    if (!activeQ || !answer.trim() || !isAuthenticated) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/ai/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "evaluate_attempt",
          payload: {
            questionId: activeQ.id,
            submittedAnswer: answer.trim(),
            durationSeconds: 120,
          },
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        evaluation?: { isCorrect: boolean; scorePercent: number; feedback: string };
      };
      if (!res.ok || !data.evaluation) throw new Error(data.error ?? "Evaluation failed.");
      setEvalFeedback(data.evaluation);
      if (data.evaluation.isCorrect) toast.success("Passed! XP recorded.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Evaluation failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="type-label text-primary">Pattern-Based Mastery & Assessments</p>
          <h1 className="type-display">DSA &amp; Problem Solving Lab</h1>
          <p className="type-secondary max-w-2xl">
            Navigate structured DSA pattern collections, spot weak topics from verified practice history,
            and solve Groq-generated DSA &amp; MCQ assessments.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/practice" prefetch={false}>
              <Terminal className="h-3.5 w-3.5" />
              Practice History
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/planly/draft">Build DSA Sprint</Link>
          </Button>
        </div>
      </div>

      {/* Weak Topic Radar */}
      {weakTopics.length > 0 ? (
        <div className="rounded-lg border border-[var(--warning)]/35 bg-[var(--warning)]/8 p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[var(--warning)]">
            <AlertTriangle className="h-4 w-4" />
            Weak Pattern Alert ({weakTopics.length} topics below 70% accuracy)
          </div>
          <div className="flex flex-wrap gap-2">
            {weakTopics.map((wt) => (
              <button
                key={wt.id}
                type="button"
                onClick={() => setActiveTopic(wt)}
                className="rounded border border-[var(--warning)]/40 bg-surface px-2.5 py-1 text-xs hover:border-primary"
              >
                {wt.title} ({wt.accuracyPercent}%)
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TapPillGlide
          options={[
            { value: "all", label: "All Patterns" },
            ...categories.map((c) => ({ value: c, label: c })),
          ]}
          value={selectedCategory}
          onChange={setSelectedCategory}
          ariaLabel="DSA pattern group"
        />
        <TapPillGlide
          options={[
            { value: "all", label: "Any" },
            { value: "easy", label: "Easy" },
            { value: "medium", label: "Medium" },
            { value: "hard", label: "Hard" },
          ]}
          value={diffFilter}
          onChange={setDiffFilter}
          ariaLabel="DSA difficulty filter"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        {/* Left: Pattern List */}
        <section className="space-y-2">
          {visibleTopics.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTopic(t)}
              className={cn(
                "w-full rounded-lg border p-3.5 text-left transition-colors",
                activeTopic?.id === t.id
                  ? "border-primary bg-primary/10"
                  : "border-border bg-surface hover:border-primary/40"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">{t.title}</span>
                <Badge variant="outline" className="shrink-0 text-[10px] capitalize">
                  {t.difficulty}
                </Badge>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>{t.categoryName}</span>
                <span>
                  {t.solvedCount > 0
                    ? `${t.solvedCount} solved · ${t.accuracyPercent ?? 0}% acc`
                    : `${t.baseEstMinutes}m est`}
                </span>
              </div>
            </button>
          ))}
        </section>

        {/* Right: Pattern Drill + AI Problem Generator & Evaluator */}
        <section className="space-y-5">
          {activeTopic ? (
            <div className="rounded-lg border border-border bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Code2 className="h-4 w-4 text-primary" />
                    <span className="text-xs font-medium text-primary">
                      {activeTopic.categoryName}
                    </span>
                  </div>
                  <h2 className="type-section mt-1">{activeTopic.title}</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <TapPillGlide
                    options={[
                      { value: "dsa", label: "DSA" },
                      { value: "coding", label: "Coding" },
                      { value: "mcq", label: "MCQ" },
                    ]}
                    value={qType}
                    onChange={setQType}
                    ariaLabel="Question type"
                  />
                  <TapPillGlide
                    options={[
                      { value: "easy", label: "Easy" },
                      { value: "medium", label: "Med" },
                      { value: "hard", label: "Hard" },
                    ]}
                    value={qDiff}
                    onChange={setQDiff}
                    ariaLabel="Generated question difficulty"
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {activeTopic.objectives.map((obj, idx) => (
                    <li key={idx} className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
                <ButtonToProgress
                  idleLabel="Generate AI Challenge"
                  runningLabel="Generating…"
                  successLabel="Ready!"
                  icon={<Sparkles className="h-3.5 w-3.5" />}
                  status={genStatus}
                  onAction={generateProblem}
                />
              </div>
            </div>
          ) : null}

          {activeQ ? (
            <div className="rounded-lg border border-border bg-surface p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[10px] uppercase">
                      {activeQ.questionType}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px]">
                      {activeQ.difficulty}
                    </Badge>
                  </div>
                  <h3 className="type-section mt-1">{activeQ.title}</h3>
                </div>
                {questions.length > 1 ? (
                  <select
                    value={activeQ.id}
                    onChange={(e) => {
                      const next = questions.find((q) => q.id === Number(e.target.value)) ?? null;
                      setActiveQ(next);
                      setAnswer(next?.starterCode || "");
                      setEvalFeedback(null);
                    }}
                    className="h-8 rounded-md border border-border bg-background px-2 text-xs"
                  >
                    {questions.map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.title}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>

              <div className="whitespace-pre-wrap text-xs leading-relaxed text-foreground">
                {activeQ.promptMarkdown}
              </div>

              {activeQ.options.length > 0 ? (
                <div className="space-y-2">
                  {activeQ.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setAnswer(opt)}
                      className={cn(
                        "w-full rounded-md border px-3 py-2 text-left text-xs transition-colors",
                        answer === opt
                          ? "border-primary bg-primary/12 text-foreground"
                          : "border-border bg-surface-elevated/40 hover:border-primary/40"
                      )}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : (
                <textarea
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  rows={8}
                  placeholder="Write your approach, complexity, or code solution here…"
                  className="type-code w-full rounded-md border border-border bg-background p-3 text-foreground focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                />
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="type-meta">
                  {activeQ.hints[0] ? `Hint: ${activeQ.hints[0]}` : "Submitted answers are evaluated via Groq AI"}
                </span>
                <Button
                  size="sm"
                  disabled={submitting || !answer.trim() || !isAuthenticated}
                  onClick={() => void evaluateAnswer()}
                >
                  {submitting ? "Evaluating…" : "Submit & Evaluate"}
                </Button>
              </div>

              {evalFeedback ? (
                <div
                  className={cn(
                    "rounded-md border p-3.5 text-xs",
                    evalFeedback.isCorrect
                      ? "border-[var(--success)]/45 bg-[var(--success)]/10"
                      : "border-[var(--warning)]/45 bg-[var(--warning)]/10"
                  )}
                >
                  <div className="font-semibold text-foreground">
                    Score: {evalFeedback.scorePercent}% ·{" "}
                    {evalFeedback.isCorrect ? "Passed" : "Needs refinement"}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                    {evalFeedback.feedback}
                  </p>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
              Select a DSA pattern on the left and click <strong>Generate AI Challenge</strong> to
              start an interactive drill.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
