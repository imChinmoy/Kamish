"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, Code2, Compass, FileText, FolderGit2, Loader2, Search, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useKamishTheme } from "@/components/theme/kamish-theme-provider";
import { SearchSkeleton } from "@/components/feedback/skeleton";
import { sanitizeInternalHref } from "@/lib/security";

export interface GlobalSearchResult {
  id: string;
  category: "Roadmap" | "Topic" | "Resource" | "Project" | "Study Sheet" | "Question" | "Placement";
  title: string;
  subtitle: string;
  href: string;
}

const RECENT_KEY = "kamish:recent-searches:v1";

function CategoryIcon({ category }: { category: GlobalSearchResult["category"] }) {
  switch (category) {
    case "Roadmap":
      return <Compass className="h-3.5 w-3.5 text-primary" />;
    case "Topic":
      return <Sparkles className="h-3.5 w-3.5 text-primary" />;
    case "Project":
      return <FolderGit2 className="h-3.5 w-3.5 text-[var(--success)]" />;
    case "Question":
      return <Code2 className="h-3.5 w-3.5 text-[var(--warning)]" />;
    case "Study Sheet":
      return <FileText className="h-3.5 w-3.5 text-primary" />;
    default:
      return <BookOpen className="h-3.5 w-3.5 text-muted-foreground" />;
  }
}

/** Expandable global search backed by live PostgreSQL `/api/search` queries. */
export function SearchExpand({ className }: { className?: string }) {
  const router = useRouter();
  const { reducedMotion } = useKamishTheme();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<GlobalSearchResult[]>([]);
  const [recent, setRecent] = React.useState<string[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const wrapperRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(RECENT_KEY);
      if (saved) setRecent(JSON.parse(saved) as string[]);
    } catch {
      // ignore
    }
  }, []);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
        setTimeout(() => inputRef.current?.focus(), 20);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  React.useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as { results: GlobalSearchResult[] };
          setResults(data.results ?? []);
          setActiveIndex(0);
        }
      } catch {
        // ignore abort errors
      } finally {
        setLoading(false);
      }
    }, 150);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, open]);

  function commitSelection(item: GlobalSearchResult) {
    const trimmed = query.trim();
    if (trimmed.length >= 2) {
      const nextRecent = [trimmed, ...recent.filter((r) => r !== trimmed)].slice(0, 5);
      setRecent(nextRecent);
      try {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(nextRecent));
      } catch {
        // ignore
      }
    }
    setOpen(false);
    router.push(sanitizeInternalHref(item.href, "/explore"));
  }

  return (
    <div ref={wrapperRef} className={cn("relative", className)}>
      {!open ? (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setTimeout(() => inputRef.current?.focus(), 20);
          }}
          className="inline-flex h-9 items-center gap-2 rounded-[var(--radius-md)] border border-border/80 bg-surface-elevated/80 px-3 text-[13px] font-medium text-muted-foreground shadow-[var(--clay-shadow)] transition-all hover:border-primary/40 hover:bg-surface-elevated hover:text-foreground"
        >
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline">Search roadmaps, DSA, docs…</span>
          <span className="sm:hidden">Search</span>
          <kbd className="hidden rounded border border-border/80 bg-background/80 px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground md:inline">
            Ctrl K
          </kbd>
        </button>
      ) : (
        <div
          className={cn(
            "relative flex h-9 w-[min(90vw,28rem)] items-center gap-2 rounded-[var(--radius-md)] border border-primary/50 bg-surface-elevated px-2.5 shadow-[var(--clay-shadow)]",
            !reducedMotion && "transition-all duration-200"
          )}
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />
          ) : (
            <Search className="h-3.5 w-3.5 shrink-0 text-primary" />
          )}
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) => Math.min(Math.max(0, results.length - 1), prev + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) => Math.max(0, prev - 1));
              } else if (e.key === "Enter" && results[activeIndex]) {
                e.preventDefault();
                commitSelection(results[activeIndex]);
              }
            }}
            placeholder="Search roadmaps, topics, projects, questions…"
            className="w-full bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="rounded p-0.5 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      )}

      {open ? (
        <div className="kamish-clay absolute right-0 top-11 z-50 w-[min(92vw,30rem)] overflow-hidden border border-border bg-popover shadow-2xl">
          {query.trim().length === 0 && recent.length > 0 ? (
            <div className="border-b border-border px-3 py-2">
              <div className="mb-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                Recent searches
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recent.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setQuery(item)}
                    className="rounded-[var(--radius-sm)] border border-border bg-surface px-2 py-0.5 text-[11px] text-foreground hover:border-primary/40"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="no-scrollbar max-h-80 overflow-y-auto p-1.5">
            {results.length === 0 ? (
              loading ? (
                <SearchSkeleton items={4} />
              ) : (
                <div className="px-3 py-6 text-center text-xs text-muted-foreground">
                  {query.trim()
                    ? `No matches found for "${query}".`
                    : "Start typing to search across KAMISH roadmaps, topics, guides, projects, and your study sheets."}
                </div>
              )
            ) : (
              results.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => commitSelection(item)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors",
                    idx === activeIndex ? "bg-primary/10 text-foreground" : "hover:bg-muted/60"
                  )}
                >
                  <CategoryIcon category={item.category} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-medium text-foreground">{item.title}</div>
                    <div className="truncate text-[11px] text-muted-foreground">
                      {item.category} · {item.subtitle}
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
