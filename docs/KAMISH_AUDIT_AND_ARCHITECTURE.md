# KAMISH — Codebase Audit & Platform Architecture Blueprint

## 1. Current Application Architecture
- **Framework & Runtime:** Next.js 15 App Router (`next@15.3+`), React 19 (`react@19.1`), TypeScript (`tsc --noEmit` strict).
- **Styling & UI:** Tailwind CSS v4 (`@import "tailwindcss"` + `@theme inline` in `src/app/globals.css`), Radix UI primitives wrapped in `src/components/ui/`, Lucide icons, Recharts (`recharts@2.15`), Sonner toasts.
- **Database & Auth:** Supabase PostgreSQL via **Drizzle ORM** (`drizzle-orm@0.41`, `postgres@3.4.5` with `prepare: false` for port 6543 pooler) + Supabase Auth (`@supabase/ssr`, `src/middleware.ts`).
- **Business Logic & Validation:** Zod (`zod@3.24`) schemas in `src/lib/validations/`, deterministic scheduling & catch-up algorithms in `src/engine/`, transactional server services in `src/server/services/`, REST handlers in `src/app/api/*`, unit tests in `tests/unit/`.

## 2. Existing Completed Features
- **Auth:** `/login`, `/signup`, `/reset-password`, `/update-password`, `/auth/callback`, route guard in `src/middleware.ts`.
- **Planly Study Planner:** Showcase (`/planly`), 5-step onboarding wizard (`/planly/draft`), weekly sprint & roadmap workspace (`/planly/[slug]`), daily task planner (`/planner`), practice problem logger (`/practice`), persistent study timer bar (`StudyTimerBar` with heartbeat + tab-close pause), analytics (`/analytics`), missed-day recovery (`Catch-up`, `Adjust plan`, `Pause/Resume`), and user settings (`/settings`).

## 3. Current Database Schema (`src/lib/db/schema.ts`, 18 tables)
- Identity & Config: `profiles`, `user_preferences`
- Study Catalog: `subjects`, `topics` (`7` subjects, `29` topics seeded)
- Goals & Plans: `preparation_goals`, `user_subjects`, `user_topics`, `syllabus_versions`, `study_plans`, `weekly_sprints`, `study_days`, `study_tasks`, `study_sessions`, `practice_records`, `sprint_notes`, `milestones`, `task_history`, `notifications`.

## 4. Existing UI & UX Gaps vs. KAMISH Vision
1. **Identity & Shell:** Currently branded solely around `Planly` (`/planly`) instead of KAMISH's developer ecosystem (`Home`, `Explore`, `Roadmaps`, `DSA`, `Learn`, `Practice`, `Projects`, `System Design`, `Placement Prep`, `AI Assistant`, `My Progress`).
2. **Theme & Customization:** Only basic Light/Dark (`#2563eb`), no AMOLED Dark, no curated color palettes (Midnight Indigo, Graphite Lime, Obsidian Violet, Forest Mint, Ember, Arctic Blue, Rose Quartz, Solar Gold), no custom token builder, and no UI density, font scale, motion intensity, or corner-radius settings.
3. **Typography:** Lacks an explicit typographic scale system (`Display`, `Page`, `Section`, `Card`, `Body`, `Label`, `Metadata`, `Code`, `Metric`) with user-adjustable scaling.
4. **Micro-Interactions:** Missing the 10-component interaction primitives (`ToggleSquash`, `HoldToConfirm`, `MagneticButton`, `TapPillGlide`, `SkeletonHandoff`, `ButtonToProgress`, `OriginAwareMenu`, `SearchExpand`, `VelocityTilt`, `LiquidHeart`).
5. **Interactive Roadmap Visualizer:** `/planly/[slug]` shows sprint/day accordions rather than visual dependency trees/stages with zoom, fit-to-screen, minimap, contextual detail drawer, prerequisite links, zoomable desktop canvas, and compact mobile view.
6. **Rive Animations:** No `@rive-app/react-canvas` integration or centralized state-machine scene loader yet.
7. **AI Intelligence & Gamification:** No Groq integration, no XP ledger / levels / achievements / daily challenges, and no dedicated hubs for System Design, Projects, Placement Prep, Development Learning, Study Sheets, or Revision Center.

