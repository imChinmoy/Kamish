"use client";

import * as React from "react";
import { CheckCircle2, Circle, Clock, FolderGit2, GitBranch, Sparkles } from "lucide-react";
import {
  ButtonToProgress,
  LiquidHeart,
  VelocityTilt,
  type ActionButtonStatus,
} from "@/components/interactions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export interface ProjectCatalogItem {
  id: number;
  slug: string;
  title: string;
  tagline: string;
  difficulty: string;
  category: string;
  techStack: string[];
  estHours: number;
  skillsCovered: string[];
  architectureNotes: string;
  githubChecklist: string[];
  milestones: Array<{
    id: number;
    stepOrder: number;
    title: string;
    description: string;
    deliverables: string[];
    xpReward: number;
  }>;
  progress: {
    status: "not_started" | "in_progress" | "completed";
    completedMilestoneIds: number[];
    repoUrl: string;
  };
  isSaved: boolean;
}

export function ProjectsClient({
  projects: initialProjects,
  initialSlug,
  isAuthenticated,
}: {
  projects: ProjectCatalogItem[];
  initialSlug?: string;
  isAuthenticated: boolean;
}) {
  const [projects, setProjects] = React.useState(initialProjects);
  const [selectedSlug, setSelectedSlug] = React.useState(
    initialSlug && initialProjects.some((p) => p.slug === initialSlug)
      ? initialSlug
      : initialProjects[0]?.slug ?? ""
  );
  const [repoInput, setRepoInput] = React.useState("");
  const [aiSkill, setAiSkill] = React.useState("");
  const [aiHours, setAiHours] = React.useState("20");
  const [aiStatus, setAiStatus] = React.useState<ActionButtonStatus>("idle");
  const [aiBlueprint, setAiBlueprint] = React.useState<{
    title: string;
    tagline: string;
    techStack: string[];
    architectureSummary: string;
    milestones: Array<{ title: string; deliverable: string; estHours: number }>;
    githubChecklist: string[];
  } | null>(null);

  const activeProject = projects.find((p) => p.slug === selectedSlug) ?? projects[0];

  React.useEffect(() => {
    if (activeProject) {
      setRepoInput(activeProject.progress.repoUrl ?? "");
    }
  }, [activeProject]);

  async function toggleMilestone(milestoneId: number) {
    if (!activeProject || !isAuthenticated) {
      toast.info("Sign in to track project milestones & earn XP.");
      return;
    }
    const res = await fetch("/api/projects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: activeProject.id,
        toggleMilestoneId: milestoneId,
      }),
    });
    const data = (await res.json()) as {
      error?: string;
      progress?: { status: "not_started" | "in_progress" | "completed"; completedMilestoneIds: number[]; repoUrl: string };
      xpResult?: { awarded: boolean } | null;
    };
    if (!res.ok || !data.progress) {
      toast.error(data.error ?? "Failed to update milestone.");
      return;
    }
    setProjects((prev) =>
      prev.map((p) => (p.id === activeProject.id ? { ...p, progress: data.progress! } : p))
    );
    if (data.xpResult?.awarded) toast.success("Milestone completed! XP awarded.");
  }

  async function saveRepoUrl() {
    if (!activeProject || !isAuthenticated) {
      toast.info("Sign in to save repository links.");
      return;
    }
    const res = await fetch("/api/projects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        projectId: activeProject.id,
        repoUrl: repoInput.trim(),
      }),
    });
    if (res.ok) toast.success("GitHub repository URL saved");
  }

  async function toggleBookmark(project: ProjectCatalogItem) {
    if (!isAuthenticated) {
      toast.info("Sign in to bookmark projects.");
      return;
    }
    const res = await fetch("/api/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemType: "project",
        itemSlug: project.slug,
        title: project.title,
        href: `/projects?slug=${encodeURIComponent(project.slug)}`,
      }),
    });
    if (res.ok) {
      const d = (await res.json()) as { saved: boolean };
      setProjects((prev) =>
        prev.map((p) => (p.id === project.id ? { ...p, isSaved: d.saved } : p))
      );
      toast.success(d.saved ? "Project bookmarked" : "Bookmark removed");
    }
  }

  async function generateProjectPlan() {
    if (!isAuthenticated) {
      toast.info("Sign in to generate custom AI project plans.");
      return;
    }
    if (!aiSkill.trim()) {
      toast.error("Enter skills or technologies to focus on.");
      return;
    }
    setAiStatus("running");
    try {
      const res = await fetch("/api/ai/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "project_plan",
          payload: {
            skillFocus: aiSkill.trim(),
            difficulty: "medium",
            hoursBudget: Math.max(4, Math.min(160, Number(aiHours) || 20)),
          },
        }),
      });
      const data = (await res.json()) as { error?: string; blueprint?: typeof aiBlueprint };
      if (!res.ok || !data.blueprint) throw new Error(data.error ?? "Failed to plan project.");
      setAiBlueprint(data.blueprint);
      setAiStatus("success");
      setTimeout(() => setAiStatus("idle"), 1500);
    } catch (err) {
      setAiStatus("error");
      toast.error(err instanceof Error ? err.message : "Could not generate blueprint.");
      setTimeout(() => setAiStatus("idle"), 2000);
    }
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-5">
        <p className="type-label text-primary">Build Real Systems · Portfolio Milestones</p>
        <h1 className="type-display">Projects &amp; Portfolio Lab</h1>
        <p className="type-secondary max-w-2xl">
          Follow structured architectural project blueprints, track milestone deliverables, polish GitHub
          engineering hygiene, or generate custom project scopes with Groq AI.
        </p>
      </div>

      {/* Project Showcase Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {projects.map((proj) => {
          const done = proj.progress.completedMilestoneIds.length;
          const total = proj.milestones.length;
          return (
            <VelocityTilt key={proj.slug} maxAngle={3}>
              <div
                onClick={() => setSelectedSlug(proj.slug)}
                className={cn(
                  "cursor-pointer rounded-lg border p-5 transition-colors",
                  activeProject?.slug === proj.slug
                    ? "border-primary bg-primary/8"
                    : "border-border bg-surface hover:border-primary/40"
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="text-[10px]">
                        {proj.category}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px] capitalize">
                        {proj.difficulty}
                      </Badge>
                    </div>
                    <h2 className="type-card mt-2">{proj.title}</h2>
                    <p className="mt-1 type-secondary text-xs">{proj.tagline}</p>
                  </div>
                  <LiquidHeart
                    liked={proj.isSaved}
                    onToggle={() => toggleBookmark(proj)}
                    label={`Bookmark ${proj.title}`}
                  />
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {proj.techStack.map((tech) => (
                    <span
                      key={tech}
                      className="rounded border border-border bg-surface-elevated px-2 py-0.5 font-mono text-[10px] text-muted-foreground"
                    >
                      {tech}
                    </span>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-[11px] text-muted-foreground tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {proj.estHours}h scope
                  </span>
                  <span>
                    {done}/{total} milestones completed
                  </span>
                </div>
              </div>
            </VelocityTilt>
          );
        })}
      </div>

      {/* Active Project Workspace */}
      {activeProject ? (
        <section className="grid gap-6 rounded-lg border border-border bg-surface p-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-primary">
                <FolderGit2 className="h-4 w-4" />
                <span>Implementation Milestones</span>
              </div>
              <h2 className="type-page mt-1">{activeProject.title}</h2>
              <p className="mt-1 type-secondary">{activeProject.architectureNotes}</p>
            </div>

            <div className="space-y-3">
              {activeProject.milestones.map((ms) => {
                const isDone = activeProject.progress.completedMilestoneIds.includes(ms.id);
                return (
                  <button
                    key={ms.id}
                    type="button"
                    onClick={() => void toggleMilestone(ms.id)}
                    className={cn(
                      "w-full rounded-lg border p-4 text-left transition-colors",
                      isDone
                        ? "border-[var(--success)]/45 bg-[var(--success)]/8"
                        : "border-border bg-surface-elevated/40 hover:border-primary/40"
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        {isDone ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" />
                        ) : (
                          <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <div>
                          <div className="text-xs font-semibold text-foreground">
                            Milestone {ms.stepOrder}: {ms.title}
                          </div>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            {ms.description}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {ms.deliverables.map((d, i) => (
                              <span
                                key={i}
                                className="rounded bg-background px-2 py-0.5 text-[10px] text-muted-foreground"
                              >
                                {d}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-primary">
                        +{ms.xpReward} XP
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <aside className="space-y-5 border-t border-border pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <GitBranch className="h-3.5 w-3.5 text-primary" />
                <span>GitHub Repository &amp; Portfolio</span>
              </div>
              <div className="flex gap-2">
                <Input
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="https://github.com/you/project"
                  className="h-8 text-xs"
                />
                <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => void saveRepoUrl()}>
                  Save
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Portfolio Readiness Checklist
              </h3>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                {activeProject.githubChecklist.map((c, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5 border-t border-border pt-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                <span>AI Custom Project Planner</span>
              </div>
              <Input
                value={aiSkill}
                onChange={(e) => setAiSkill(e.target.value)}
                placeholder="Skills e.g. Go, Kafka, Postgres"
                className="h-8 text-xs"
              />
              <Input
                value={aiHours}
                onChange={(e) => setAiHours(e.target.value)}
                type="number"
                min={4}
                max={160}
                placeholder="Hours budget"
                className="h-8 text-xs"
              />
              <ButtonToProgress
                idleLabel="Generate AI Project Scope"
                runningLabel="Scoping…"
                successLabel="Blueprint ready"
                icon={<Sparkles className="h-3.5 w-3.5" />}
                status={aiStatus}
                onAction={generateProjectPlan}
                className="w-full"
              />
              {aiBlueprint ? (
                <div className="rounded-md border border-primary/35 bg-primary/8 p-3 text-xs space-y-1.5">
                  <div className="font-semibold text-foreground">{aiBlueprint.title}</div>
                  <p className="text-[11px] text-muted-foreground">{aiBlueprint.architectureSummary}</p>
                  <ul className="list-disc pl-4 text-[11px] text-foreground">
                    {aiBlueprint.milestones.map((m, idx) => (
                      <li key={idx}>
                        {m.title} ({m.estHours}h)
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          </aside>
        </section>
      ) : null}
    </div>
  );
}
