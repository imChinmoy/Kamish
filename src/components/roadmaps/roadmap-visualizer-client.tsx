"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BookOpen,
  Bot,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  Maximize2,
  Search,
  Sparkles,
  Zap,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  ButtonToProgress,
  LiquidHeart,
  TapPillGlide,
  type ActionButtonStatus,
} from "@/components/interactions";
import { RoadmapProgress } from "@/components/rive/scenes/RoadmapProgress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { RoadmapNodeStatus } from "@/types/kamish";
import { toast } from "sonner";

export interface VisualizerTopic {
  id: number;
  stageId: number;
  moduleId: number;
  slug: string;
  title: string;
  summary: string;
  whyItMatters: string;
  estMinutes: number;
  difficulty: string;
  xpReward: number;
  nodeKind: "core" | "recommended" | "optional" | "milestone";
  posX: number;
  posY: number;
  resources: Array<{ title: string; kind: string; summary: string }>;
  practicePrompts: string[];
  isOptional: boolean;
  status: RoadmapNodeStatus;
  userNotes: string;
  isSaved: boolean;
}

export interface VisualizerDetail {
  roadmap: {
    id: number;
    slug: string;
    title: string;
    subtitle: string;
    category: string;
    difficulty: string;
    estHours: number;
    description: string;
    objectives: string[];
    prerequisites: string[];
    isSaved: boolean;
    completionPercent: number;
    completedCount: number;
    totalCount: number;
  };
  stages: Array<{
    id: number;
    stageOrder: number;
    title: string;
    description: string;
    estHours: number;
    milestoneTitle: string;
    xpReward: number;
  }>;
  modules: Array<{
    id: number;
    stageId: number;
    moduleOrder: number;
    title: string;
    description: string;
  }>;
  topics: VisualizerTopic[];
  dependencies: Array<{
    id: number;
    topicId: number;
    prerequisiteTopicId: number;
    relationType: string;
  }>;
}

const NODE_W = 224;
const NODE_H = 88;

