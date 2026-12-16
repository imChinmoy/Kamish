# Planly — Implementation Decisions

This document captures our architectural and product choices for building an independent, production-grade Planly equivalent using the mandatory stack.

---

## 1. Stack Alignment & Strict Boundaries

| Concern | Decision | Rationale |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript + React | Mandatory stack; Server Components + Server Actions / Route Handlers cleanly separate auth, DB, and UI. |
| Styling & UI | Tailwind CSS + shadcn/ui + Lucide Icons + Recharts | Mandatory stack; gives Linear/Notion-grade precision, accessible Radix primitives, and real data charts. |
| Database & ORM | PostgreSQL (Supabase) + **Drizzle ORM** | Mandatory rule: all application reads/writes and migrations go through Drizzle; Supabase client is used **only** for Auth (`@supabase/ssr`). |
| Auth | Supabase Auth (Email/Password + Reset + Protected middleware) | Satisfies Sign up, Sign in, Sign out, Password reset, persistent sessions, and strict server-side `auth.getUser()` verification. |
| Validation & Forms | Zod + React Hook Form | Matches Planly's strict Zod contract discipline on both client forms and server API/Action boundaries. |

---

## 2. Preserving Planly Core vs. Standalone Enhancements

### Faithfully Reconstructed from Observed Planly
1. **5-Step Compact Onboarding Wizard (`/planly/draft`):**
   - Step 1: *About you* (Role, Experience, Target companies, Region, Coding language) + local guest persistence before login.
   - Step 2: *Build your preparation* (Recommended & additional subjects + per-subject knowledge levels + smart preset descriptions + auto-detection from user's prior practice records).
   - Step 3: *Review your roadmap* (Weighted topic hierarchy, manual add/remove customization, version snapshots + restore).
   - Step 4: *Setup weekly availability* (`Mon–Sun` hour steppers, `Copy hours` shortcut, live `Est. days` & total weekly hours).
   - Step 5: *Finalise your plan* (Plan name + uniqueness check, Start date `Today`/`Tomorrow`/`Custom` with remaining-daytime validation, live Sprint Preview, animated generation checklist).
2. **Sprint-First Execution Workspace (`/planly/[slug]`):**
   - Weekly sprints (`Sprint 1..N`) with `Completed`, `In progress`, `Upcoming`, `Catch up`, `Completed with backlog` states.
   - Day-by-day schedule (`Day 1..7`, `Today`, `Day off`) with tasks, estimated vs actual minutes, and Sprint Wrap-up.
   - Revision List (`Revision list (N)`), Sprint Notes (`Key ideas`, `Approach`, `Pseudocode`, `Time`, `Space`, `Common pointers`), and Sprint Performance analytics.
3. **Live Study Timer with Integrity Guards:**
   - Heartbeat persistence (`study_sessions`), `running` / `paused_manual` / `paused_inactivity` / `paused_tab_closed`, reload recovery modal (`Resume where you left off`), and zero-leakage of paused time.
4. **Missed-Day Recovery & Plan Adjustment:**
   - Automatic detection of overdue incomplete tasks and missed days.
   - `Catch-up` modal with `Add extra day` (shift forward), `Move to backlog`, and `Rebalance across remaining days` (respecting target deadline & daily max workload cap).
   - `Adjust plan` with dry-run preview diff (`old` vs `new` completion date and sprint changes) before committing.
   - `Take a break` (`Pause` / `Resume`) shifting future uncompleted tasks cleanly while preserving all completed work.

### Standalone Product Additions Required by Spec
Because our application is a standalone SaaS workspace (not embedded inside TakeUForward's external problem judge), we also build first-class native modules for:
1. **Curated Built-in Curriculum Seed:** Realistic, structured subjects & topics across DSA (`Arrays & Hashing`, `Two Pointers & Sliding Window`, `Binary Search`, `Linked Lists`, `Stacks & Queues`, `Trees & BST`, `Graphs`, `Dynamic Programming`), DBMS & SQL, Operating Systems, Computer Networks, OOPs, Low-Level Design (LLD), and System Design (HLD) — with prerequisite links, difficulty, theory/practice breakdown, and realistic time estimates.
2. **Interactive Daily Planner (`/planner`):** Drag/reorder tasks, edit durations, add personal tasks, add revision sessions, skip with reason, reschedule to another day, and filter by subject/status.
3. **Practice Tracking (`/practice`):** Dedicated problem-solving tracker linked to subjects, topics, and daily tasks (`difficulty`, `correctness`, `attempts`, `duration`, `notes`, `practice history`), plus solving from a daily task automatically updating practice logs and task status!
4. **Progress Analytics (`/analytics`):** Recharts visualizations of planned vs actual hours, weekly sprint velocity, subject-wise & topic-wise mastery, practice accuracy/difficulty distribution, study streak, and missed-task statistics.
5. **Settings & Preferences (`/settings`):** Profile, theme (`Light` / `Dark` / `System`), default availability, preferred study time, timer inactivity threshold, goal management, and account actions.

---

## 3. Pure Scheduling Engine Architecture (`src/engine/`)

- Completely **framework-agnostic and DB-free** pure TypeScript modules with deterministic outputs and comprehensive Vitest unit tests:
  - `src/engine/prioritization/`: Scores topics by `subjectPriority`, `topicRank`, `difficulty`, prerequisite topological order (`DAG` ordering so e.g. Arrays precede Two Pointers, Trees precede Graphs/DP), and user's `knowledgeLevel` multiplier (`new_to_this: 1.35x`, `basic: 1.15x`, `intermediate: 1.0x`, `strong: 0.70x` + revision focus).
  - `src/engine/workload/`: Calculates effective daily minutes from `mon..sun` availability, enforces deadline compression or warns when target completion date is tighter than capacity, injects spaced **practice** and **revision** tasks alongside theory tasks.
  - `src/engine/scheduler/`: Packs ordered topic tasks into **Study Days** (respecting `Day off` when 0 mins, splitting large topics cleanly without exceeding daily slot limits) and groups every 7 calendar days (or 1 week cycle) into **Weekly Sprints** with auto-generated sprint titles, objectives, and **Milestones**.
  - `src/engine/recovery/`: Pure functions for `previewCatchUp()`, `applyCatchUp()`, `previewAvailabilityAdjustment()`, and `applyBreakShift()` — always preserving immutable completed/in-progress history and repacking only remaining incomplete tasks.
