# KAMISH — Frontend & Database Performance Audit (`Phase 1`)

**Date:** 2026-12-16  
**Baseline Measurement (Production Build `next build`, 2026-12-16):**

| Route / Asset | Current Measured Size / Latency | Bottleneck Identified |
| :--- | :--- | :--- |
| **Shared First Load JS** | `103 kB` | Clean base, **but** `(workspace)` layout eagerly bundles `KamishLogoRive` -> `@rive-app/react-canvas` + fetches **`2.4 MB` `/rive/rive.wasm`** on every workspace route! |
| **`/login` & `/signup`** | **`335 kB` First Load JS** | Static import of `KamishLogoRive` pulls `@rive-app/react-canvas` into auth routes (`~232 kB` JS overhead above shared chunks!) |
| **`/planly/[slug]`** | **`273 kB` First Load JS** | Eagerly imports `recharts` (`BarChart`, `ResponsiveContainer`) at top-level even though the chart only appears inside an unopened Sprint Performance `<Dialog>` |
| **`/analytics`** | **`232 kB` First Load JS** | Eagerly imports `recharts` (`BarChart`, `PieChart`) even on empty state or before tab visibility |
| **`/home` SSR latency (cold/warm)** | `1.6s–2.1s` (PostgreSQL EU-West-1 roundtrips) | Double Supabase `getUser()` (`layout.tsx` + `page.tsx`), `ensureProfileRecord` DB query on every load, sequential `studyDays` -> `studyTasks` -> `subjects`, full catalog fetches |
| **`/explore` SSR latency** | `0.6s–1.56s` | Fetches uncached roadmaps, learning resources, projects, placement tracks directly from Postgres on every request |
| **Loading UI (`loading.tsx`)** | **`0` loading/error routes** | Zero `src/app/**/loading.tsx` or `error.tsx` boundaries; `SkeletonHandoff.tsx` unused |
| **Images (`next/image`)** | `6/6` images raw `<img>` | Bypasses Next.js responsive image sizing, WebP/AVIF optimization, and explicit dimensions (`app-shell`, `kamish-home-client`, `settings-client`) |

---

## Concrete Frontend Bottlenecks Found
1. **Rive WASM Bloat on Global Chrome (`KamishLogoRive.tsx` + `RiveLoader.tsx`):**
   - `KamishLogoRive` is directly imported by `AppShell`, `/login`, and `/signup`, adding `@rive-app/react-canvas` and a `2.4 MB` `rive.wasm` network fetch to every page without pausing offscreen instances or providing explicit `.cleanup()`.
   - Fix: Wrap `KamishLogoRive` canvas runtime in `next/dynamic(..., { ssr: false })` displaying the lightweight `<svg>` mark immediately (`0 KB` Rive JS on initial paint), mount animated canvas only on visible desktop/single slot via `IntersectionObserver` + `visibilitychange`, reuse `RuntimeLoader.setWasmUrl("/rive/rive.wasm")` cleanly in both `KamishLogoRive` and `RiveLoader`, and fix duplicate SVG `<linearGradient id="k-logo-fb">` with `React.useId()`.
2. **Eager Charting Bundles (`recharts`):**
   - Lazy-load `AnalyticsCharts` (for `/analytics`) and `SprintPerformanceChart` (inside `<Dialog>` in `/planly/[slug]`) using `next/dynamic` with dedicated `ChartSkeleton` shimmer fallback.
3. **Eager Monolithic Client Components & Serialized Props:**
   - Split heavy secondary visualizers (`RoadmapDependencyGraph`, `QuestionGeneratorPanel`, `ResumeReviewModal`) cleanly where beneficial and stop serializing unused large fields (`contentMarkdown` of unselected resources, full topic descriptions on draft lists) from Server Components (`learn/page.tsx`, `projects/page.tsx`, `placement/page.tsx`) when summary fields suffice.
4. **React Anti-Patterns & Hydration Defects:**
   - `VelocityTilt.tsx` & `MagneticButton.tsx`: Evaluate `window.matchMedia("(pointer: coarse)")` in render (SSR hydration mismatch) and call `setState` on every `mousemove` event -> move coarse-pointer check to `useEffect` and throttle pointer updates via `requestAnimationFrame`.
   - `LiquidHeart.tsx` & `LearningCompanion.tsx`: Hardcoded static SVG IDs (`heart-clip-on`, `kamish-comp-ring`) collide across multiple rendered instances -> replace with `React.useId()`.
   - `SkeletonHandoff.tsx`: Injects `<style>@keyframes kamishFadeIn</style>` per instance -> move keyframes/shimmer classes cleanly into `globals.css`.
   - `TapPillGlide.tsx`: Inline array literal `options` triggers synchronous `offsetLeft`/`offsetWidth` layout thrash on every parent render -> stabilize measurement dependencies cleanly.
   - `kamish-home-client.tsx:187`: `window.location.href = ...` triggers full browser reload instead of Next.js `router.push(...)`.
   - Missing `setTimeout`/`setInterval` unmount cleanups across interactive feedback timers.
   - Theme/FontScale FOUC: Add lightweight SSR/cookie or `localStorage` sync script in `layout.tsx` or `suppressHydrationWarning` refinements so initial font scale / dark mode avoids post-mount visual jump.

---

## Performance Targets (Post-Optimization Goals)
- Reduce `/login` & `/signup` First Load JS by **~55–65%** (removing static `@rive-app/react-canvas` from initial auth bundle).
- Reduce `/analytics` & `/planly/[slug]` First Load JS by lazy-loading `recharts`.
- Zero `2.4 MB` Rive WASM eager download blocking auth/non-animated initial renders.
- Warm `/home`, `/explore`, `/roadmaps`, `/roadmaps/[slug]`, and `/api/search` response times cut via Redis read-through caching + PostgreSQL indexes + batched SQL.
- LCP <= `2.5s`, INP <= `200ms`, CLS <= `0.1`, plus smooth theme-aware shimmer skeletons (`loading.tsx` + feature skeletons) across every workspace route.