## 5. Missing Product Modules & Extended Entities
- **New Navigation & Modules:**
  - `/home` (personalized developer home + companion + daily goals + continue learning)
  - `/explore` (curated discovery across tracks, guides, projects, resources)
  - `/roadmaps` & `/roadmaps/[slug]` (12 full interactive engineering roadmaps)
  - `/dsa` (pattern-based DSA hub, weak topics, assessments, AI questions)
  - `/learn` (technologies, frameworks, comparisons, implementation checklists, AI explanations)
  - `/system-design` (HLD/LLD roadmaps, architecture patterns, distributed systems exercises)
  - `/projects` (project discovery, implementation milestones, GitHub/portfolio checklist, AI project planner)
  - `/placement` (company tracks with clear disclaimers, aptitude, quant/logical, technical/HR, resume reviewer, mock interviews)
  - `/assistant` (context-aware Groq AI assistant, study sheet generator, flashcards, career guidance)
  - `/progress` (XP, levels, achievements, skill mastery, streaks, analytics)
  - `/saved` & `/revision` (bookmarks/LiquidHeart saved items, flashcards & spaced repetition center)
  - `/planly` & `/planly/[slug]` & `/planner` & `/practice` (preserved & integrated seamlessly as Sprint Planning & Execution)
- **New Normalized PostgreSQL Entities (`drizzle/0001_*`):**
  - Theme & Personalization columns on `user_preferences` + `custom_themes`
  - Interactive Roadmaps: `roadmaps`, `roadmap_stages`, `roadmap_modules`, `roadmap_topics`, `roadmap_dependencies`, `user_roadmap_progress`
  - Gamification: `user_levels`, `xp_transactions`, `achievements`, `user_achievements`, `daily_challenges`
  - AI & Learning: `ai_conversations`, `ai_messages`, `generated_questions`, `question_attempts`, `saved_study_sheets`, `flashcards`, `flashcard_reviews`, `learning_resources`, `user_saved_items`
  - Projects: `projects`, `project_milestones`, `user_project_progress`
  - Placement: `placement_tracks`, `mock_interviews`

## 6. Required Dependencies
- Install `@rive-app/react-canvas` for Rive animation runtime (React 19 Client Components + dynamic `ssr: false` loading).
- Keep Groq integration zero-bloat using native `fetch` against `https://api.groq.com/openai/v1/chat/completions` with Zod schema validation and strict server-side usage tracking (`GROQ_API_KEY`, `GROQ_MODEL=openai/gpt-oss-120b` in `.env.local`).

## 7. Rive Asset Requirements
See [RIVE_ASSETS.md](file:///home/chinmoy/Desktop/projects/kamish/docs/RIVE_ASSETS.md). Missing `.riv` binaries are explicitly flagged in `RIVE_ASSET_REGISTRY` so components render zero-404 synchronized vector/CSS fallbacks until authored `.riv` files are placed in `public/rive/`.

## 8. Phased Implementation Plan
Executed across Phases 1–12:
1. Codebase Audit & Schema Extension (`drizzle/0001_*` + comprehensive catalog seed)
2. Design Tokens, Typography System & Customizable Theme Engine (4 modes, 8 palettes, Custom Theme Builder, density/font-scale/motion/radius controls persisted in Postgres)
3. Micro-Interaction Library (`src/components/interactions/` — all 10 primitives) & Centralized Rive Architecture (`src/components/rive/`)
4. Adaptive Navigation & Shell Redesign (Collapsible grouped sidebar, mobile bottom nav + drawer, real PostgreSQL `SearchExpand`)
5. Interactive Roadmap Visualization Engine (`/roadmaps`, `/roadmaps/[slug]`, SVG edge canvas + minimap + zoom/fit + contextual detail panel + mobile view)
6. Gamification Engine (Idempotent XP transactions, 7 levels, achievements, daily/weekly challenges)
7. Groq AI Layer (`openai/gpt-oss-120b` structured JSON endpoints, rate limiting, usage logging, study sheets, question generator/evaluator, flashcards, mock interviews, resume review, skill-gap analyzer)
8. Full Feature Modules (`/home`, `/explore`, `/dsa`, `/learn`, `/system-design`, `/projects`, `/placement`, `/assistant`, `/progress`, `/revision`, `/saved`, `/settings`) integrated cleanly with existing Planly sprints/planner/practice/timer
9. Desktop & Mobile Browser Inspection + Visual/Responsive Fixes + Automated Verification (`typecheck`, `lint`, `vitest`, `next build`, live Postgres CRUD/ownership tests, Chromium screenshots & 0 console errors).
