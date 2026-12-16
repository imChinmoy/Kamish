# Testing Strategy & Verification Matrix

## 1. Automated Static & Unit Checks (2026-12-16)
- `npm run typecheck` (`tsc --noEmit`) — **PASSED** (`0` errors)
- `npm run lint` (`eslint .`) — **PASSED** (`0` errors, `0` warnings)
- `npm test` (`vitest run`) — **PASSED** (`3` test files, `21` tests):
  - `tests/unit/engine.test.ts` (`12` tests): Scheduling, prioritization, workload interleaving, deadline feasibility, missed-day recovery.
  - `tests/unit/validations.test.ts` (`5` tests): Zod validation contracts & study streak calculation.
  - `tests/unit/gamification.test.ts` (`4` tests): Deterministic XP -> 7-level progression, SM-2 spaced repetition review scaling/reset, 8 curated theme palettes + AMOLED resolution, theme/AI Zod schemas.
- `npm run build` (`next build`) — **PASSED** (51 App Router pages & API endpoints compiled cleanly)

## 2. Database Migration, RLS & Seed Verification
- `npx drizzle-kit generate` → `drizzle/0001_clammy_mathemanic.sql`
- `npm run db:migrate` — **PASSED** (`45` tables verified in `public` schema)
- `drizzle/rls-policies.sql` — **PASSED** (`45/45` public tables with `rowsecurity = true`)
- `npm run db:seed` — **PASSED** (`7` subjects, `29` topics, `12` roadmaps [`48` nodes], `10` achievements, `6` resources, `4` projects, `6` placement tracks)

## 3. Live Full-Stack E2E, Groq AI & Chromium Browser Checks
- **API, DB, Auth, Gamification & Groq (`openai/gpt-oss-120b`):**
  - Live Postgres global search (`/api/search?q=Frontend`) — **PASSED**
  - Theme Studio persistence (`PATCH`/`GET /api/theme` with AMOLED, Graphite Lime, custom hex tokens, compact density, large font, sharp corners) — **PASSED**
  - Roadmap topic completion + anti-farm duplicate XP guard (`awarded: true` on first complete, `awarded: false` on repeat) — **PASSED**
  - Bookmark toggling (`/api/saved`), SM-2 flashcard creation & rating (`/api/revision`), Project milestone completion (`/api/projects`) — **PASSED**
  - Live Groq AI (`openai/gpt-oss-120b`): contextual chat (`/api/ai/chat`), study sheet + 3 flashcards generation, MCQ generation & evaluation, and cross-user ownership denial (`404`) — **PASSED**
  - All 14 KAMISH SSR workspace routes (`/home`, `/explore`, `/roadmaps`, `/roadmaps/frontend`, `/dsa`, `/learn`, `/system-design`, `/projects`, `/placement`, `/assistant`, `/progress`, `/revision`, `/saved`, `/settings`) returned HTTP `200` — **PASSED**
- **Chromium Browser Visual & Runtime Checks (`rea-agents`):**
  - Desktop (`1280x800`, `1440x900`) and Mobile (`390x844`) across `/home`, `/explore`, `/roadmaps`, `/dsa`, and `/login` verified with `0` console errors, `0` page errors, `239/239` network requests succeeded (`failed_transactions: 0`), verified Rive binary animation (`KamishLogo` `idle`), hidden search dropdown scrollbar, and claymorphism card hierarchy.
  - `npm run db:migrate` applied `drizzle/0003_special_christian_walker.sql` + updated `drizzle/rls-policies.sql` cleanly; `/api/profile/media` & `/api/ai/workspace` unauthenticated requests return `401`.
  - Unit test suite expanded to `5` files, `32/32` tests passing (`tests/unit/redis.test.ts`, `tests/unit/security.test.ts`, `tests/unit/engine.test.ts`, `tests/unit/gamification.test.ts`, `tests/unit/validations.test.ts`).
  - Live server verification against `127.0.0.1:3100`: `GET /api/health` (`200`), security headers (`CSP`, `X-Frame-Options`, `nosniff`, `HSTS`), cross-origin CSRF rejection (`403`), oversized search query (`400`), open redirect guard (`307 -> /login?error=auth_callback_failed`), and `WebVitalsReporter` telemetry (`CLS=0`, `LCP<=92ms` on Home/Explore/Roadmaps).
  - Iteration 6 verification (`npx tsc --noEmit`, `npm run lint`, `npx vitest run`, `npm run build`): `34/34` unit tests passing across `5` files (including extended `2027-01-30` and compressed `2026-12-16` `targetCompletionDate` scheduler assertions in `tests/unit/engine.test.ts`), `0` lint warnings/errors, clean production build, `GET /api/health` HTTP `200`, and headless Chromium visual checks confirming crisp Rive `KamishLogo` crest + Google/GitHub OAuth UI + uncongested `/home` desktop (`1440x900`) and mobile (`390x844`) layouts.
