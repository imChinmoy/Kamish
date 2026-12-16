# Planly — Feature Inventory

Every feature below includes what it does, user interaction, required inputs, state transitions, persistence, edge cases, and cross-feature dependencies.

---

## 1. Authentication & Session Management
- **Status:** **[Observed]** on `/get-started?next=%2Fplanly` + **[Evidence-Backed]** via `useAuthStore` / `tuf:login-gate:v1`.
- **What it does:** Gates persistent draft creation, plan generation, and all plan/task/timer APIs while letting guests explore `/planly` and Step 1 of `/planly/draft`.
- **Interaction:** Email OTP / passwordless or OAuth (`Continue with Google`), returning via `?next=` redirect.
- **Standalone requirement:** Replace TUF OTP/Google-only login with Supabase Auth (Sign up, Sign in, Sign out, Password reset, protected middleware routes, persistent sessions, profile management).

## 2. Planly Landing & Interactive Showcase (`/planly`)
- **Status:** **[Observed]** in screenshots `3_wait-1.png` .. `15_wait-7.png`.
- **What it does:** Introduces Planly to new/unauthenticated users with a 7-step interactive feature timeline on the left and synced live preview frames on the right, plus `Create my plan` CTA. For authenticated users with plans, `/planly` acts as **Planly Home** (Active/Completed tabs, plan cards, `Generate another plan` / `Resume my plan` / `Discard draft`, combined workload health banner).
- **Required inputs:** Authenticated user's plans list (`GET /plans`), current draft (`GET /drafts/current`), creation policy (`GET /drafts/entry-check`).
- **State changes & persistence:** Tab switching (`active` vs `completed`), plan card menu actions (`Rename`, `Pause`, `Resume`, `Restart as new plan`, `Delete`).
- **Edge cases:** Draft already in progress (`"Finish or discard your draft plan to start another one"`), empty active/completed states, combined daily workload overload across multiple active plans (`"Today's combined workload looks heavy. Consider adjusting availability."`).

## 3. Multi-Step Onboarding & Draft Autosave (`/planly/draft`)
- **Status:** **[Observed]** (Step 1) + **[Evidence-Backed]** (Steps 2–5).
- **What it does:** Captures role, experience, target companies, region, preferred language, subjects, per-subject knowledge levels (with activity autofill), customized syllabus, weekly availability, plan name, and start date.
- **Persistence:** Guest Step 1 in `sessionStorage["planly-guest-goal"]`; authenticated steps in draft tables (`drafts/{id}`) with optimistic/debounced autosave and revision-token guards (`ObsoletePlanlyRequest`, `syllabus_version_stale`).
- **Edge cases:** Concurrent edits, dropped SSE streams, back-navigation changing subjects/levels rewinding server step (`rewindPlanlyServerStepForContentChange`), insufficient remaining hours on `Today` forcing `Tomorrow` or `Custom date`.

## 4. Plan Generation & Scheduling Engine
- **Status:** **[Observed]** (`5_wait-2.png`, `7_wait-3.png`, `9_wait-4.png`) + **[Evidence-Backed]** (`sprint-preview`, `generate`).
- **What it does:** Converts a user's selected subjects, topic priorities, knowledge-level-adjusted estimated minutes, and `mon..sun` weekly availability into ordered **Weekly Sprints**, **Study Days** (including `Day off` when availability is 0), and **Study Tasks** (`theory` & `practice`).
- **Persistence:** Creates `study_plans`, `weekly_sprints`, `study_days`, `study_tasks`, and `syllabus_snapshots`.
- **Edge cases:** Zero-hour rest days (`is_day_off: true`), tasks exceeding a single day's slot, multiple subjects interleaved by backend priority weights (`"Tasks are mixed across subjects in backend order"`).

