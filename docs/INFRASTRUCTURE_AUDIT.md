# KAMISH — Infrastructure Audit (`Phase 1`)

**Date:** 2026-12-16  
**Scope:** Runtime stack, Redis availability, PostgreSQL/Drizzle pooling, Supabase Auth, external providers (Groq, Cloudinary), and background job architecture.

---

## 1. Current Runtime & Deployment Profile
- **Framework:** Next.js `15.3.0` (installed runtime `15.5.31`) App Router + React `19.1.0` + TypeScript `5.8.2` + Tailwind CSS v4.
- **Database:** Supabase PostgreSQL accessed exclusively via Drizzle ORM (`drizzle-orm` `0.41.0`) over `postgres` (`postgres-js` `3.4.5`) using PgBouncer transaction-mode pooler (`DATABASE_URL` port `6543`, `prepare: false`) and direct connection (`DIRECT_URL` port `5432`) for migrations.
- **Authentication:** Supabase Auth (`@supabase/ssr` `0.6.1`, `@supabase/supabase-js` `2.49.4`).
- **AI & Media:** Groq (`GROQ_MODEL=openai/gpt-oss-120b` via server-side HTTPS `fetch`), Cloudinary signed media uploads (`/api/profile/media`).
- **Local Infrastructure Check:**
  - Docker CLI present (`/usr/bin/docker`); no local `redis-server` or `redis-cli` installed natively.
  - `.env.local` currently contains Supabase, Postgres (`DATABASE_URL`/`DIRECT_URL`), Groq, and Cloudinary credentials; **no `REDIS_URL` / `REDIS_TOKEN` / `REDIS_ENABLED` configured yet**.

---

## 2. Redis Provider & Topology Recommendation
Because KAMISH targets serverless/edge-friendly Next.js App Router deployments (`DATABASE_URL` on Supabase PgBouncer transaction pooler) alongside potential container/local Docker environments:
- **Primary Recommended Provider:** **Upstash Redis (`@upstash/redis`)** over HTTPS REST (`REDIS_URL=https://...`, `REDIS_TOKEN=...`) — zero TCP connection exhaustion, works in Vercel/serverless & Node runtimes cleanly.
- **Compatible Managed / Self-Hosted Alternative:** **`ioredis`** (`redis://` or `rediss://`) via a single protocol-detecting factory in `src/lib/redis/client.ts` so local Docker Redis or managed Redis Cloud works identically without changing call sites.
- **Resilience Model:** Redis acts strictly as a speed, stampede-protection, and atomic rate-limiting layer. PostgreSQL via Drizzle remains the single source of truth. When `REDIS_ENABLED !== "true"` or credentials are absent/unreachable, reads fall through to PostgreSQL cleanly, and rate limiting falls back to a bounded in-memory sliding window (with strict server-side protections on high-cost Groq/auth mutations).

---

## 3. Database & Query Infrastructure Findings

| Category | Current Gap (Verified Location) | Impact | Planned Fix |
| :--- | :--- | :--- | :--- |
| **Pool Sizing & Timeouts** | `src/lib/db/index.ts:24-29`: `max: 10`, no `max_lifetime`, no `statement_timeout` | Concurrent serverless instances risk exhausting Supabase session/pool slots; runaway queries stay open | Environment-aware `max` (`5` serverless / `10` server), `max_lifetime: 1800`, connection `options` / session `statement_timeout`, health query |
| **Migration Fallback** | `drizzle.config.ts:28`: falls back to `DATABASE_URL` (port 6543 PgBouncer) | Transaction pooler breaks DDL / advisory locks during migrations if `DIRECT_URL` missing | Warn/prefer `DIRECT_URL` strictly for `drizzle-kit` CLI |
| **Missing Indexes** | Unindexed composite filters on `ai_messages(user_id, role, created_at)`, `study_plans(user_id, status, last_activity_at)`, `study_plans(user_id, updated_at)`, `study_days(plan_id, calendar_date)`, `study_tasks(plan_id, user_id, rank, id)`, `study_tasks(sprint_id, user_id)`, `study_sessions(user_id, timer_state)`, `user_roadmap_progress(user_id, status, roadmap_id)`, `mock_interviews(user_id, status)`, `milestones(user_id, target_date)`, `sprint_notes(plan_id, updated_at)`, `preparation_goals(user_id, status, updated_at)` | Full per-user table scans as study plans & messages grow | Add composite & partial Drizzle indexes via generated migration |
| **N+1 Write Loops** | `recalculatePlanRollups`, `reorderDayTasks`, `resumePlan` (`plans.ts`); `saveDraftStep`, `generatePlanFromDraft` (`onboarding.ts`); `applyCatchUpStrategyForPlan`, `confirmAvailabilityChangeForPlan` (`recovery.ts`); `awardXpAndSync`, `syncUserAchievements` (`gamification.ts`) | 10–60+ sequential `UPDATE`/`INSERT` queries per single user action inside transactions | Batch bulk SQL updates (`unnest`/`CASE` or interval math), multi-row `.values(...)`, in-memory rollup lookup |
| **Unbounded Reads** | `getDashboardOverview`, `listPracticeRecords`, `getAnalyticsSummary` (`productivity.ts`); `listUserPlans` (`plans.ts`); `listRoadmapsWithProgress` (`ecosystem.ts`); `getUserGamificationSnapshot` (`gamification.ts`) | Fetching full user history tables just to slice 5–15 rows or compute counts in JS | Push `COUNT`/`SUM`/`GROUP BY` to SQL, project only needed columns, apply explicit limits/date windows |
| **Unwrapped Multi-Writes** | `awardXpAndSync`, `syncUserAchievements` (`gamification.ts`); `updateRoadmapTopicProgress` (`ecosystem.ts`); `sendAiMentorMessage`, `generateAndSaveStudySheet`, `evaluateQuestionAttempt`, `runMockInterviewStep` (`ai.ts`); `startOrResumeTimerSession` (`productivity.ts`) | Partial failure causes lost XP or stale progress; `totalXp` race condition in JS | Wrap inside `db.transaction`, use atomic SQL `total_xp = total_xp + ?` increments & `onConflictDoUpdate` |
| **Duplicate Request Auth** | `getAuthenticatedUser()` (`session.ts:7`) + `ensureProfileRecord()` (`session.ts:29`) called independently in `layout.tsx` AND page Server Components | Every workspace page load triggers 2 Supabase Auth network roundtrips + extra DB profile read | Wrap `getAuthenticatedUser` & `ensureProfileRecord` in React `cache(...)` |

---

## 4. Background Jobs Assessment
- **Finding:** Next.js App Router API routes run request-scoped (serverless-compatible). Launching an in-process BullMQ long-running worker inside Next.js API routes would be killed cleanly between serverless invocations.
- **Architecture Decision:** Keep synchronous/streaming responses for interactive Groq Mentor chat (`< 8s`) and short generations (`MCQ`, `StudySheet`), backed by PostgreSQL persistence (`saved_study_sheets`, `generated_questions`, `ai_messages`), while introducing a durable **Redis-backed lightweight job status / deduplication tracker** (`kamish:job:{id}` + DB record `ai_generations` / status tracking) and **cron/external worker compatibility hook** rather than running broken background loops inside HTTP handlers.
- All Groq calls already include `AbortSignal.timeout(45_000)` (`src/lib/ai/groq.ts:52`) and retry/validation boundaries, which we will harden with streaming support for Mentor chat and strict idempotency locks (`src/lib/redis/locks.ts`).
