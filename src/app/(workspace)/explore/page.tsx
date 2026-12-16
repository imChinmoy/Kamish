import Link from "next/link";
import { ArrowRight, BookOpen, Briefcase, Code2, FolderGit2, Map, Network } from "lucide-react";
import { db, hasConfiguredDatabaseUrl, schema } from "@/lib/db";
import { asc } from "drizzle-orm";
import { RedisKeys, cacheGetOrSet } from "@/lib/redis";
import { Badge } from "@/components/ui/badge";
import {
  LEARNING_RESOURCES_CATALOG,
  PLACEMENT_TRACKS_CATALOG,
  PROJECTS_CATALOG,
  ROADMAP_CATALOG,
} from "@/lib/curriculum/kamish-catalog";

export const dynamic = "force-dynamic";

export default async function ExplorePage() {
  let roadmaps = ROADMAP_CATALOG.slice(0, 6).map((r) => ({
    slug: r.slug,
    title: r.title,
    subtitle: r.subtitle,
    category: r.category,
    estHours: r.estHours,
  }));
  let resources: Array<{
    slug: string;
    title: string;
    summary: string;
    resourceType: string;
  }> = LEARNING_RESOURCES_CATALOG.slice(0, 4);
  let projects: Array<{
    slug: string;
    title: string;
    tagline: string;
    estHours: number;
  }> = PROJECTS_CATALOG.slice(0, 4);
  let placements: Array<{
    slug: string;
    title: string;
    trackKind: string;
  }> = PLACEMENT_TRACKS_CATALOG.slice(0, 4);

  if (hasConfiguredDatabaseUrl()) {
    try {
      const cachedExplore = await cacheGetOrSet(
        RedisKeys.catalogExplore(),
        { ttlSeconds: 1800, swrSeconds: 300 },
        async () => {
          const [rm, res, pr, pl] = await Promise.all([
            db
              .select({
                slug: schema.roadmaps.slug,
                title: schema.roadmaps.title,
                subtitle: schema.roadmaps.subtitle,
                category: schema.roadmaps.category,
                estHours: schema.roadmaps.estHours,
              })
              .from(schema.roadmaps)
              .orderBy(asc(schema.roadmaps.displayOrder))
              .limit(6),
            db
              .select({
                slug: schema.learningResources.slug,
                title: schema.learningResources.title,
                summary: schema.learningResources.summary,
                resourceType: schema.learningResources.resourceType,
              })
              .from(schema.learningResources)
              .limit(4),
            db
              .select({
                slug: schema.projects.slug,
                title: schema.projects.title,
                tagline: schema.projects.tagline,
                estHours: schema.projects.estHours,
              })
              .from(schema.projects)
              .limit(4),
            db
              .select({
                slug: schema.placementTracks.slug,
                title: schema.placementTracks.title,
                trackKind: schema.placementTracks.trackKind,
              })
              .from(schema.placementTracks)
              .limit(4),
          ]);
          return { rm, res, pr, pl };
        }
      );
      if (cachedExplore.rm.length > 0) roadmaps = cachedExplore.rm;
      if (cachedExplore.res.length > 0) resources = cachedExplore.res;
      if (cachedExplore.pr.length > 0) projects = cachedExplore.pr;
      if (cachedExplore.pl.length > 0) placements = cachedExplore.pl;
    } catch {
      // keep fallback
    }
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-5">
        <p className="type-label text-primary">Unified Discovery</p>
        <h1 className="type-display mt-1">Explore KAMISH</h1>
        <p className="type-secondary mt-1 max-w-2xl">
          Jump straight into any engineering track, architecture reference guide, portfolio project,
          or placement preparation pathway.
        </p>
      </div>

      {/* Roadmaps Highlights */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Map className="h-4 w-4 text-primary" />
            <h2 className="type-section">Developer Roadmaps</h2>
          </div>
          <Link href="/roadmaps" className="text-xs font-medium text-primary hover:underline">
            All 12 roadmaps →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {roadmaps.map((r) => (
            <Link
              key={r.slug}
              href={`/roadmaps/${r.slug}`}
              className="flex flex-col justify-between rounded-[var(--radius-md)] border border-border/80 bg-surface p-4 kamish-clay-interactive"
            >
              <div>
                <div className="flex items-center justify-between">
                  <Badge variant="outline" className="text-[10px] uppercase">
                    {r.category}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {r.estHours}h
                  </span>
                </div>
                <h3 className="mt-2 type-card">{r.title}</h3>
                <p className="mt-1 type-secondary text-xs">{r.subtitle}</p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary">
                Open roadmap <ArrowRight className="h-3 w-3" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Guides + System Design + DSA */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" />
              <h2 className="type-section">Technical Guides & Comparisons</h2>
            </div>
            <Link href="/learn" className="text-xs font-medium text-primary hover:underline">
              Learning Hub →
            </Link>
          </div>
          <div className="space-y-3">
            {resources.map((res) => (
              <Link
                key={res.slug}
                href={`/learn?slug=${encodeURIComponent(res.slug)}`}
                className="block rounded-[var(--radius-md)] border border-border/80 bg-surface p-4 kamish-clay-interactive"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">{res.title}</span>
                  <Badge variant="secondary" className="text-[10px] capitalize">
                    {res.resourceType}
                  </Badge>
                </div>
                <p className="mt-1 type-secondary text-xs">{res.summary}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FolderGit2 className="h-4 w-4 text-primary" />
              <h2 className="type-section">Portfolio Projects</h2>
            </div>
            <Link href="/projects" className="text-xs font-medium text-primary hover:underline">
              All Projects →
            </Link>
          </div>
          <div className="space-y-3">
            {projects.map((p) => (
              <Link
                key={p.slug}
                href={`/projects?slug=${encodeURIComponent(p.slug)}`}
                className="block rounded-[var(--radius-md)] border border-border/80 bg-surface p-4 kamish-clay-interactive"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">{p.title}</span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {p.estHours}h
                  </span>
                </div>
                <p className="mt-1 type-secondary text-xs">{p.tagline}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>

      {/* Placement + Specialized Studios */}
      <section className="grid gap-4 md:grid-cols-3">
        <Link
          href="/dsa"
          className="rounded-[var(--radius-md)] border border-border/80 bg-surface p-5 kamish-clay-interactive"
        >
          <Code2 className="h-5 w-5 text-primary" />
          <h3 className="mt-3 type-card">DSA & Problem Solving Lab</h3>
          <p className="mt-1 type-secondary text-xs">
            Pattern mastery, weak-topic radar, and Groq-generated coding & MCQ drills.
          </p>
        </Link>
        <Link
          href="/system-design"
          className="rounded-[var(--radius-md)] border border-border/80 bg-surface p-5 kamish-clay-interactive"
        >
          <Network className="h-5 w-5 text-primary" />
          <h3 className="mt-3 type-card">System Design Studio</h3>
          <p className="mt-1 type-secondary text-xs">
            HLD/LLD drills, scalability numbers, databases, and interactive architecture review.
          </p>
        </Link>
        <Link
          href="/placement"
          className="rounded-[var(--radius-md)] border border-border/80 bg-surface p-5 kamish-clay-interactive"
        >
          <Briefcase className="h-5 w-5 text-primary" />
          <h3 className="mt-3 type-card">Placement Prep ({placements.length} tracks)</h3>
          <p className="mt-1 type-secondary text-xs">
            Quantitative aptitude, logical puzzles, STAR HR prep, AI resume critique, and mock rounds.
          </p>
        </Link>
      </section>
    </div>
  );
}