export function RoadmapVisualizerClient({
  detail,
  initialTopicSlug,
  isAuthenticated,
}: {
  detail: VisualizerDetail;
  initialTopicSlug?: string;
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const [topics, setTopics] = React.useState<VisualizerTopic[]>(detail.topics);
  const [viewMode, setViewMode] = React.useState<"graph" | "stages">("graph");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "remaining" | "completed">("all");
  const [nodeSearch, setNodeSearch] = React.useState("");
  const [zoom, setZoom] = React.useState(0.85);
  const [roadmapSaved, setRoadmapSaved] = React.useState(detail.roadmap.isSaved);
  const [selectedId, setSelectedId] = React.useState<number>(() => {
    const matched = initialTopicSlug
      ? detail.topics.find((t) => t.slug === initialTopicSlug)
      : null;
    return matched?.id ?? detail.topics[0]?.id ?? 0;
  });
  const [savingStatus, setSavingStatus] = React.useState(false);
  const [sheetStatus, setSheetStatus] = React.useState<ActionButtonStatus>("idle");
  const [noteDraft, setNoteDraft] = React.useState("");

  const selectedTopic = topics.find((t) => t.id === selectedId) ?? topics[0] ?? null;

  React.useEffect(() => {
    if (selectedTopic) {
      setNoteDraft(selectedTopic.userNotes ?? "");
    }
  }, [selectedTopic]);

  const completedCount = topics.filter((t) => t.status === "completed").length;
  const completionPct =
    topics.length > 0 ? Math.round((completedCount / topics.length) * 100) : 0;

  const topicMap = React.useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);

  const canvasBounds = React.useMemo(() => {
    let maxX = 900;
    let maxY = 480;
    for (const t of topics) {
      maxX = Math.max(maxX, t.posX + NODE_W + 90);
      maxY = Math.max(maxY, t.posY + NODE_H + 90);
    }
    return { width: maxX, height: maxY };
  }, [topics]);

  function getPrerequisitesFor(topicId: number): VisualizerTopic[] {
    return detail.dependencies
      .filter((d) => d.topicId === topicId)
      .map((d) => topicMap.get(d.prerequisiteTopicId))
      .filter((t): t is VisualizerTopic => Boolean(t));
  }

  function hasPendingPrereqs(topicId: number): boolean {
    const prereqs = getPrerequisitesFor(topicId);
    return prereqs.some((p) => p.status !== "completed");
  }

  const visibleTopicIds = React.useMemo(() => {
    return new Set(
      topics
        .filter((t) => {
          if (statusFilter === "remaining" && t.status === "completed") return false;
          if (statusFilter === "completed" && t.status !== "completed") return false;
          if (nodeSearch.trim()) {
            const q = nodeSearch.toLowerCase();
            return (
              t.title.toLowerCase().includes(q) ||
              t.summary.toLowerCase().includes(q)
            );
          }
          return true;
        })
        .map((t) => t.id)
    );
  }, [topics, statusFilter, nodeSearch]);

  async function updateTopicState(status: RoadmapNodeStatus, customNotes?: string) {
    if (!selectedTopic) return;
    if (!isAuthenticated) {
      toast.info("Sign in to persist roadmap progress and earn XP.");
      router.push(`/login?next=${encodeURIComponent(`/roadmaps/${detail.roadmap.slug}`)}`);
      return;
    }

    setSavingStatus(true);
    try {
      const res = await fetch("/api/roadmaps/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topicId: selectedTopic.id,
          status,
          notes: customNotes ?? noteDraft,
        }),
      });
      const json = (await res.json()) as {
        error?: string;
        xpResult?: { awarded: boolean; unlockedAchievements: string[] } | null;
      };
      if (!res.ok) throw new Error(json.error ?? "Failed to update topic.");

      setTopics((prev) =>
        prev.map((t) =>
          t.id === selectedTopic.id
            ? { ...t, status, userNotes: customNotes ?? noteDraft }
            : t
        )
      );

      if (json.xpResult?.awarded) {
        toast.success(`+${selectedTopic.xpReward} XP earned for ${selectedTopic.title}`);
        if (json.xpResult.unlockedAchievements.length > 0) {
          toast.success(`Achievement unlocked: ${json.xpResult.unlockedAchievements.join(", ")}`);
        }
      } else {
        toast.success("Topic progress updated");
      }
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update progress.");
    } finally {
      setSavingStatus(false);
    }
  }

  async function generateStudySheet() {
    if (!selectedTopic) return;
    if (!isAuthenticated) {
      toast.info("Sign in to generate personalized AI study sheets.");
      return;
    }
    setSheetStatus("running");
    try {
      const res = await fetch("/api/ai/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "study_sheet",
          payload: {
            topicSlug: selectedTopic.slug,
            topicTitle: selectedTopic.title,
          },
        }),
      });
      const data = (await res.json()) as { error?: string; sheet?: { title: string } };
      if (!res.ok) throw new Error(data.error ?? "Generation failed");
      setSheetStatus("success");
      toast.success(`Saved study sheet "${data.sheet?.title ?? selectedTopic.title}" + 3 flashcards!`);
      setTimeout(() => setSheetStatus("idle"), 1800);
    } catch (err) {
      setSheetStatus("error");
      toast.error(err instanceof Error ? err.message : "AI generation failed.");
      setTimeout(() => setSheetStatus("idle"), 2000);
    }
  }

  async function toggleSaveRoadmap() {
    if (!isAuthenticated) {
      toast.info("Sign in to bookmark roadmaps.");
      return;
    }
    const res = await fetch("/api/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemType: "roadmap",
        itemSlug: detail.roadmap.slug,
        title: detail.roadmap.title,
        href: `/roadmaps/${detail.roadmap.slug}`,
      }),
    });
    if (res.ok) {
      const d = (await res.json()) as { saved: boolean };
      setRoadmapSaved(d.saved);
      toast.success(d.saved ? "Roadmap bookmarked" : "Removed bookmark");
    }
  }

  async function toggleSaveTopic() {
    if (!selectedTopic || !isAuthenticated) {
      toast.info("Sign in to save topics.");
      return;
    }
    const res = await fetch("/api/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemType: "topic",
        itemSlug: selectedTopic.slug,
        title: selectedTopic.title,
        href: `/roadmaps/${detail.roadmap.slug}?topic=${selectedTopic.slug}`,
      }),
    });
    if (res.ok) {
      const d = (await res.json()) as { saved: boolean };
      setTopics((prev) =>
        prev.map((t) => (t.id === selectedTopic.id ? { ...t, isSaved: d.saved } : t))
      );
      toast.success(d.saved ? "Topic saved" : "Topic removed from saved");
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Overview */}
      <div className="flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs text-muted-foreground">
              <Link href="/roadmaps">
                <ArrowLeft className="h-3.5 w-3.5" />
                All Roadmaps
              </Link>
            </Button>
            <Badge variant="outline" className="text-[10px] uppercase">
              {detail.roadmap.category}
            </Badge>
            <Badge variant="secondary" className="text-[10px]">
              {detail.roadmap.difficulty}
            </Badge>
          </div>
          <h1 className="type-display">{detail.roadmap.title}</h1>
          <p className="type-secondary max-w-3xl">{detail.roadmap.description}</p>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              Est. {detail.roadmap.estHours} hrs
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5" />
              {completedCount}/{topics.length} nodes complete
            </span>
            {detail.roadmap.prerequisites.length > 0 ? (
              <span>Prereqs: {detail.roadmap.prerequisites.join(" · ")}</span>
            ) : null}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <LiquidHeart
            liked={roadmapSaved}
            onToggle={toggleSaveRoadmap}
            label="Save roadmap"
          />
          <RoadmapProgress
            progress={completionPct}
            isCompleted={completionPct === 100}
            className="h-20 w-20"
          />
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="hidden md:block">
            <TapPillGlide
              options={[
                { value: "graph", label: "Dependency Graph" },
                { value: "stages", label: "Stage List" },
              ]}
              value={viewMode}
              onChange={setViewMode}
              ariaLabel="Roadmap layout view"
            />
          </div>

          <TapPillGlide
            options={[
              { value: "all", label: "All", count: topics.length },
              { value: "remaining", label: "Remaining", count: topics.length - completedCount },
              { value: "completed", label: "Completed", count: completedCount },
            ]}
            value={statusFilter}
            onChange={setStatusFilter}
            ariaLabel="Node status filter"
          />
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-48 sm:w-60">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              value={nodeSearch}
              onChange={(e) => setNodeSearch(e.target.value)}
              placeholder="Find node…"
              className="h-8 pl-8 text-xs"
            />
          </div>

          {viewMode === "graph" ? (
            <div className="hidden items-center gap-1 rounded-md border border-border bg-surface p-0.5 md:flex">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.1).toFixed(2))))}
                aria-label="Zoom out graph"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <span className="w-11 text-center font-mono text-[11px] tabular-nums text-muted-foreground">
                {Math.round(zoom * 100)}%
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setZoom((z) => Math.min(1.3, Number((z + 0.1).toFixed(2))))}
                aria-label="Zoom in graph"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setZoom(0.85)}
                title="Fit to screen"
                aria-label="Fit roadmap graph to screen"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Main Split: Interactive Canvas/Stages + Contextual Node Drawer */}
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          {/* Desktop Interactive SVG Graph Canvas */}
          {viewMode === "graph" ? (
            <div className="hidden overflow-hidden rounded-lg border border-border bg-surface md:block">
              <div className="flex items-center justify-between border-b border-border bg-surface-elevated/60 px-4 py-2 text-[11px] text-muted-foreground">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--success)]" />
                    Completed
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                    In progress / Selected
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full border border-dashed border-[var(--warning)]" />
                    Milestone / Prereq recommended
                  </span>
                </div>
                <span className="font-mono text-[10px]">
                  Click any node to inspect details & AI actions
                </span>
              </div>

              <div className="relative h-[540px] overflow-auto bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:20px_20px]">
                <div
                  className="relative origin-top-left"
                  style={{
                    width: canvasBounds.width,
                    height: canvasBounds.height,
                    transform: `scale(${zoom})`,
                  }}
                >
                  {/* Dependency Edge Layer */}
                  <svg
                    width={canvasBounds.width}
                    height={canvasBounds.height}
                    className="pointer-events-none absolute inset-0"
                  >
                    {detail.dependencies.map((dep) => {
                      const from = topicMap.get(dep.prerequisiteTopicId);
                      const to = topicMap.get(dep.topicId);
                      if (!from || !to) return null;
                      const x1 = from.posX + NODE_W;
                      const y1 = from.posY + NODE_H / 2;
                      const x2 = to.posX;
                      const y2 = to.posY + NODE_H / 2;
                      const mx = (x1 + x2) / 2;
                      const activeEdge = from.status === "completed";
                      return (
                        <path
                          key={dep.id}
                          d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                          fill="none"
                          stroke={activeEdge ? "var(--success)" : "var(--border)"}
                          strokeWidth={activeEdge ? 2.2 : 1.6}
                          strokeDasharray={activeEdge ? undefined : "5 4"}
                          opacity={
                            visibleTopicIds.has(from.id) && visibleTopicIds.has(to.id) ? 0.9 : 0.2
                          }
                        />
                      );
                    })}
                  </svg>

                  {/* Node Cards Layer */}
                  {topics.map((node) => {
                    const isSelected = node.id === selectedTopic?.id;
                    const dimmed = !visibleTopicIds.has(node.id);
                    const pendingPrereq = hasPendingPrereqs(node.id);

                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setSelectedId(node.id)}
                        style={{
                          left: node.posX,
                          top: node.posY,
                          width: NODE_W,
                          height: NODE_H,
                        }}
                        className={cn(
                          "absolute flex flex-col justify-between rounded-lg border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
                          node.status === "completed"
                            ? "border-[var(--success)]/50 bg-[var(--success)]/8"
                            : node.status === "in_progress"
                              ? "border-primary/60 bg-primary/10"
                              : "border-border bg-surface hover:border-primary/45",
                          isSelected && "ring-2 ring-primary shadow-md",
                          dimmed && "opacity-30"
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="line-clamp-2 text-xs font-semibold leading-snug text-foreground">
                            {node.title}
                          </span>
                          {node.status === "completed" ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
                          ) : node.nodeKind === "milestone" ? (
                            <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--warning)]" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          )}
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-muted-foreground tabular-nums">
                          <span>
                            {node.estMinutes}m · +{node.xpReward} XP
                          </span>
                          <span className="rounded bg-surface-elevated px-1.5 py-0.5 capitalize">
                            {pendingPrereq && node.status === "not_started"
                              ? "Prereq ready"
                              : node.nodeKind}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Compact Interactive Minimap */}
                <div className="sticky bottom-3 left-3 z-20 hidden w-44 rounded-md border border-border bg-surface/95 p-2 shadow-md backdrop-blur-sm xl:block">
                  <div className="mb-1 flex items-center justify-between text-[10px] font-medium text-muted-foreground">
                    <span>Overview Minimap</span>
                    <span className="tabular-nums">{topics.length} nodes</span>
                  </div>
                  <svg
                    viewBox={`0 0 ${canvasBounds.width} ${canvasBounds.height}`}
                    className="h-16 w-full rounded bg-background/80"
                  >
                    {topics.map((t) => (
                      <rect
                        key={t.id}
                        x={t.posX}
                        y={t.posY}
                        width={NODE_W}
                        height={NODE_H}
                        rx="12"
                        fill={
                          t.id === selectedTopic?.id
                            ? "var(--primary)"
                            : t.status === "completed"
                              ? "var(--success)"
                              : "var(--muted-foreground)"
                        }
                        fillOpacity={t.id === selectedTopic?.id ? 1 : 0.45}
                      />
                    ))}
                  </svg>
                </div>
              </div>
            </div>
          ) : null}

          {/* Structured Stage List (Mobile always visible, Desktop when "Stage List" selected) */}
          <div className={cn("space-y-4", viewMode === "graph" ? "md:hidden" : "block")}>
            {detail.stages.map((stage) => {
              const stageModules = detail.modules.filter((m) => m.stageId === stage.id);
              const stageTopics = topics.filter(
                (t) => t.stageId === stage.id && visibleTopicIds.has(t.id)
              );
              const stageCompleted = stageTopics.filter((t) => t.status === "completed").length;

              return (
                <section
                  key={stage.id}
                  className="rounded-lg border border-border bg-surface p-4"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <h2 className="type-card">{stage.title}</h2>
                      <p className="type-meta">{stage.description}</p>
                    </div>
                    <Badge variant="outline" className="tabular-nums text-[11px]">
                      {stageCompleted}/{stageTopics.length} done · Milestone: {stage.milestoneTitle}
                    </Badge>
                  </div>

                  <div className="space-y-3">
                    {stageModules.map((mod) => {
                      const modTopics = stageTopics.filter((t) => t.moduleId === mod.id);
                      if (modTopics.length === 0) return null;
                      return (
                        <div key={mod.id} className="space-y-2">
                          <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                            {mod.title}
                          </h3>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {modTopics.map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => setSelectedId(t.id)}
                                className={cn(
                                  "flex items-center justify-between gap-3 rounded-md border p-3 text-left transition-colors",
                                  t.id === selectedTopic?.id
                                    ? "border-primary bg-primary/10"
                                    : "border-border bg-surface-elevated/50 hover:border-primary/40"
                                )}
                              >
                                <div className="min-w-0">
                                  <div className="truncate text-xs font-medium text-foreground">
                                    {t.title}
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                                    {t.estMinutes}m · +{t.xpReward} XP
                                  </div>
                                </div>
                                {t.status === "completed" ? (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
                                ) : (
                                  <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />
                                )}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>

        {/* Contextual Node Detail Drawer / Inspector */}
        <aside className="h-fit rounded-lg border border-border bg-surface p-5 xl:sticky xl:top-20">
          {selectedTopic ? (
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {selectedTopic.nodeKind}
                    </Badge>
                    <Badge variant="secondary" className="text-[10px]">
                      {selectedTopic.difficulty}
                    </Badge>
                    <span className="font-mono text-[11px] font-medium text-primary tabular-nums">
                      +{selectedTopic.xpReward} XP
                    </span>
                  </div>
                  <h2 className="type-section pt-1">{selectedTopic.title}</h2>
                </div>
                <LiquidHeart
                  liked={selectedTopic.isSaved}
                  onToggle={toggleSaveTopic}
                  label="Bookmark topic"
                />
              </div>

              <div className="space-y-2 text-xs">
                <p className="leading-relaxed text-foreground">{selectedTopic.summary}</p>
                <div className="rounded-md border border-border bg-surface-elevated p-3">
                  <div className="mb-1 text-[11px] font-semibold text-foreground">Why it matters</div>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    {selectedTopic.whyItMatters}
                  </p>
                </div>
              </div>

              {/* Prerequisites */}
              {getPrerequisitesFor(selectedTopic.id).length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                    Prerequisites
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {getPrerequisitesFor(selectedTopic.id).map((pr) => (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() => setSelectedId(pr.id)}
                        className="inline-flex items-center gap-1.5 rounded border border-border bg-surface-elevated px-2 py-1 text-[11px] hover:border-primary/40"
                      >
                        {pr.status === "completed" ? (
                          <CheckCircle2 className="h-3 w-3 text-[var(--success)]" />
                        ) : (
                          <Circle className="h-3 w-3 text-muted-foreground" />
                        )}
                        <span>{pr.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {/* Status Controls */}
              <div className="space-y-2 border-t border-border pt-4">
                <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Node Progress
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(["not_started", "in_progress", "completed"] as const).map((st) => (
                    <Button
                      key={st}
                      size="sm"
                      disabled={savingStatus}
                      variant={selectedTopic.status === st ? "default" : "outline"}
                      onClick={() => void updateTopicState(st)}
                      className="h-8 text-[11px] capitalize"
                    >
                      {st.replace("_", " ")}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Resources & Practice Prompts */}
              <div className="space-y-2.5 border-t border-border pt-4">
                <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  <BookOpen className="h-3.5 w-3.5" />
                  Resources & Practice Drills
                </div>
                <ul className="space-y-1.5">
                  {selectedTopic.resources.map((res, idx) => (
                    <li
                      key={idx}
                      className="rounded-md border border-border bg-background/60 px-3 py-2 text-[11px]"
                    >
                      <div className="font-medium text-foreground">{res.title}</div>
                      <div className="text-muted-foreground">{res.summary}</div>
                    </li>
                  ))}
                </ul>
                {selectedTopic.practicePrompts.length > 0 ? (
                  <div className="space-y-1 pt-1">
                    {selectedTopic.practicePrompts.map((pr, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-[11px] text-muted-foreground">
                        <Zap className="mt-0.5 h-3 w-3 shrink-0 text-primary" />
                        <span>{pr}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Quick Notes + AI Triggers */}
              <div className="space-y-2.5 border-t border-border pt-4">
                <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Your Study Notes
                </label>
                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  rows={3}
                  placeholder="Capture key invariants, mistakes, or links…"
                  className="w-full rounded-md border border-border bg-background p-2.5 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={savingStatus}
                    onClick={() => void updateTopicState(selectedTopic.status, noteDraft)}
                    className="text-xs"
                  >
                    Save notes
                  </Button>
                  <ButtonToProgress
                    idleLabel="AI Study Sheet"
                    runningLabel="Generating…"
                    successLabel="Saved +3 cards"
                    icon={<Sparkles className="h-3.5 w-3.5" />}
                    status={sheetStatus}
                    onAction={generateStudySheet}
                  />
                  <Button asChild size="sm" variant="outline" className="text-xs">
                    <Link
                      href={`/assistant?context=roadmap&slug=${encodeURIComponent(selectedTopic.slug)}&topic=${encodeURIComponent(selectedTopic.title)}`}
                    >
                      <Bot className="h-3.5 w-3.5" />
                      Ask AI
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <p className="type-secondary">Select a topic node to inspect its curriculum details.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
