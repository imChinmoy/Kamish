"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Cpu, Layers, Network, Server, Sparkles } from "lucide-react";
import { ButtonToProgress, TapPillGlide, type ActionButtonStatus } from "@/components/interactions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const LATENCY_NUMBERS = [
  { metric: "L1 Cache / RAM Read", value: "0.5ns / 100ns" },
  { metric: "Redis / In-Memory Hop", value: "~0.5 ms" },
  { metric: "NVMe SSD Random Read", value: "~0.1–0.3 ms" },
  { metric: "Same-Region DB Query", value: "1–5 ms" },
  { metric: "Cross-Continent RTT", value: "80–150 ms" },
];

const SYSTEM_TOPICS = [
  { slug: "rate-limiter-hld", title: "Distributed Rate Limiter & API Gateway", kind: "HLD" },
  { slug: "url-shortener-scale", title: "High-Throughput URL Shortener & Key Range Allocation", kind: "HLD" },
  { slug: "realtime-chat-fanout", title: "Real-Time Messaging, Presence & Fan-Out", kind: "HLD" },
  { slug: "lld-parking-elevator", title: "LLD: Extensible Strategy/State Machines & Thread Safety", kind: "LLD" },
];

export function SystemDesignClient({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [mode, setMode] = React.useState<"hld" | "lld" | "numbers">("hld");
  const [selectedSlug, setSelectedSlug] = React.useState(SYSTEM_TOPICS[0].slug);
  const [genStatus, setGenStatus] = React.useState<ActionButtonStatus>("idle");
  const [scenario, setScenario] = React.useState<{
    id: number;
    title: string;
    promptMarkdown: string;
    explanation: string;
  } | null>(null);
  const [designNotes, setDesignNotes] = React.useState("");
  const [evalResult, setEvalResult] = React.useState<{
    isCorrect: boolean;
    scorePercent: number;
    feedback: string;
  } | null>(null);
  const [evaluating, setEvaluating] = React.useState(false);

  async function generateScenario() {
    if (!isAuthenticated) {
      toast.info("Sign in to launch AI System Design exercises.");
      return;
    }
    const topic = SYSTEM_TOPICS.find((t) => t.slug === selectedSlug) ?? SYSTEM_TOPICS[0];
    setGenStatus("running");
    setEvalResult(null);
    try {
      const res = await fetch("/api/ai/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "generate_question",
          payload: {
            questionType: "system_design",
            topicSlug: topic.slug,
            topicTitle: topic.title,
            difficulty: "hard",
          },
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        question?: { id: number; title: string; promptMarkdown: string; explanation: string };
      };
      if (!res.ok || !data.question) throw new Error(data.error ?? "Failed to create exercise.");
      setScenario(data.question);
      setGenStatus("success");
      setTimeout(() => setGenStatus("idle"), 1500);
    } catch (err) {
      setGenStatus("error");
      toast.error(err instanceof Error ? err.message : "Could not generate design scenario.");
      setTimeout(() => setGenStatus("idle"), 2000);
    }
  }

  async function submitDesignEvaluation() {
    if (!scenario || !designNotes.trim() || !isAuthenticated) return;
    setEvaluating(true);
    try {
      const res = await fetch("/api/ai/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "evaluate_attempt",
          payload: {
            questionId: scenario.id,
            submittedAnswer: designNotes.trim(),
            durationSeconds: 300,
          },
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        evaluation?: { isCorrect: boolean; scorePercent: number; feedback: string };
      };
      if (!res.ok || !data.evaluation) throw new Error(data.error ?? "Evaluation failed.");
      setEvalResult(data.evaluation);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not evaluate architecture.");
    } finally {
      setEvaluating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="type-label text-primary">HLD · LLD · Distributed Systems · Scalability</p>
          <h1 className="type-display">System Design Studio</h1>
          <p className="type-secondary max-w-2xl">
            Practice back-of-the-envelope capacity math, distributed trade-offs, clean LLD class hierarchies,
            and interactive Groq architecture reviews.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/roadmaps/system-design">
            Open System Design Graph
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      <TapPillGlide
        options={[
          { value: "hld", label: "HLD & Case Drills" },
          { value: "lld", label: "LLD Patterns" },
          { value: "numbers", label: "Latency & Scale Math" },
        ]}
        value={mode}
        onChange={setMode}
        ariaLabel="System design focus"
      />

      {mode === "numbers" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-border bg-surface p-5">
            <div className="mb-3 flex items-center gap-2">
              <Cpu className="h-4 w-4 text-primary" />
              <h2 className="type-section">Latency Benchmarks Every Engineer Should Know</h2>
            </div>
            <div className="space-y-2">
              {LATENCY_NUMBERS.map((row) => (
                <div
                  key={row.metric}
                  className="flex items-center justify-between rounded border border-border bg-surface-elevated/40 px-3 py-2 text-xs"
                >
                  <span>{row.metric}</span>
                  <span className="font-mono font-semibold text-primary">{row.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface p-5 space-y-2.5">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-primary" />
              <h2 className="type-section">Quick Capacity Cheatsheet</h2>
            </div>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li><strong className="text-foreground">1 day:</strong> ~86,400 sec (~10^5 sec) &rarr; 1M req/day is ~12 RPS average (plan 3–5x peak).</li>
              <li><strong className="text-foreground">1M DAU x 20 req:</strong> 20M req/day &rarr; ~230 RPS avg, ~1,000 RPS peak.</li>
              <li><strong className="text-foreground">Storage:</strong> 1KB row x 100M rows = ~100GB uncompressed + ~30% B+ tree indexes.</li>
            </ul>
          </div>
        </div>
      ) : mode === "lld" ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "Strategy & Factory",
              useCase: "Pluggable pricing, rate-limiting algorithms, notification channels.",
              pitfall: "Avoid bloated switch statements on concrete types.",
            },
            {
              title: "Observer / Event Bus",
              useCase: "Decoupling telemetry, audit logs, and streak updates from core writes.",
              pitfall: "Watch out for memory leaks if subscribers are never unregistered.",
            },
            {
              title: "State Pattern",
              useCase: "Vending machines, order lifecycles, study timer transitions.",
              pitfall: "Enforce valid state transitions via explicit transition tables.",
            },
          ].map((p) => (
            <div key={p.title} className="rounded-lg border border-border bg-surface p-4 space-y-2">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-primary" />
                <h3 className="type-card">{p.title}</h3>
              </div>
              <p className="text-xs text-foreground">{p.useCase}</p>
              <p className="text-[11px] text-muted-foreground">Guardrail: {p.pitfall}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <div className="space-y-2">
            {SYSTEM_TOPICS.map((st) => (
              <button
                key={st.slug}
                type="button"
                onClick={() => setSelectedSlug(st.slug)}
                className={`w-full rounded-lg border p-3.5 text-left transition-colors ${
                  selectedSlug === st.slug
                    ? "border-primary bg-primary/10"
                    : "border-border bg-surface hover:border-primary/40"
                }`}
              >
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-[10px]">
                    {st.kind}
                  </Badge>
                  <Network className="h-3.5 w-3.5 text-muted-foreground" />
                </div>
                <div className="mt-1.5 text-xs font-semibold text-foreground">{st.title}</div>
              </button>
            ))}

            <div className="pt-2">
              <ButtonToProgress
                idleLabel="Launch AI Design Prompt"
                runningLabel="Generating…"
                successLabel="Prompt ready"
                icon={<Sparkles className="h-3.5 w-3.5" />}
                status={genStatus}
                onAction={generateScenario}
                className="w-full"
              />
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface p-5">
            {scenario ? (
              <div className="space-y-4">
                <h2 className="type-section">{scenario.title}</h2>
                <div className="whitespace-pre-wrap text-xs leading-relaxed text-foreground">
                  {scenario.promptMarkdown}
                </div>
                <textarea
                  value={designNotes}
                  onChange={(e) => setDesignNotes(e.target.value)}
                  rows={8}
                  placeholder="Write your functional requirements, QPS math, data schema, caching/sharding plan, and bottleneck mitigations…"
                  className="w-full rounded-md border border-border bg-background p-3 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                />
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    disabled={evaluating || !designNotes.trim()}
                    onClick={() => void submitDesignEvaluation()}
                  >
                    {evaluating ? "Reviewing…" : "Evaluate Architecture"}
                  </Button>
                </div>
                {evalResult ? (
                  <div className="rounded-md border border-primary/40 bg-primary/8 p-4 text-xs">
                    <div className="font-semibold">
                      Architecture Score: {evalResult.scorePercent}%
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                      {evalResult.feedback}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-muted-foreground">
                Pick an HLD/LLD case study on the left and click{" "}
                <strong>Launch AI Design Prompt</strong> to practice structured architecture trade-offs.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
