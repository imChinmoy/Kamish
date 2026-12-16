# Planly Reconstruction — Implementation Plan & Roadmap

## Status Legend
- `[x]` Completed
- `[~]` In progress
- `[ ]` Not started
- `[!]` Blocked

---

## Phase 0 — Reconnaissance & Reverse Engineering
- [x] Verify REA MCP tools and `reverse-engineer-anything` skill availability
- [x] Capture and explore live `https://takeuforward.org/planly`, `/planly/draft`, `/dashboard`, and `/get-started`
- [x] Export and analyze web chunks via `export_web_scripts` to map routes, Zod schemas, enums, and API contracts
- [x] Produce all 9 reverse-engineering documents in `docs/reverse-engineering/`
- [x] Check environment for Supabase / PostgreSQL credentials

## Phase 1 — Architecture & Database Schema
- [x] Initialize Next.js (App Router, TypeScript, Tailwind CSS v4) project in workspace root
- [x] Configure shadcn/ui primitives, Lucide icons, Recharts, Zod, React Hook Form
- [x] Configure Drizzle ORM (`drizzle.config.ts`, `src/lib/db/index.ts`, `src/lib/db/schema.ts`)
- [x] Author normalized 18-table PostgreSQL schema + `drizzle/0000_mute_maddog.sql` + `drizzle/rls-policies.sql`
- [x] Create curriculum seed dataset (`src/lib/curriculum/catalog.ts`, `src/lib/db/seed.ts`)

## Phase 2 — Application Foundation & Auth
- [x] Implement Supabase Auth integration (`@supabase/ssr`, `src/middleware.ts`, `src/lib/auth/`)
- [x] Auth pages: Sign Up (`/signup`), Sign In (`/login`), Password Reset (`/reset-password`, `/update-password`), PKCE callback (`/auth/callback`)
- [x] Build responsive `AppShell` (collapsible sidebar, compact top bar, mobile drawer navigation, Light/Dark theme toggle)
- [x] Shared UI components (`PageHeader`, `EmptyState`, `DbSetupBanner`, `Toaster`)

## Phase 3 — Multi-Step Onboarding (`/planly/draft`)
- [x] Step 1: *About you* (Role, Experience, Target companies, Region, Coding language, Study time; guest `sessionStorage` support)
- [x] Step 2: *Build your preparation* (Recommended & additional subjects, 4-tier comfort levels, prior-activity autofill)
- [x] Step 3: *Review your roadmap* (Weighted syllabus tree, manual topic toggles, version snapshots & restore)
- [x] Step 4: *Setup weekly availability* (`Mon–Sun` steppers, `Copy Mon to weekdays`, target completion date feasibility check, live `Est. days`)
- [x] Step 5: *Finalise your plan* (Plan name check, Start date `Today`/`Tomorrow`/`Custom` with remaining-daylight check, Sprint Preview, animated generation modal)
- [x] Incomplete draft resume and discard flows

## Phase 4 — Pure Scheduling & Recovery Engine (`src/engine/`)
- [x] Prioritization & topological prerequisite sorting (`src/engine/prioritization/`)
- [x] Knowledge-level time multipliers, subject interleaving, task expansion (`src/engine/workload/`)
- [x] Deterministic sprint & day packer (`src/engine/scheduler/`)
- [x] Recovery & adjustment calculators (`src/engine/recovery/`)
- [x] Vitest unit test suite (`17/17` passing)

## Phase 5 — Main Product (Dashboard, Sprints, Daily Planner)
- [x] Main Dashboard (`/dashboard`)
- [x] Planly Home (`/planly`)
- [x] Plan Detail & Weekly Sprint Workspace (`/planly/[slug]`) with Sprint Performance chart & Sprint Study Notes
- [x] Interactive Daily Planner (`/planner`) with add/edit/reschedule/reorder/skip/backlog

## Phase 6 — Productivity Features (Practice, Timer, Analytics, Recovery, Settings)
- [x] Practice Tracking (`/practice`)
- [x] Persistent Study Timer (`StudyTimerBar`) with heartbeat + tab-close pause recovery
- [x] Progress Analytics (`/analytics`) with Recharts charts
- [x] Missed-Day Recovery UI (`Catch-up`, `Adjust plan`, `Take a break`)
- [x] Settings & Customization (`/settings`)

## Phase 7 — Database Integration & Verification
- [x] Configure `DATABASE_URL` and `DIRECT_URL` in `.env.local` for Supabase PostgreSQL (`vdwqgcfhkqdxarbcvqxj`)
- [x] Apply Drizzle migrations (`npm run db:migrate`), seed (`npm run db:seed`), and RLS policies (`drizzle/rls-policies.sql`) to Supabase PostgreSQL
- [x] Verify real database CRUD persistence, ownership checks, and auth flows end-to-end

## Phase 8 — Quality Assurance & Polish
- [x] TypeScript strict check, ESLint, Vitest unit suite, Next.js production build
- [x] Live browser UI & responsive verification on `127.0.0.1:3100` (`0` console/page errors)
- [x] Authenticated E2E verification against live Supabase Auth + PostgreSQL

## Phase 9 — Final Review & Documentation
- [x] Write `README.md` with setup, Drizzle migrations, and architecture
- [x] Final post-DB E2E sign-off report
