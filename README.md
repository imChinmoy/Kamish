# KAMISH — Software Developer Career, Roadmaps & AI Ecosystem

KAMISH is a full-stack developer learning, interview preparation, and career execution workspace. It combines interactive engineering roadmaps, a deterministic study-sprint planner, active recall (SM-2 flashcards and practice logging), portfolio project tracking, placement preparation, and a structured Groq AI mentor inside a single customizable Next.js application backed by PostgreSQL and Supabase Auth.

---

## Purpose

Software engineering preparation is usually fragmented across static roadmap sites, spreadsheets, flashcard apps, coding trackers, and generic chat windows. KAMISH unifies those workflows around a single user profile and relational data model:

- **Know what to learn next:** Follow prerequisite-aware roadmaps across 12 engineering tracks and 7 core interview subjects.
- **Turn goals into realistic schedules:** Convert target dates, weekly hour budgets, and topic priorities into day-by-day sprints with built-in missed-day recovery.
- **Retain and verify knowledge:** Generate structured study sheets, practice DSA/System Design/MCQ drills with AI grading, and review concepts with SM-2 spaced repetition.
- **Prepare for placements and build proof of work:** Track multi-milestone portfolio projects, practice behavioral/technical mock interviews, and critique resume bullets.

---

## How It Works

### 1. Deterministic Planning, Scheduling & Recovery Engine (`src/engine/`)
All core planning algorithms live in pure, framework-agnostic TypeScript modules under `src/engine/` (zero React or Drizzle imports) so onboarding previews, persisted plans, and unit tests behave identically:
- **Prioritization & Workload (`src/engine/prioritization/`, `src/engine/workload/`):** Orders topics respecting prerequisite dependencies, interleaves subjects, expands topics into study/practice/revision tasks, and checks whether a target completion date is feasible given weekly availability.
- **Sprint Scheduler (`src/engine/scheduler/`):** Packs tasks into daily capacity slots while respecting `0`-hour rest days and grouping them into 7-day weekly sprints with milestones.
- **Missed-Day Recovery (`src/engine/recovery/`):** Detects overdue tasks on past non-off days and applies deterministic catch-up strategies (`shift`, `rebalance`, `backlog`) without corrupting completed history.
- **Gamification & Spaced Repetition (`src/engine/gamification/`):** Computes deterministic 7-level progression (`Beginner` → `Explorer` → `Builder` → `Engineer` → `Specialist` → `Architect` → `Master`) from `xp_transactions` (with idempotent anti-farming guards) and runs the SM-2 algorithm (`computeSm2Review`) for flashcard intervals and ease factors.

### 2. Database & Authentication Architecture
- **Auth Boundary (`@supabase/ssr`):** Supabase Auth handles user sign-up, login, password reset, OAuth callbacks (`/auth/callback`), and route protection (`src/middleware.ts`). Protected workspace routes (`/dashboard`, `/planner`, `/practice`, `/analytics`, `/settings`, `/assistant`, `/progress`, `/revision`, `/saved`, and `/planly/:slug`) redirect unauthenticated visitors to `/login`, while discovery and catalog routes (`/home`, `/explore`, `/roadmaps`, `/dsa`, `/learn`, `/system-design`, `/projects`, `/placement`, `/planly`, `/planly/draft`) remain browsable.
- **Data Access (`drizzle-orm` + `postgres`):** All application data flows through Drizzle ORM (`src/lib/db/`) and transactional server services (`src/server/services/`) across **45 normalized PostgreSQL tables** (`src/lib/db/schema.ts` + `src/lib/db/schema-kamish.ts`) with Row-Level Security policies (`drizzle/rls-policies.sql`). Connections use `prepare: false` to support Supabase's PgBouncer transaction pooler (port `6543`), while Drizzle Kit migrations use `DIRECT_URL` (port `5432`).
- **Ownership & Validation:** Every `/api/**` route resolves `userId` strictly from the verified server session (`requireApiContext`) and validates payloads with Zod (`src/lib/validations/`).

