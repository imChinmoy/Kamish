"use client";

import * as React from "react";
import Link from "next/link";
import { BookOpen, Bot, CheckSquare, Clock, Sparkles } from "lucide-react";
import {
  ButtonToProgress,
  LiquidHeart,
  TapPillGlide,
  type ActionButtonStatus,
} from "@/components/interactions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export interface LearningResourceItem {
  id: number;
  slug: string;
  title: string;
  category: string;
  topicSlug: string;
  resourceType: string;
  difficulty: string;
  summary: string;
  contentMarkdown: string;
  comparisons: Array<{ aspect: string; optionA: string; optionB: string }>;
  checklist: string[];
  codeSnippet: string;
  estMinutes: number;
  isSaved?: boolean;
}

export function LearnHubClient({
  resources,
  initialSlug,
  isAuthenticated,
}: {
  resources: LearningResourceItem[];
  initialSlug?: string;
  isAuthenticated: boolean;
}) {
  const [filter, setFilter] = React.useState("all");
  const [selected, setSelected] = React.useState<LearningResourceItem>(
    resources.find((r) => r.slug === initialSlug) ?? resources[0]
  );
  const [savedSlugs, setSavedSlugs] = React.useState<Set<string>>(
    () => new Set(resources.filter((r) => r.isSaved).map((r) => r.slug))
  );
  const [checkedItems, setCheckedItems] = React.useState<Record<string, boolean>>({});
  const [sheetStatus, setSheetStatus] = React.useState<ActionButtonStatus>("idle");

  const visible = resources.filter((r) => filter === "all" || r.resourceType === filter);

  async function toggleSave(item: LearningResourceItem) {
    if (!isAuthenticated) {
      toast.info("Sign in to bookmark guides.");
      return;
    }
    const res = await fetch("/api/saved", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemType: "resource",
        itemSlug: item.slug,
        title: item.title,
        href: `/learn?slug=${encodeURIComponent(item.slug)}`,
      }),
    });
    if (res.ok) {
      const d = (await res.json()) as { saved: boolean };
      setSavedSlugs((prev) => {
        const next = new Set(prev);
        if (d.saved) next.add(item.slug);
        else next.delete(item.slug);
        return next;
      });
      toast.success(d.saved ? "Saved to bookmarks" : "Removed from saved");
    }
  }

  async function createAiSheet() {
    if (!selected || !isAuthenticated) {
      toast.info("Sign in to save AI study sheets.");
      return;
    }
    setSheetStatus("running");
    try {
      const res = await fetch("/api/ai/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "study_sheet",
          payload: { topicSlug: selected.topicSlug, topicTitle: selected.title },
        }),
      });
      if (!res.ok) throw new Error("Failed");
      setSheetStatus("success");
      toast.success("Study sheet & flashcards added to Revision Center");
      setTimeout(() => setSheetStatus("idle"), 1500);
    } catch {
      setSheetStatus("error");
      toast.error("Could not generate study sheet.");
      setTimeout(() => setSheetStatus("idle"), 2000);
    }
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-border pb-5">
        <p className="type-label text-primary">Interactive Frameworks, Comparisons & Checklists</p>
        <h1 className="type-display">Development Learning Hub</h1>
        <p className="type-secondary max-w-2xl">
          Concise engineering references covering concept comparisons, production implementation
          checklists, idiomatic snippets, and AI revision synthesis.
        </p>
      </div>

      <TapPillGlide
        options={[
          { value: "all", label: "All Formats" },
          { value: "comparison", label: "Comparisons" },
          { value: "checklist", label: "Checklists" },
          { value: "architecture", label: "Architecture" },
          { value: "pattern", label: "Patterns" },
        ]}
        value={filter}
        onChange={setFilter}
        ariaLabel="Resource format filter"
      />

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <aside className="space-y-2.5">
          {visible.map((r) => (
            <button
              key={r.slug}
              type="button"
              onClick={() => setSelected(r)}
              className={cn(
                "w-full rounded-lg border p-3.5 text-left transition-colors",
                selected?.slug === r.slug
                  ? "border-primary bg-primary/10"
                  : "border-border bg-surface hover:border-primary/40"
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <Badge variant="outline" className="text-[10px] capitalize">
                  {r.resourceType}
                </Badge>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {r.estMinutes}m
                </span>
              </div>
              <div className="mt-1.5 text-xs font-semibold text-foreground">{r.title}</div>
              <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{r.summary}</p>
            </button>
          ))}
        </aside>

        {selected ? (
          <article className="space-y-5 rounded-lg border border-border bg-surface p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-primary">
                  <BookOpen className="h-3.5 w-3.5" />
                  <span className="uppercase">{selected.category}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 text-muted-foreground">
                    <Clock className="h-3 w-3" /> {selected.estMinutes} min read
                  </span>
                </div>
                <h2 className="type-page mt-1">{selected.title}</h2>
                <p className="type-secondary mt-1">{selected.summary}</p>
              </div>
              <LiquidHeart
                liked={savedSlugs.has(selected.slug)}
                onToggle={() => toggleSave(selected)}
                label="Bookmark resource"
              />
            </div>

            <div className="type-body whitespace-pre-wrap text-foreground">
              {selected.contentMarkdown}
            </div>

            {selected.comparisons.length > 0 ? (
              <div className="space-y-2">
                <h3 className="type-card">Concept Trade-Off Comparison</h3>
                <div className="overflow-x-auto rounded-md border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border bg-surface-elevated">
                      <tr>
                        <th className="px-3 py-2 font-medium">Dimension</th>
                        <th className="px-3 py-2 font-medium">Approach A</th>
                        <th className="px-3 py-2 font-medium">Approach B</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {selected.comparisons.map((row, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-medium text-foreground">{row.aspect}</td>
                          <td className="px-3 py-2 text-muted-foreground">{row.optionA}</td>
                          <td className="px-3 py-2 text-muted-foreground">{row.optionB}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            {selected.codeSnippet ? (
              <div className="space-y-1.5">
                <h3 className="type-card">Production Reference Snippet</h3>
                <pre className="type-code overflow-x-auto rounded-md border border-border bg-background p-3.5 text-foreground">
                  <code>{selected.codeSnippet}</code>
                </pre>
              </div>
            ) : null}

            {selected.checklist.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 type-card">
                  <CheckSquare className="h-4 w-4 text-primary" />
                  <span>Implementation Checklist</span>
                </div>
                <div className="space-y-1.5">
                  {selected.checklist.map((item, idx) => {
                    const key = `${selected.slug}:${idx}`;
                    const checked = Boolean(checkedItems[key]);
                    return (
                      <label
                        key={key}
                        className="flex cursor-pointer items-center gap-2.5 rounded-md border border-border bg-surface-elevated/40 px-3 py-2 text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setCheckedItems((prev) => ({ ...prev, [key]: !checked }))
                          }
                          className="h-3.5 w-3.5 accent-primary"
                        />
                        <span className={checked ? "line-through text-muted-foreground" : ""}>
                          {item}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
              <ButtonToProgress
                idleLabel="Generate AI Study Sheet"
                runningLabel="Generating…"
                successLabel="Saved!"
                icon={<Sparkles className="h-3.5 w-3.5" />}
                status={sheetStatus}
                onAction={createAiSheet}
              />
              <Button asChild size="sm" variant="outline">
                <Link
                  href={`/assistant?context=general&topic=${encodeURIComponent(selected.title)}`}
                >
                  <Bot className="h-3.5 w-3.5" />
                  Discuss with AI Mentor
                </Link>
              </Button>
            </div>
          </article>
        ) : null}
      </div>
    </div>
  );
}
