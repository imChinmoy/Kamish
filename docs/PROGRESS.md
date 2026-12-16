# Development Progress Log — KAMISH Platform

## Current Status Summary
- **Platform Status:** KAMISH Developer Career Platform built, migrated, seeded, and verified end-to-end across static checks, unit tests, live PostgreSQL + Supabase Auth, Groq (`openai/gpt-oss-120b`), and desktop/mobile headless Chromium renders.
- **Database Schema:** 45 normalized PostgreSQL tables (Drizzle ORM + RLS policies enabled on all 45 tables).
- **Seeded Catalog:** `7` Planly core subjects (`29` topics), `12` interactive engineering roadmaps (`48` dependency-mapped nodes), `10` verified achievements, `6` technical comparison/checklist resources, `4` multi-milestone portfolio projects, and `6` placement tracks.

---

## Iteration 3 — Evolution to KAMISH Career Platform (2026-12-16)
- **Implemented:**
  - Audit & architecture docs: [KAMISH_AUDIT_AND_ARCHITECTURE.md](file:///home/chinmoy/Desktop/projects/kamish/docs/KAMISH_AUDIT_AND_ARCHITECTURE.md) and [RIVE_ASSETS.md](file:///home/chinmoy/Desktop/projects/kamish/docs/RIVE_ASSETS.md).
  - Extended relational Drizzle schema (`src/lib/db/schema-kamish.ts` + `drizzle/0001_clammy_mathemanic.sql` + `drizzle/rls-policies.sql`) and seeders (`src/lib/curriculum/kamish-catalog.ts`, `src/lib/db/seed-kamish.ts`).
  - **Customizable Theme Engine & Typography (`src/lib/theme/palettes.ts`, `KamishThemeProvider`, `ThemeStudio`):** Light/Dark/AMOLED/System modes, 8 curated palettes, live Custom Theme Token Builder, UI density, font scaling (`Geist` + `Geist Mono`), corner style, motion intensity, persisted in Postgres via `/api/theme`.
  - **10 Reusable Micro-Interaction Primitives (`src/components/interactions/`):** `ToggleSquash`, `HoldToConfirm`, `MagneticButton`, `TapPillGlide`, `SkeletonHandoff`, `ButtonToProgress`, `OriginAwareMenu`, `SearchExpand`, `VelocityTilt`, `LiquidHeart`.
  - **Centralized Rive Architecture (`src/components/rive/`):** `@rive-app/react-canvas` lazy runtime, `IntersectionObserver` + reduced-motion gating, asset availability registry (`RIVE_ASSET_REGISTRY` avoiding 404 requests until authored `.riv` files exist), and 5 synchronized scenes (`LearningCompanion`, `RoadmapProgress`, `AchievementScene`, `EmptyStateScene`, `FocusSessionScene`).
  - **Adaptive Navigation & Global Search:** Collapsible grouped desktop sidebar, top command bar with `Ctrl+K` live PostgreSQL search (`/api/search`), streak/level chip, mobile bottom tab bar + slide-over drawer.
  - **Interactive Developer Roadmaps (`/roadmaps`, `/roadmaps/[slug]`):** 12 engineering tracks with zoom/fit/minimap, SVG dependency edges, contextual detail drawer, prerequisite links, mobile stage layout, AI study sheet trigger, and XP completion.
  - **Gamification & Progression Engine (`src/engine/gamification/`, `src/server/services/gamification.ts`):** Idempotent `xp_transactions` anti-farm protection, 7 engineering levels, SM-2 spaced repetition, verified achievements, and daily challenges.
  - **Groq Intelligence Layer (`src/lib/ai/groq.ts`, `src/server/services/ai.ts`):** Context-grounded AI Assistant (`/assistant`), AI Study Sheets + Flashcards, DSA/Coding/MCQ/System Design generators & answer evaluators (`/dsa`, `/system-design`), Mock Interview Simulator & Resume Bullet Critique (`/placement`), AI Project Planner (`/projects`), plus `/learn`, `/revision`, `/saved`, and `/progress`.
  - **Visual Polish Passes (verified via desktop 1280x800 & mobile 390x844 screenshots):** Adjusted mobile hero flex stacking (`flex-col sm:flex-row`), disabled unauthenticated mobile bottom prefetch on `/assistant`, and calibrated initial desktop roadmap zoom (`85%`) to display multi-stage flows cleanly.

---

## Iteration 4 — Cloudinary Media, Animated Rive Logo, Claymorphism & Route Troubleshooting (2026-12-16)
- **Implemented:**
  - **Profile Photo & Cover Banner Upload (`src/app/api/profile/media/route.ts`, `src/lib/cloudinary.ts`, `src/lib/db/schema.ts`, `src/components/settings/settings-client.tsx`):** Added `profiles.banner_url` (`drizzle/0002_reflective_marauders.sql`), signed SHA-1 Cloudinary uploads (`POST` & `DELETE` `/api/profile/media`) enforcing a strict **2 MB** maximum upload limit server-side and client-side, plus live previews in Settings (`Account` tab), Home hero cover/avatar, and AppShell header/sidebar.
  - **Animated Rive Brand Logo (`scripts/generate-kamish-logo-riv.mjs`, `public/rive/kamish-logo.riv`, `public/rive/rive.wasm`, `src/components/rive/scenes/KamishLogoRive.tsx`):** Authored binary `.riv` logo (`KamishLogo` / `idle`) loaded via self-hosted WASM across Sidebar, Login (`/login`), and Signup (`/signup`).
  - **Claymorphism, Roundness & Search UX (`src/app/globals.css`, `src/lib/theme/palettes.ts`, `src/components/ui/card.tsx`, `src/components/ui/button.tsx`, `src/components/home/kamish-home-client.tsx`, `src/app/(workspace)/explore/page.tsx`, `src/components/interactions/SearchExpand.tsx`):** Harmonized `--clay-shadow` / `--clay-shadow-hover` / `--clay-inset` tokens and proportional `--radius-*` tokens across Light, Dark, and AMOLED modes; hid native scrollbar in `SearchExpand` (`no-scrollbar`) while keeping wheel/keyboard scrolling active.
  - **Navigation & Loading Troubleshooting (`src/middleware.ts`, `src/components/home/kamish-home-client.tsx`, `src/components/dsa/dsa-lab-client.tsx`, `src/components/placement/placement-client.tsx`):** Excluded `.riv` / `.wasm` static assets from auth middleware, bypassed redundant remote Supabase Auth lookups on public routes without an `sb-` session cookie, matched incoming request `host` on redirects, and disabled unauthenticated `<Link prefetch>` on protected workspace links.