### 3. Structured Groq AI Intelligence Layer (`src/lib/ai/groq.ts`, `src/server/services/ai.ts`)
Server-only integration with the Groq Chat Completions API (defaulting to `openai/gpt-oss-120b`) enforces `response_format: { type: "json_object" }` and validates every model output against strict Zod schemas before returning or persisting to PostgreSQL:
- **Contextual AI Assistant (`/api/ai/chat`):** Grounds replies in the user's active role, roadmap progress, streak, and recent conversations.
- **AI Workspace Actions (`/api/ai/workspace`):**
  - `study_sheet`: Generates structured study sheets and automatically extracts flashcards into the Revision Center.
  - `generate_question` & `evaluate_attempt`: Generates DSA, Coding, MCQ, and System Design drills and grades user submissions.
  - `mock_interview`: Runs multi-turn technical, behavioral, or system design mock interviews with structured feedback.
  - `resume_feedback`: Critiques resume bullets for ATS impact and clarity.
  - `project_plan`: Scopes custom portfolio projects into actionable milestones.

### 4. Theme Engine, Micro-Interactions & Rive Runtime
- **Theme Studio (`src/lib/theme/palettes.ts`, `KamishThemeProvider`):** Supports 4 modes (`Light`, `Dark`, `AMOLED`, `System`), 8 curated palettes (*Midnight Indigo, Graphite Lime, Obsidian Violet, Forest Mint, Ember, Arctic Blue, Rose Quartz, Solar Gold*), a live Custom Theme Token Builder, UI density, font scaling (`Geist` & `Geist Mono`), corner radius style, and motion intensity—persisted per user via `/api/theme`.
- **Micro-Interactions (`src/components/interactions/`):** 10 reusable primitives (`ToggleSquash`, `HoldToConfirm`, `MagneticButton`, `TapPillGlide`, `SkeletonHandoff`, `ButtonToProgress`, `OriginAwareMenu`, `SearchExpand`, `VelocityTilt`, `LiquidHeart`).
- **Rive Integration (`src/components/rive/`):** Uses `@rive-app/react-canvas` with local `/rive/rive.wasm` and `/rive/kamish-logo.riv`, plus a `RIVE_ASSET_REGISTRY` (`src/components/rive/RiveProvider.tsx`) that renders state-synchronized SVG/CSS fallbacks for uncompiled scenes (`learning-companion`, `roadmap-progress`, `achievements`, `empty-state`, `focus-session`) with reduced-motion and `IntersectionObserver` pausing (see [docs/RIVE_ASSETS.md](docs/RIVE_ASSETS.md)).

### 5. Media Uploads (`/api/profile/media`)
Supports server-signed avatar (up to 5 MB) and banner (up to 8 MB) uploads (JPG, PNG, WebP, GIF) directly to Cloudinary when `CLOUDINARY_*` credentials are configured.

---

## Platform Modules & Routes

| Area | Routes | Capabilities |
| :--- | :--- | :--- |
| **Home & Discovery** | `/home`, `/explore`, `/dashboard` | Personalized command center, daily challenges, active roadmap/sprint status, global `Ctrl+K` PostgreSQL search (`/api/search`), and curated track discovery. |
| **Engineering Roadmaps** | `/roadmaps`, `/roadmaps/[slug]` | 12 engineering roadmaps (*Frontend, Backend, Full-Stack, Flutter & Mobile, Android, AI & ML, Data Engineering, DevOps & Cloud, Cybersecurity, System Design, Programming Languages, CS Fundamentals*) with 48 dependency-mapped nodes, SVG edge graph, zoom/fit, minimap, detail drawer, and XP completion. |
| **DSA & Practice** | `/dsa`, `/practice` | Pattern tracks, weak-topic radar, practice problem logger, and AI-generated coding/MCQ challenges with automated evaluation. |
| **System Design & Learn** | `/system-design`, `/learn` | HLD/LLD architecture concepts, scale/latency benchmarks, interactive design critiques, technology comparisons, and production checklists. |
| **Projects & Placement** | `/projects`, `/placement` | Multi-milestone portfolio projects, GitHub readiness checklists, AI project scoping, 6 placement tracks (Quant, Logical, Technical, Behavioral STAR, Resume), mock interviews, and resume bullet critique. |
| **AI Mentor & Revision** | `/assistant`, `/revision`, `/saved` | Context-aware Groq assistant, saved AI study sheets, SM-2 spaced-repetition flashcard reviews, and `LiquidHeart` bookmarks. |
| **Sprint Planning & Analytics** | `/planly`, `/planly/draft`, `/planly/[slug]`, `/planner`, `/progress`, `/analytics` | 5-step onboarding wizard, weekly sprints, daily planner, persistent live study timer (`/api/timer` with heartbeat), missed-day catch-up recovery, XP/levels/achievements, and analytics charts. |
| **Preferences & Auth** | `/settings`, `/login`, `/signup`, `/reset-password`, `/update-password` | Theme Studio, profile/media settings, availability configuration, and Supabase Auth flows. |

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, Turbopack), React 19, TypeScript 5.8
- **Styling & UI:** Tailwind CSS v4, Radix UI primitives, Lucide Icons, Recharts, Sonner, `@rive-app/react-canvas`
- **Database & ORM:** PostgreSQL (Supabase), Drizzle ORM (`drizzle-orm`, `drizzle-kit`), `postgres`
- **Auth:** Supabase Auth (`@supabase/ssr`, `@supabase/supabase-js`)
- **Validation & Forms:** Zod, React Hook Form
- **AI & Media:** Groq Chat Completions API (`openai/gpt-oss-120b`), Cloudinary (signed uploads)
- **Testing & Tooling:** Vitest, ESLint 9, TypeScript (`tsc --noEmit`)

