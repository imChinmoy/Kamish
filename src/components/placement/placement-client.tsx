"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Briefcase, CheckCircle2, FileCheck2, Mic, Send, Sparkles } from "lucide-react";
import { ButtonToProgress, TapPillGlide, type ActionButtonStatus } from "@/components/interactions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export interface PlacementTrackItem {
  id: number;
  slug: string;
  title: string;
  trackKind: string;
  description: string;
  disclaimer: string;
  sections: Array<{ title: string; focus: string; drills: string[] }>;
  estHours: number;
}

interface MockInterviewState {
  id: number;
  interviewType: string;
  targetRole: string;
  transcript: Array<{ role: "interviewer" | "candidate"; message: string; feedback?: string }>;
  evaluation: { strengths: string[]; gaps: string[]; nextSteps: string[] } | null;
  readinessScore: number | null;
  status: "active" | "completed";
}

export function PlacementClient({
  tracks,
  initialTrackSlug,
  initialInterview,
  isAuthenticated,
}: {
  tracks: PlacementTrackItem[];
  initialTrackSlug?: string;
  initialInterview: MockInterviewState | null;
  isAuthenticated: boolean;
}) {
  const [tab, setTab] = React.useState<"tracks" | "interview" | "resume">("tracks");
  const [selectedSlug, setSelectedSlug] = React.useState(
    initialTrackSlug && tracks.some((t) => t.slug === initialTrackSlug)
      ? initialTrackSlug
      : tracks[0]?.slug ?? ""
  );

  // Mock Interview state
  const [interviewType, setInterviewType] = React.useState<
    "technical" | "system_design" | "hr" | "aptitude"
  >("technical");
  const [targetRole, setTargetRole] = React.useState("Software Engineer");
  const [interview, setInterview] = React.useState<MockInterviewState | null>(initialInterview);
  const [answerDraft, setAnswerDraft] = React.useState("");
  const [interviewStatus, setInterviewStatus] = React.useState<ActionButtonStatus>("idle");
  const [sendingTurn, setSendingTurn] = React.useState(false);

  // Resume Reviewer state
  const [resumeText, setResumeText] = React.useState("");
  const [resumeStatus, setResumeStatus] = React.useState<ActionButtonStatus>("idle");
  const [resumeReview, setResumeReview] = React.useState<{
    overallScore: number;
    strengths: string[];
    atsGaps: string[];
    bulletRewrites: Array<{ original: string; improved: string }>;
    nextActions: string[];
  } | null>(null);

  const activeTrack = tracks.find((t) => t.slug === selectedSlug) ?? tracks[0];

  async function startMockInterview() {
    if (!isAuthenticated) {
      toast.info("Sign in to run an AI mock interview.");
      return;
    }
    setInterviewStatus("running");
    try {
      const res = await fetch("/api/ai/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "mock_interview",
          payload: {
            action: "start",
            trackSlug: activeTrack?.slug ?? "general",
            interviewType,
            targetRole: targetRole.trim() || "Software Engineer",
          },
        }),
      });
      const data = (await res.json()) as { error?: string; interview?: MockInterviewState };
      if (!res.ok || !data.interview) throw new Error(data.error ?? "Failed to start interview.");
      setInterview(data.interview);
      setInterviewStatus("success");
      setTimeout(() => setInterviewStatus("idle"), 1400);
    } catch (err) {
      setInterviewStatus("error");
      toast.error(err instanceof Error ? err.message : "Could not start mock interview.");
      setTimeout(() => setInterviewStatus("idle"), 2000);
    }
  }

  async function submitInterviewTurn(finish: boolean) {
    if (!interview || !answerDraft.trim() || !isAuthenticated) return;
    setSendingTurn(true);
    try {
      const res = await fetch("/api/ai/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "mock_interview",
          payload: {
            action: "respond",
            interviewId: interview.id,
            answer: answerDraft.trim(),
            finish,
          },
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        interview?: MockInterviewState;
        xpResult?: { awarded: boolean } | null;
      };
      if (!res.ok || !data.interview) throw new Error(data.error ?? "Turn failed.");
      setInterview(data.interview);
      setAnswerDraft("");
      if (data.xpResult?.awarded) toast.success("+85 XP earned for completing mock interview!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Interview response failed.");
    } finally {
      setSendingTurn(false);
    }
  }

  async function runResumeCritique() {
    if (!isAuthenticated) {
      toast.info("Sign in to use Groq AI Resume Review.");
      return;
    }
    if (resumeText.trim().length < 40) {
      toast.error("Paste at least a few resume bullet points (40+ characters).");
      return;
    }
    setResumeStatus("running");
    try {
      const res = await fetch("/api/ai/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "resume_feedback",
          payload: {
            targetRole: targetRole.trim() || "Software Engineer",
            resumeText: resumeText.trim(),
          },
        }),
      });
      const data = (await res.json()) as { error?: string; review?: typeof resumeReview };
      if (!res.ok || !data.review) throw new Error(data.error ?? "Failed to review resume.");
      setResumeReview(data.review);
      setResumeStatus("success");
      setTimeout(() => setResumeStatus("idle"), 1500);
    } catch (err) {
      setResumeStatus("error");
      toast.error(err instanceof Error ? err.message : "Resume critique failed.");
      setTimeout(() => setResumeStatus("idle"), 2000);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="type-label text-primary">Aptitude · Interviews · Resume · Mock Rounds</p>
          <h1 className="type-display">Placement Preparation</h1>
          <p className="type-secondary max-w-2xl">
            Prepare across quantitative aptitude, logical reasoning, technical &amp; HR STAR rounds,
            resume impact rewriting, and timed mock interview simulations.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/planly/draft">
            Create Placement Plan
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      <TapPillGlide
        options={[
          { value: "tracks", label: "Preparation Tracks" },
          { value: "interview", label: "AI Mock Interview" },
          { value: "resume", label: "AI Resume Critique" },
        ]}
        value={tab}
        onChange={setTab}
        ariaLabel="Placement mode"
      />

      {tab === "tracks" ? (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <aside className="space-y-2">
            {tracks.map((tr) => (
              <button
                key={tr.slug}
                type="button"
                onClick={() => setSelectedSlug(tr.slug)}
                className={cn(
                  "w-full rounded-lg border p-3.5 text-left transition-colors",
                  activeTrack?.slug === tr.slug
                    ? "border-primary bg-primary/10"
                    : "border-border bg-surface hover:border-primary/40"
                )}
              >
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-[10px] uppercase">
                    {tr.trackKind.replace("_", " ")}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {tr.estHours}h
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-foreground">{tr.title}</div>
              </button>
            ))}
          </aside>

          {activeTrack ? (
            <section className="space-y-5 rounded-lg border border-border bg-surface p-6">
              <div>
                <div className="flex items-center gap-2 text-xs text-primary">
                  <Briefcase className="h-4 w-4" />
                  <span className="uppercase">{activeTrack.trackKind.replace("_", " ")}</span>
                </div>
                <h2 className="type-page mt-1">{activeTrack.title}</h2>
                <p className="type-secondary mt-1">{activeTrack.description}</p>
                {activeTrack.disclaimer ? (
                  <p className="mt-2 rounded border border-border bg-surface-elevated px-3 py-2 text-[11px] text-muted-foreground">
                    Note: {activeTrack.disclaimer}
                  </p>
                ) : null}
              </div>

              <div className="space-y-3">
                {activeTrack.sections.map((sec, idx) => (
                  <div key={idx} className="rounded-md border border-border bg-background/50 p-4">
                    <h3 className="text-xs font-semibold text-foreground">{sec.title}</h3>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{sec.focus}</p>
                    <ul className="mt-2 space-y-1 text-xs">
                      {sec.drills.map((d, di) => (
                        <li key={di} className="flex items-center gap-2">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--success)]" />
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <Button size="sm" onClick={() => setTab("interview")}>
                  <Mic className="h-3.5 w-3.5" />
                  Launch Mock Interview
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href="/practice" prefetch={false}>Log Aptitude / Interview Practice</Link>
                </Button>
              </div>
            </section>
          ) : null}
        </div>
      ) : tab === "interview" ? (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <aside className="space-y-4 rounded-lg border border-border bg-surface p-4">
            <h2 className="type-card">Configure Mock Session</h2>
            <div className="space-y-1.5">
              <label className="type-label text-muted-foreground">Target Role</label>
              <Input
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <label className="type-label text-muted-foreground">Round Type</label>
              <div className="grid grid-cols-2 gap-2">
                {(["technical", "system_design", "hr", "aptitude"] as const).map((t) => (
                  <Button
                    key={t}
                    type="button"
                    size="sm"
                    variant={interviewType === t ? "default" : "outline"}
                    onClick={() => setInterviewType(t)}
                    className="h-8 text-[11px] capitalize"
                  >
                    {t.replace("_", " ")}
                  </Button>
                ))}
              </div>
            </div>
            <ButtonToProgress
              idleLabel="Start New Interview"
              runningLabel="Preparing…"
              successLabel="Live!"
              icon={<Mic className="h-3.5 w-3.5" />}
              status={interviewStatus}
              onAction={startMockInterview}
              className="w-full"
            />
          </aside>

          <section className="flex min-h-[460px] flex-col rounded-lg border border-border bg-surface p-5">
            {interview ? (
              <>
                <div className="flex-1 space-y-3 overflow-y-auto pb-4">
                  {interview.transcript.map((turn, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        "rounded-md border p-3 text-xs leading-relaxed",
                        turn.role === "candidate"
                          ? "ml-8 border-primary/35 bg-primary/8"
                          : "mr-4 border-border bg-surface-elevated/40"
                      )}
                    >
                      <div className="mb-1 text-[10px] font-semibold uppercase text-muted-foreground">
                        {turn.role}
                      </div>
                      {turn.feedback ? (
                        <div className="mb-2 rounded border border-border bg-background/60 px-2.5 py-1.5 text-[11px] text-primary">
                          Feedback: {turn.feedback}
                        </div>
                      ) : null}
                      <div className="whitespace-pre-wrap">{turn.message}</div>
                    </div>
                  ))}

                  {interview.evaluation ? (
                    <div className="rounded-lg border border-[var(--success)]/45 bg-[var(--success)]/8 p-4 text-xs space-y-2">
                      <div className="font-semibold text-foreground">
                        Readiness Score: {interview.readinessScore ?? 0}%
                      </div>
                      <div>
                        <strong>Strengths:</strong> {interview.evaluation.strengths.join(" · ")}
                      </div>
                      <div>
                        <strong>Gaps:</strong> {interview.evaluation.gaps.join(" · ")}
                      </div>
                      <div>
                        <strong>Next steps:</strong> {interview.evaluation.nextSteps.join(" · ")}
                      </div>
                    </div>
                  ) : null}
                </div>

                {interview.status === "active" ? (
                  <div className="space-y-2 border-t border-border pt-3">
                    <textarea
                      value={answerDraft}
                      onChange={(e) => setAnswerDraft(e.target.value)}
                      rows={3}
                      placeholder="Type your response clearly…"
                      className="w-full rounded-md border border-border bg-background p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={sendingTurn || !answerDraft.trim()}
                        onClick={() => void submitInterviewTurn(true)}
                      >
                        Submit &amp; Finish Evaluation
                      </Button>
                      <Button
                        size="sm"
                        disabled={sendingTurn || !answerDraft.trim()}
                        onClick={() => void submitInterviewTurn(false)}
                      >
                        <Send className="h-3.5 w-3.5" />
                        Reply &amp; Continue
                      </Button>
                    </div>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="my-auto text-center text-xs text-muted-foreground">
                Configure your target role and round type on the left to start a realistic mock
                interview powered by Groq.
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="space-y-3 rounded-lg border border-border bg-surface p-5">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-primary" />
              <h2 className="type-card">Paste Resume Experience &amp; Projects</h2>
            </div>
            <Input
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="Target Role (e.g. Backend Engineer)"
              className="text-xs"
            />
            <textarea
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              rows={10}
              placeholder="Paste your resume summary, experience bullets, or project descriptions for actionable XYZ impact rewrites and ATS keyword review…"
              className="w-full rounded-md border border-border bg-background p-3 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
            />
            <ButtonToProgress
              idleLabel="Analyze Resume with Groq AI"
              runningLabel="Reviewing…"
              successLabel="Report Ready"
              icon={<Sparkles className="h-3.5 w-3.5" />}
              status={resumeStatus}
              onAction={runResumeCritique}
            />
          </section>

          <section className="rounded-lg border border-border bg-surface p-5">
            {resumeReview ? (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <span className="font-semibold text-foreground">ATS &amp; Engineering Impact Score</span>
                  <span className="type-metric text-xl text-primary">
                    {resumeReview.overallScore}/100
                  </span>
                </div>
                <div>
                  <div className="font-semibold text-[var(--success)]">Strengths</div>
                  <ul className="mt-1 list-disc pl-4 text-muted-foreground">
                    {resumeReview.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-[var(--warning)]">Missing Signals / Gaps</div>
                  <ul className="mt-1 list-disc pl-4 text-muted-foreground">
                    {resumeReview.atsGaps.map((g, i) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-2">
                  <div className="font-semibold text-foreground">Bullet Rewrites</div>
                  {resumeReview.bulletRewrites.map((b, i) => (
                    <div key={i} className="rounded border border-border bg-surface-elevated/40 p-2.5 space-y-1">
                      <div className="text-[11px] line-through text-muted-foreground">{b.original}</div>
                      <div className="text-[11px] font-medium text-foreground">{b.improved}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-muted-foreground">
                Submit your resume text on the left to get concrete bullet rewrites and role-specific
                keyword feedback.
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