## 5. Plan Detail Workspace (`/planly/:slug`)
- **Status:** **[Observed]** (`7_wait-3.png`, `9_wait-4.png`, `15_wait-7.png`) + **[Evidence-Backed]** (`PlanlyPlanDetailResponseSchema`).
- **What it does:** Central execution hub for a study plan.
- **Sub-sections:**
  - **Header:** Plan display name (editable), current sprint & day (`Currently on : Sprint 3`), start date (editable until execution blocks it), `Est. completion` date (`initial_completion_date` vs `current_completion_date`), `Adjust plan`, `Take a break` / `Resume plan`, and overflow menu (`Rename`, `Restart as new plan`, `Delete`).
  - **Metric Summary Cards:** `Time spent` (`actual_minutes` vs `est_minutes`), `Sprints completed` (`2 of 6 sprints`), `Est. completion` (`30 Aug 2026`), `Overall Progress` %.
  - **Status/Health Banners:** Plan paused / auto-paused banner, Catch-up attention banner (`"You missed X days with Y pending tasks"`), Today's focus card (`Start studying` / `Continue` / `Done for today`).
  - **Sprint Accordion Roadmap:** Lists all sprints (`Sprint 1..N`), status badges (`Completed`, `In progress`, `Upcoming`, `Catch up`, `Completed with backlog`), planned dates, total estimated hours, and expandable days (`Day 1..7`, `Today` badge, `Day off` badge, tasks with est minutes & type icon).

## 6. Interactive Daily Planner & Task Execution
- **Status:** **[Observed]** (`9_wait-4.png`, `11_wait-5.png`) + **[Evidence-Backed]** (`PlanlyTaskSchema`, `PlanlyDayStatusSchema`).
- **What it does:** Manages daily study sessions and individual task lifecycles.
- **Task lifecycle statuses:** `not_started` → `in_progress` → `completed` | `skipped` | `moved_to_next_day` | `backlog`.
- **Day lifecycle statuses:** `upcoming` → `not_started` → `in_progress` → `completed` | `partially_completed` | `missed` | `vacation`.
- **Interactions:** Start Day (`POST /days/{dayId}/start`), Start Task (`POST /days/{dayId}/tasks/{taskId}/start`), Complete Task (`POST /tasks/{taskId}/complete`), update status (`Skipped`, etc.), reorder/add personal or revision tasks, sequential day unlocking (`"Complete the previous day to unlock this task"`, `"Start this sprint to unlock its tasks"`).
- **Edge cases:** Cross-tab progress synchronization (`planly:progress-changed` storage event), carried-forward / backlog badges (`is_carried_forward`, `is_backlog`).

## 7. Integrated Practice & Task Chrome
- **Status:** **[Observed]** (`11_wait-5.png`) + **[Evidence-Backed]** (`source-23`, `source-47`).
- **What it does:** Connects daily tasks directly to problem-solving and concept study. When a task is opened (`?source=planly&plan=<slug>&task=<taskId>`), a compact **Planly Task Chrome** renders in the top bar:
  - `Task 2 / 4` dropdown showing Today's tasks (`completed` with strikethrough + actual minutes, `In progress` green badge + elapsed minutes, `not_started` items).
  - Live elapsed timer (`Day · 4h 20m | 18:00 [pause]`).
- **Persistence:** Submitting/solving a problem in practice updates problem completion and optionally auto-completes or updates `actual_minutes` on the linked `planly_task_id` (`source-23`: `planly_task: { task_id, status, actual_minutes }`).
- **Standalone requirement:** Full built-in Practice Tracking module (problems solved, subject/topic association, difficulty, correctness, attempts, duration, notes, history) linked bidirectionally with daily tasks.

## 8. Live Study Timer & Session Tracking
- **Status:** **[Observed]** (`11_wait-5.png`) + **[Evidence-Backed]** (`PlanlyTimerStateSchema`, `TIMER_HEARTBEAT`).
- **Timer states:** `idle`, `running`, `paused_manual`, `paused_inactivity`, `paused_tab_closed`, `stopped`.
- **What it does:** Tracks active study seconds per task/day/session without counting paused/idle/closed time.
- **Persistence:** Sends periodic `POST /timer/{sessionId}/heartbeat` with `last_sequence` and `active_seconds`, plus explicit `POST /timer/{sessionId}/pause` and `POST /timer/{sessionId}/resume`.
- **Edge cases:** Page refresh, browser tab close, or user inactivity triggers `paused_tab_closed` / `paused_inactivity` and shows `"Timer paused — Resume where you left off"` modal on return so paused duration is never counted.