---

## Project Structure

```text
kamish/
├── drizzle/                    # SQL migrations & PostgreSQL RLS policies
├── docs/                       # Architecture, Rive asset spec, testing & progress logs
├── public/rive/                # Rive WASM runtime & compiled .riv assets
├── src/
│   ├── app/
│   │   ├── (auth)/             # Login, signup, password reset/update pages
│   │   ├── (workspace)/        # Main KAMISH workspace routes & shell layout
│   │   ├── api/                # Zod-validated REST route handlers
│   │   └── auth/callback/      # Supabase auth callback handler
│   ├── components/             # Feature clients, UI primitives, interactions, Rive, theme
│   ├── engine/                 # Pure TS scheduling, recovery, workload, prioritization, gamification
│   ├── lib/
│   │   ├── ai/                 # Groq structured JSON client
│   │   ├── auth/               # Supabase browser/server helpers & session ensure
│   │   ├── curriculum/         # Seed data catalogs (7 subjects, 12 roadmaps, projects, tracks)
│   │   ├── db/                 # Drizzle client, 45-table schema, seed scripts
│   │   ├── theme/              # Palettes & token resolution
│   │   └── validations/        # Zod request/domain schemas
│   ├── server/
│   │   ├── repositories/       # Curriculum/catalog queries
│   │   └── services/           # Transactional business & AI services
│   ├── types/                  # Shared TypeScript domain types
│   └── middleware.ts           # Supabase session refresh & protected route guard
└── tests/unit/                 # Vitest unit suites (engine, gamification, validations)
```

---

## Getting Started

### 1. Prerequisites
- Node.js 20+ and npm
- A Supabase project (for Auth and PostgreSQL)
- A Groq API key (optional if you only want non-AI modules, required for `/assistant` and AI generation features)
- A Cloudinary account (optional, only required for avatar/banner image uploads)

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials:

```bash
cp .env.example .env.local
```

```env
# Supabase Auth
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>

# PostgreSQL for Drizzle ORM (pooler port 6543 for runtime, direct port 5432 for migrations)
DATABASE_URL="postgresql://postgres.<project-ref>:<DB-PASSWORD>@aws-0-<region>.pooler.supabase.com:6543/postgres"
DIRECT_URL="postgresql://postgres.<project-ref>:<DB-PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres"

# Groq AI Intelligence Layer (Server-only)
GROQ_API_KEY=<your-groq-api-key>
GROQ_MODEL=openai/gpt-oss-120b

# Cloudinary Media Upload (Optional, server-only signed uploads)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

### 4. Run Migrations, RLS & Seed Data
Apply the Drizzle schema migrations, enable Row-Level Security policies (if targeting Supabase PostgreSQL), and seed the curriculum catalog (`7` core subjects / `29` topics, `12` roadmaps / `48` nodes, `10` achievements, `6` learning resources, `4` portfolio projects, and `6` placement tracks):

```bash
npm run db:migrate
npm run db:seed
```

To apply RLS policies from `drizzle/rls-policies.sql`, run it against your database via `psql` or the Supabase SQL Editor.

### 5. Start the Development Server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) — the root route redirects to `/home`.

---

## Scripts & Verification

```bash
npm run dev         # Start Next.js dev server with Turbopack
npm run build       # Production build
npm run start       # Start production server
npm run typecheck   # Run TypeScript type checking (tsc --noEmit)
npm run lint        # Run ESLint across the repo
npm test            # Run Vitest unit tests once
npm run test:watch  # Run Vitest in watch mode
npm run db:generate # Generate new Drizzle SQL migrations from schema
npm run db:migrate  # Apply Drizzle migrations
npm run db:push     # Push schema directly (prototyping)
npm run db:seed     # Seed Planly subjects and KAMISH roadmaps/catalog
```
