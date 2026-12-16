# KAMISH — Measured Performance & Optimization Results

**Measurement Environment:** Next.js `15.5.31` production build (`npm run build` / `next start`), Supabase PostgreSQL (`aws-0-eu-west-1` PgBouncer), Headless Chromium `158.0.8127.88` via `rea-agents`.

---

## 1. Bundle Size Reductions (`next build` First Load JS)

| Route | Baseline | After Optimization | Delta | Primary Drivers |
| :--- | :--- | :--- | :--- | :--- |
| **`/analytics`** | `232 kB` | **`120 kB`** | **`-112 kB (-48.3%)`** | Lazy-loaded `AnalyticsCharts` (`recharts`) with `ChartSkeleton` |
| **`/planly/[slug]`** | `273 kB` | **`167 kB`** | **`-106 kB (-38.8%)`** | Lazy-loaded `SprintPerformanceChart` (`recharts`) inside Sprint modal |
| **`/login`** | `335 kB` | **`233 kB`** | **`-102 kB (-30.4%)`** | Dynamic split of `KamishLogoCanvas` (`@rive-app/react-canvas`) out of initial chunk |
| **`/signup`** | `335 kB` | **`233 kB`** | **`-102 kB (-30.4%)`** | Dynamic split of `KamishLogoCanvas` + shared auth header |

*Rive runtime & WASM (`2.4 MB` `/rive/rive.wasm`)* only initialize when `KamishLogoRive` is visible (`IntersectionObserver`) and reduced motion is off, pausing automatically when off-screen or backgrounded (`visibilitychange`), with explicit `.cleanup()` on unmount.

---

## 2. Route Latency & Core Web Vitals (Measured Live on `127.0.0.1:3100`)

### HTTP SSR Route Latency (Warm, Post-Optimization vs Pre-Optimization)
- `/home`: `1.627s` -> **`0.608s`** (`-62.6%`) via `React.cache(getAuthenticatedUser)`, cached `ensureProfileRecord`, parallelized `subjectsCatalog` cache, and removed redundant middleware Supabase auth check on guest routes.
- `/explore`: `1.561s` -> **`0.434s`** (`-72.2%`) via `RedisKeys.catalogExplore()` + column projection + skipped guest middleware auth call.
- `/roadmaps`: **`0.352s`** (`200 OK`) via SQL `GROUP BY` topic aggregation and static catalog cache.

### Headless Chromium Core Web Vitals (`WebVitalsReporter` -> `/api/vitals`)
| Route | FCP | LCP | TTFB | INP | CLS |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`/home`** | `92 ms` | `92 ms` | `16.9 ms` | `32 ms` | **`0`** (`good`) |
| **`/explore`** | `88 ms` | `88 ms` | `11.3 ms` | — | **`0`** (`good`) |
| **`/roadmaps`** | `56 ms` | `56 ms` | `11.1 ms` | — | **`0`** (`good`) |
| **`/dsa`** | `56 ms` | `1600 ms` | `12.9 ms` | — | **`0`** (`good`) |
| **`/login`** | `36 ms` | — | `6.2 ms` | — | — |

---

## 3. Infrastructure & Database Upgrades Applied
- Added **16 composite & covering indexes** via Drizzle migration `drizzle/0003_special_christian_walker.sql`.
- Tightened PgBouncer transaction pool (`statement_timeout: 15000ms`, `max_lifetime: 1800s`, serverless-aware `max: 3|8`).
- Replaced N+1 loops (`recalculatePlanRollups` diff-only updates, batched SQL `CASE` update in `reorderDayTasks`, SQL `GROUP BY` aggregations in `listUserPlans`, `listRoadmapsWithProgress`, `detectLevelsFromUserActivity`).
- Wrapped multi-table mutations (`awardXpAndSync`, `syncUserAchievementsInTx`, `updateRoadmapTopicProgress`, `createPracticeRecord`, `startOrResumeTimerSession`, `sendAiMentorMessage`, `generateAndSaveStudySheet`) cleanly inside PostgreSQL transactions.
- Hardened `drizzle/rls-policies.sql` so XP/levels/achievements/history tables are `FOR SELECT` only for authenticated Supabase clients.
- Added 13 reusable theme-aware shimmer skeletons (`src/components/feedback/skeleton/`) + App Router `loading.tsx` & `error.tsx` boundaries.
