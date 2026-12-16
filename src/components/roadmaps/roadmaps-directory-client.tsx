"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Clock, Layers, Search, Sparkles } from "lucide-react";
import {
  LiquidHeart,
  TapPillGlide,
  VelocityTilt,
} from "@/components/interactions";
import { RoadmapProgress } from "@/components/rive/scenes/RoadmapProgress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export interface RoadmapSummaryItem {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  difficulty: string;
  estHours: number;
  tags: string[];
  isFeatured: boolean;
  totalTopics: number;
  completedTopics: number;
  inProgressTopics: number;
  completionPercent: number;
  isSaved?: boolean;
}

const CATEGORY_TABS = [
  { value: "all", label: "All Tracks" },
  { value: "web", label: "Web & Full-Stack" },
  { value: "mobile", label: "Mobile & Android" },
  { value: "systems", label: "Systems & DevOps" },
  { value: "ai-data", label: "AI & Data" },
  { value: "core", label: "Core CS & Languages" },
];

function matchesGroup(category: string, tab: string): boolean {
  if (tab === "all") return true;
  if (tab === "web") return ["frontend", "backend", "fullstack"].includes(category);
  if (tab === "mobile") return ["flutter-mobile", "android"].includes(category);
  if (tab === "systems") return ["system-design", "devops-cloud", "cybersecurity"].includes(category);
  if (tab === "ai-data") return ["ai-ml", "data-engineering"].includes(category);
  if (tab === "core") return ["languages", "cs-fundamentals"].includes(category);
  return true;
}

export function RoadmapsDirectoryClient({
  roadmaps,
  isAuthenticated,
}: {
  roadmaps: RoadmapSummaryItem[];
  isAuthenticated: boolean;
}) {
  const [tab, setTab] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [savedSlugs, setSavedSlugs] = React.useState<Set<string>>(
    () => new Set(roadmaps.filter((r) => r.isSaved).map((r) => r.slug))
  );

  const filtered = roadmaps.filter((r) => {
    if (!matchesGroup(r.category, tab)) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      r.title.toLowerCase().includes(q) ||
      r.subtitle.toLowerCase().includes(q) ||
      r.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  const featured = roadmaps.filter((r) => r.isFeatured).slice(0, 3);

  async function toggleBookmark(item: RoadmapSummaryItem) {
    if (!isAuthenticated) {
      toast.info("Sign in to save favorite roadmaps.");
      return;
    }
    const res = await fetch("/api/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemType: "roadmap",
        itemSlug: item.slug,
        title: item.title,
        href: `/roadmaps/${item.slug}`,
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { saved: boolean };
      setSavedSlugs((prev) => {
        const next = new Set(prev);
        if (data.saved) next.add(item.slug);
        else next.delete(item.slug);
        return next;
      });
      toast.success(data.saved ? "Roadmap bookmarked" : "Removed from saved");
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-border pb-6 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5">
          <p className="type-label text-primary">Interactive Skill Trees · 12 Engineering Tracks</p>
          <h1 className="type-display">Developer Roadmaps</h1>
          <p className="type-secondary max-w-2xl">
            Explore prerequisite dependency graphs across Frontend, Backend, Mobile, AI, Cloud,
            System Design, and Core CS. Track node completion, generate AI study sheets, and earn XP.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter tracks or technologies…"
            className="pl-9 text-xs"
          />
        </div>
      </div>

      {/* Featured Roadmaps with selective VelocityTilt */}
      {!search.trim() && tab === "all" ? (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <h2 className="type-section">Featured Pathways</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {featured.map((rm) => (
              <VelocityTilt key={rm.id}>
                <div className="flex h-full flex-col justify-between rounded-lg border border-border bg-surface p-5 shadow-xs transition-colors hover:border-primary/40">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] uppercase">
                          {rm.category}
                        </Badge>
                        <Badge variant="secondary" className="text-[10px]">
                          {rm.difficulty}
                        </Badge>
                      </div>
                      <h3 className="type-card text-base">{rm.title}</h3>
                      <p className="type-secondary line-clamp-2 text-xs">{rm.subtitle}</p>
                    </div>
                    <RoadmapProgress
                      progress={rm.completionPercent}
                      isCompleted={rm.completionPercent === 100}
                      className="h-14 w-14"
                    />
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                    <div className="flex items-center gap-3 text-[11px] text-muted-foreground tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Layers className="h-3.5 w-3.5" />
                        {rm.completedTopics}/{rm.totalTopics} nodes
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {rm.estHours}h
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <LiquidHeart
                        liked={savedSlugs.has(rm.slug)}
                        onToggle={() => toggleBookmark(rm)}
                        label={`Bookmark ${rm.title}`}
                      />
                      <Button asChild size="sm" variant="outline" className="h-7 px-2.5 text-xs">
                        <Link href={`/roadmaps/${rm.slug}`}>
                          Open
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </VelocityTilt>
            ))}
          </div>
        </section>
      ) : null}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TapPillGlide
          options={CATEGORY_TABS}
          value={tab}
          onChange={setTab}
          ariaLabel="Roadmap category filter"
        />
        <span className="type-meta tabular-nums">{filtered.length} roadmaps shown</span>
      </div>

      {/* Full Directory */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((rm) => (
          <div
            key={rm.id}
            className="flex flex-col justify-between rounded-lg border border-border bg-surface p-4 transition-colors hover:border-primary/40"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="type-card">{rm.title}</h3>
                  <p className="mt-1 type-secondary text-xs">{rm.subtitle}</p>
                </div>
                <LiquidHeart
                  liked={savedSlugs.has(rm.slug)}
                  onToggle={() => toggleBookmark(rm)}
                  label={`Save ${rm.title}`}
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {rm.tags.slice(0, 4).map((tag) => (
                  <span
                    key={tag}
                    className="rounded border border-border bg-surface-elevated px-2 py-0.5 text-[10px] text-muted-foreground"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-border pt-3">
              <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>
                  {rm.completedTopics} / {rm.totalTopics} completed
                </span>
                <span>{rm.estHours} hrs</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${rm.completionPercent}%` }}
                />
              </div>
              <Button asChild size="sm" className="mt-2 w-full">
                <Link href={`/roadmaps/${rm.slug}`}>
                  Explore dependency graph
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
