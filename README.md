# KAMISH — The Software Developer Career, Roadmaps & AI Ecosystem

KAMISH is an end-to-end developer preparation and career workspace built with Next.js App Router, React 19, TypeScript, Tailwind CSS v4, Drizzle ORM, Supabase Auth & PostgreSQL, Groq AI (`openai/gpt-oss-120b`), and Rive (`@rive-app/react-canvas`).

## Core Platform Modules

- **Personalized Home & Discovery (`/home`, `/explore`):** Adaptive command center grounded in the user's target role, level, streak, daily challenges, active roadmap, due revisions, and sprint tasks.
- **Interactive Developer Roadmaps (`/roadmaps`, `/roadmaps/[slug]`):** 12 full engineering skill trees (*Frontend, Backend, Full-Stack, Flutter & Mobile, Android, AI & ML, Data Engineering, DevOps & Cloud, Cybersecurity, System Design, Programming Languages, CS Fundamentals*) featuring interactive SVG prerequisite dependency graphs, zoom/fit controls, minimap, node inspector drawer, AI study sheet generation, and mobile stage layouts.
- **DSA & Problem Solving Lab (`/dsa`, `/practice`):** Pattern tracks, weak-topic radar, practice logging, and Groq-generated DSA/Coding/MCQ challenges with answer evaluation.
- **System Design Studio (`/system-design`):** HLD & LLD concepts, latency/scale benchmarks, and interactive architecture critique drills.
- **Development Learning Hub (`/learn`):** Curated comparisons, production implementation checklists, and code snippets.
- **Projects & Portfolio (`/projects`):** Multi-milestone project roadmaps, deliverables, GitHub readiness checklists, repository tracking, and AI custom project scoping.
- **Placement Preparation (`/placement`):** Quant, Logical Reasoning, Technical, Behavioral STAR HR, Resume & Portfolio tracks, Groq AI Mock Interview simulator, and ATS resume bullet critique.
- **AI Learning Assistant & Revision Center (`/assistant`, `/revision`, `/saved`):** Context-aware Groq mentor (`openai/gpt-oss-120b`), structured AI study sheets, SM-2 spaced-repetition flashcards, and `LiquidHeart` bookmarks.
- **Sprint Planning & Execution (`/planly`, `/planly/draft`, `/planner`, `/analytics`):** 5-step personalized roadmap planner, deterministic weekly sprint & daily scheduler, persistent live study timer, and missed-day catch-up recovery.
- **Customizable Theme Engine & Interaction Library (`/settings`):** Light, Dark, AMOLED Dark, and System modes, 8 curated palettes, live Custom Theme Builder, UI density, font scale (`Geist` + `Geist Mono`), corner style, motion intensity, 10 micro-interaction components (`src/components/interactions/`), and centralized `@rive-app/react-canvas` scenes (`src/components/rive/`, see [docs/RIVE_ASSETS.md](docs/RIVE_ASSETS.md)).

## Setup & Development

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure `.env.local`:**
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable-or-anon-key>
   DATABASE_URL="postgresql://postgres.<project-ref>:<DB-PASSWORD>@aws-0-eu-west-1.pooler.supabase.com:6543/postgres"
   DIRECT_URL="postgresql://postgres.<project-ref>:<DB-PASSWORD>@aws-0-eu-west-1.pooler.supabase.com:5432/postgres"
   GROQ_API_KEY=<your-groq-api-key>
   GROQ_MODEL=openai/gpt-oss-120b
   ```

3. **Apply Drizzle migrations & seed catalog:**
   ```bash
   npm run db:migrate
   npm run db:seed
   ```

4. **Run checks & start development server:**
   ```bash
   npm run typecheck
   npm run lint
   npm test
   npm run build
   npm run dev
   ```
