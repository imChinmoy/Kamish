# Planly — Product Overview

> **Investigation target:** `https://takeuforward.org/planly` (and `/planly/draft`, `/dashboard`, `/get-started`)
> **Investigation date:** 2026-12-16
> **Evidence provenance:** REA MCP browser scenario captures (`capture_browser_scenario` launching Chromium 158.0.8127.107), exported script bundles (`export_web_scripts`), visual screenshot inspection, and DOM/accessibility snapshots.

---

## 1. Evidence Classification Legend

Throughout `docs/reverse-engineering/`, every claim is categorized as one of:
- **[Observed]** — Directly seen in rendered browser UI, screenshots, accessibility trees, or live network transactions.
- **[Evidence-Backed]** — Derived from public client-side bundle Zod schemas, route registries, UI copy dictionaries, or API endpoint builders retained in REA captures.
- **[Assumed]** — Reasonable product/engineering inference where server-side execution or authenticated views were not directly accessible.
- **[Unknown]** — Behavior gated behind authentication or executed exclusively on TakeUForward's Go backend (`backend-go.takeuforward.org`).

---

## 2. What Planly Is

Planly is TakeUForward's **goal-driven, sprint-based technical interview preparation planner** integrated into the broader TUF prep ecosystem (`/dashboard`, `/prep-hub`, `/practice/dsa`, `/practice/sql`, `/practice/aptitude`).

- **[Observed]** Landing headline: *"Get a preparation roadmap built around your goals"* with social proof *"70.7K+ plans created with Planly"* and subheadline *"Answer a few questions, and Planly will create a personalised daily study plan based on your goals, level, subjects, and available time."*
- **[Observed]** On `/dashboard`, Planly replaces the legacy Daily Planner widget (*"Daily Planner will be removed on 18 Dec."*), presenting a prominent card (`PLANLY - Your personal planner` — *"Know what to study every day and readjust as you go"*).
- **[Evidence-Backed]** Planly is not a static checklist; it is a stateful, time-bound **Study Plan → Weekly Sprints → Study Days → Study Tasks** execution system with:
  1. Multi-step personalized onboarding & draft autosave (`/planly/draft`).
  2. Personalized subject & level selection (including autofill from platform solve history).
  3. Syllabus review & customization (manual topic/category removal, version history, and optional AI assistant *"Tufy"*).
  4. Weekday-granular availability packing (`mon`..`sun` minutes) and start-date validation.
  5. Sprint-by-sprint execution (`/planly/:slug`) with sequential day/task unlocking, live task timer with heartbeat & inactivity/tab-close detection, integrated practice problem solving (`?source=planly&plan=...&task=...`), revision list marking, sprint performance analytics, sprint study notes (`/planly/:slug/notes`), sprint quizzes (`/planly/:slug/:quizId`), plan adjustment, "Take a break" (pause/resume), and missed-day catch-up recovery.

---

## 3. Core Value Proposition & User Loop

```
Goal & Constraints ─▶ Syllabus & Level Calibration ─▶ Sprint & Day Packing
        ▲                                                      │
        │                                                      ▼
Plan Adjustment / ◀── Progress, Performance, ◀── Daily Execution + Timer +
Missed-Day Catch-Up    Notes & Sprint Quiz        Practice & Revision
```

- **[Observed]** The Planly landing page summarizes the end-to-end loop in 7 interactive stages:
  1. **About you** — Role, experience, target company type, company region.
  2. **Understanding your goals** — Roadmapping progress (*"Understanding your goals → Estimating preparation time → Arranging the topics → Organising into sprints → Crafting your plan"*).
  3. **Personalised weekly sprints** — Ordered sprints (e.g., `Sprint 1 · Arrays, Strings & Hashing`, `Sprint 2 · Sorting & Binary Search`, `Sprint 3 · Linked Lists, Stacks & Queues`, `Sprint 4 · Trees & Binary Search Trees`, `Sprint 5 · Graphs & Dynamic Programming`) with estimated hours and status badges (`Completed`, `In progress`, `Upcoming`).
  4. **Solve & Practice** — Day-by-day task breakdown inside a sprint (`Day 1 · Est. 2h 15m · Today`, `Day 3 · Day off`), mixing concept/learning tasks, problem-solving tasks, and review tasks, plus sprint wrap-up.
  5. **Track your time** — Embedded workspace chrome inside coding/study views showing `Task 2 / 4`, `"Today's task"` popover, active timer (`Day · 4h 20m | 18:00`) with pause/resume controls.
  6. **Progress tracker** — *"Every task becomes visible momentum."*
  7. **Missed a Day/Task?** — Plan header with `Adjust plan` and `Take a break` actions, sprint completion counters (`2 of 6 sprints`), and dynamic `Est. completion` date (`30 Aug 2026`).

---

## 4. Relationship to Surrounding Ecosystem & Standalone Target

- **[Observed]** On TakeUForward, Planly lives inside an authenticated SaaS shell with `Free` vs `Plus` tiers (`free_day_count`, `free_max_daily_minutes`, `free_window_ends_at`, `upgrade_required`).
- **[Evidence-Backed]** Some features in TakeUForward's Planly are gated behind `Plus` (`PlanlySyllabusFeatureGate`, `Generate Notes is a Plus Feature`, `Generate Quiz is a Plus Feature`, `Free plans allow up to X hours a day`, `Free Planly plans cannot be deleted`).
- **[Assumed]** For our standalone reconstruction, we are building the **complete product experience** natively (auth, onboarding, planning engine, sprints, daily planner, practice tracking, live timer, progress analytics, missed-day recovery, settings) without artificial paywall lockouts, using deterministic scheduling algorithms and Supabase Auth + Drizzle/PostgreSQL persistence.
