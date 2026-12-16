# Planly — Unknowns and Assumptions

This document explicitly tracks what could **not** be directly observed without a TakeUForward Plus account, versus what was observed/evidenced and what we assume for our independent implementation.

---

## 1. Directly Verified vs. Inaccessible Areas

### Directly Verified (Guest + REA Bundle Evidence)
- Landing page (`/planly`), Dashboard Planly integration (`/dashboard`), Auth entry (`/get-started`).
- Complete Step 1 onboarding UI (`/planly/draft`) and `sessionStorage["planly-guest-goal"]` draft persistence.
- All 7 interactive feature showcase previews on `/planly` (Steps 1–5 onboarding, generation interstitial, Sprint accordion, Day tasks & Wrap-up, Task Chrome & Live Timer, Progress tracker, Plan header with `Adjust plan` & `Take a break`).
- Complete client-side route structure, API endpoint map (`/v1/plus/planly/...`), Zod request/response schemas, state machine enums, validation copy, and mobile sub-step behavior.

### Unknown / Inaccessible Behavior `[Unknown]`
Because Steps 2–5 of `/planly/draft` and `/planly/:slug` require an authenticated TakeUForward session (`"Save your goals and build your plan"` modal), the following server-side internals were **not** directly observed at runtime:
1. **Exact server-side topic catalog & hour weights:** Which exact topics and `est_minutes` TakeUForward's Go backend assigns per `(role, experience, interview_target, region, subject, level)`.
2. **Exact multi-subject interleaving formula:** Client copy states *"Tasks are mixed across subjects in backend order. This is the planned sequence before availability packing"*, confirming weighted interleaving rather than finishing all of Subject A before Subject B, though the exact weight ratio is server-side.
3. **Inactivity timer threshold & heartbeat cadence:** Exact number of seconds between `/timer/{id}/heartbeat` calls and idle threshold before `paused_inactivity` fires.
4. **Auto-pause inactivity day threshold:** Exact number of missed days before a plan automatically transitions to `Auto-paused` (`inactivity_days`).
5. **Sprint Performance exact chart layout:** Bundle CSS confirms an estimated-vs-actual chart (`sprintPerformanceEstimateLine`) and area cards (`sprintPerformanceAreaCard`), while exact visual styling of the authenticated modal was not rendered.
6. **AI Syllabus Assistant ("Tufy") & AI Notes/Quiz prompts:** Backend LLM prompts and proposal JSON schemas are server-side.

---

## 2. Explicit Design Assumptions for Reconstruction `[Assumed]`

Where TakeUForward's server internals are `[Unknown]`, we adopt transparent, deterministic, testable rules:

1. **Topic Time Multipliers by Knowledge Level:**
   - `new_to_this`: `1.35×` base topic minutes (extra foundational theory + guided examples)
   - `basic`: `1.10×` base minutes
   - `intermediate`: `0.90×` base minutes (focused practice + targeted review)
   - `strong`: `0.65×` base minutes (skip introductory theory, focus on hard practice + revision)
2. **Multi-Subject Interleaving:**
   - Weighted round-robin across selected subjects proportional to `(subject_priority_weight * remaining_subject_minutes)` so users make steady weekly progress across DSA + Core CS / System Design rather than burning out on a single subject for 6 weeks straight.
3. **Prerequisite Ordering:**
   - Within each subject, topics follow strict topological prerequisite order (e.g., `Arrays & Hashing` → `Two Pointers` → `Sliding Window` → `Binary Search` → `Trees` → `Graphs` → `DP`).
4. **Practice & Revision Injection:**
   - Every learning block is paired with practice tasks, and every 7th active day / sprint boundary includes a consolidation revision task for topics studied in that sprint.
5. **Timer Heartbeat & Inactivity:**
   - Client flushes active seconds to the server every `15s` (plus on `pause`, `stop`, and `visibilitychange` / `pagehide` via `sendBeacon` or `keepalive` fetch).
   - Inactivity detector pauses timer cleanly after `10 minutes` (configurable in Settings) of no interaction, without counting idle time.
6. **Auto-Pause & Missed-Day Thresholds:**
   - Any past scheduled day (`calendar_date < today`) with `0` completed tasks is flagged `missed`; `1+` completed but incomplete is `partially_completed`.
   - Catch-up prompt activates immediately when `missed_days_count >= 1 && pending_tasks_count >= 1`.
   - Recovery offers 3 clear options: `Add catch-up day(s)`, `Rebalance across remaining days (respect deadline)`, and `Move to backlog`.
7. **Free vs. Plus Paywall:**
   - We do **not** lock users out of Planly features behind paywalls; every feature (plan creation, syllabus customization, plan deletion, sprint notes, sprint quizzes, full analytics) works seamlessly out of the box.