## 9. Revision List & Revision Mode
- **Status:** **[Evidence-Backed]** (`PLAN_REVISION_TASKS`, `PLAN_TASK_REVISION`, `isPlanlyRevisionMode`).
- **What it does:** Users can mark/unmark any task for revision (`"Mark task for revision"` / `"Remove task from revision"`), view a filtered `Revision list (N)` grouped by sprint (`Sprint X` / `Other tasks`), and launch tasks in revision mode (`&mode=revision`).

## 10. Sprint Wrap-up, Sprint Performance & Progress Analytics
- **Status:** **[Observed]** (`9_wait-4.png`) + **[Evidence-Backed]** (`PLAN_SPRINT_PERFORMANCE`, `sprintPerformance*`).
- **What it does:**
  - `Complete sprint` modal warns if pending tasks exist (`"moved to backlog"`).
  - **Sprint Performance** dialog renders an Estimated vs. Actual time comparison chart (`sprintPerformanceChart`, `sprintPerformanceEstimateLine`) and subject/topic area cards (`sprintPerformanceAreaCard`).
  - Plan-level & global analytics track overall completion %, sprint completion, topic completion, planned vs actual hours, streak days, practice stats, and missed-day counts.

## 11. Sprint Study Notes & Sprint Quizzes
- **Status:** **[Evidence-Backed]** (`source-60`: `/planly/:slug/notes/:sprintId`, `/planly/:slug/:quizId`).
- **Smart Notes:** Structured per-task/problem notes per sprint with fields: `Key ideas`, `Approach`, `Pseudocode`, `Time` (complexity, e.g. `O(N)`), `Space` (e.g. `O(1)`), and `Common pointers` (list). Supports full inline edit mode, `Unsaved changes` guard, `Ctrl/Cmd + S` shortcut, and word count.
- **Sprint Quizzes:** Multi-question MCQ quiz per sprint (`Question X of Y`), `Check answer` immediate feedback (`Correct` / `Incorrect` + `Explanation`), `Previous`/`Next`, persisted attempt progress (`/quiz-attempts/{id}/progress`), and final submission (`/submit`).

## 12. Missed-Day Catch-Up, Plan Adjustment & Take a Break
- **Status:** **[Observed]** (`15_wait-7.png`) + **[Evidence-Backed]** (`PlanlyCatchUpPlanResponseSchema`, `PLAN_ADJUST_PREVIEW`, `PLAN_PAUSE`).
- **Missed-Day Catch-Up:**
  - Triggered when `missed_days_count > 0` and `pending_tasks_count > 0`.
  - Shows missed days, pending tasks, and estimated catch-up minutes.
  - Two explicit recovery strategies:
    1. `add_catch_up_day` (*"Add an extra day to study pending tasks first, shifting later tasks forward in the same order."*)
    2. `move_to_backlog` (*"Continuing with today's plan keeps pending tasks as backlog on their original days and leaves the remaining schedule unchanged."*)
- **Adjust Plan:**
  - User updates weekly `mon..sun` availability and previews impact (`adjustPlanPreviewDialog`: old vs new completion date, duration delta, sprint-by-sprint changes) before calling `adjust/confirm`.
- **Take a Break (Pause / Resume):**
  - `POST /plans/{id}/pause` holds progress (`Plan paused`), and `POST /plans/{id}/resume` recalculates future dates around `paused_days` (`"we'll shift your plan around the break"`). Also supports automatic inactivity pause (`Auto-paused: Your plan was paused due to inactivity`).
