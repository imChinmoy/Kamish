# Planly — Interaction Map & Feature Dependency Graph

---

## 1. System Feature Dependency Map

```
                   ┌──────────────────────────┐
                   │   Auth & User Profile    │
                   │  (Supabase Auth + Prefs) │
                   └────────────┬─────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────┐
│                    Onboarding & Drafts                      │
│  Role / Exp / Target / Region / Language                    │
│       ──▶ Subjects ──▶ Knowledge Levels (Autofill)          │
│       ──▶ Syllabus Snapshot (+ Manual Edit / History)       │
│       ──▶ Weekly Availability (Mon–Sun) ──▶ Name & Start    │
└───────────────────────────────┬─────────────────────────────┘
                                │ generate()
                                ▼
┌─────────────────────────────────────────────────────────────┐
│              Deterministic Scheduling Engine                │
│  Inputs: Topics, Difficulty, Est. Mins, Level Multipliers,  │
│          Priority Weights, Mon–Sun Hours, Start Date        │
│  Outputs: Study Plan ─▶ Weekly Sprints ─▶ Study Days/Tasks  │
└──────────────┬───────────────────────────────┬──────────────┘
               │                               │
               ▼                               ▼
┌────────────────────────────┐   ┌────────────────────────────┐
│     Main Dashboard &       │   │   Weekly Sprint System     │
│     Planly Home (/planly)  │◀──│  (/planly/:slug)           │
│  - Today's schedule & %    │   │  - Sprint 1..N accordion   │
│  - Active/Paused/Completed │   │  - Day 1..7 task breakdown │
│  - Streak & Health         │   │  - Wrap-up, Notes, Quiz    │
└──────────────┬─────────────┘   └─────────────┬──────────────┘
               │                               │
               └───────────────┬───────────────┘
                               ▼
┌─────────────────────────────────────────────────────────────┐
│             Daily Planner & Execution Loop                  │
│  Start Day ─▶ Start Task ─▶ Study Timer (Heartbeat/Pause)   │
│                     │              │                        │
│                     ▼              ▼                        │
│             Practice Tracking   Actual Minutes              │
│             (Problems/Notes)    & Session History           │
└──────────────┬───────────────────────────────┬──────────────┘
               │                               │
               ▼                               ▼
┌────────────────────────────┐   ┌────────────────────────────┐
│     Progress Analytics     │   │  Missed-Day Recovery &     │
│  - Subject & topic %       │   │  Plan Customization          │
│  - Planned vs Actual hrs   │   │  - Detect overdue/missed   │
│  - Sprint Performance      │   │  - Catch-up strategies     │
│  - Practice & Streak stats │   │  - Adjust hours / Pause    │
└────────────────────────────┘   └────────────────────────────┘
```

---

## 2. Route & Navigation Map

| Route | Purpose | Evidence Source |
|---|---|---|
| `/planly` | Guest landing / Authenticated Planly Home (`?tab=active\|completed`) | `[Observed]` & `[Evidence-Backed]` |
| `/planly/draft` | 5-step onboarding wizard (`?step=1..6&view=preview\|details`, `?step=success`) | `[Observed]` & `[Evidence-Backed]` |
| `/planly/:slug` | Plan execution workspace (Today, Sprints, Days, Tasks, Catch-up, Adjust, Break) | `[Evidence-Backed]` |
| `/planly/:slug/notes` | Plan-wide or active sprint study notes view | `[Evidence-Backed]` |
| `/planly/:slug/notes/:sprintId` | Specific sprint study notes editor (`Key ideas`, `Approach`, `Pseudocode`, `Time`, `Space`, `Common pointers`) | `[Evidence-Backed]` |
| `/planly/:slug/:quizId` | Sprint quiz attempt & review screen | `[Evidence-Backed]` |
| `/practice/*?source=planly&plan=:slug&task=:taskId` | Deep-linked practice/study workspace with Planly Task Chrome & live timer | `[Observed]` & `[Evidence-Backed]` |
| `/dashboard` | Overall preparation dashboard containing Planly summary card & Daily Focus | `[Observed]` |

*(For our standalone application, we will expose clean, dedicated top-level navigation routes—`/dashboard`, `/planly`, `/planly/draft`, `/planly/[slug]`, `/planner`, `/practice`, `/analytics`, `/settings`—while preserving every Planly workflow and deep-link integration.)*

---

## 3. Core User Interaction Flows

### Flow 1: Onboarding Step Progression & Dependency Invalidation
1. User selects Step 1 fields (`role`, `experience`, `interviewTarget`, `companyRegion`) → enables `Continue`.
2. Changing Step 1 inputs invalidates cached `recommendedSubjects` key (`planlyRecommendationKey`) and resets downstream steps cleanly if subjects change.
3. Selecting/deselecting subjects in Step 2 updates `selectedSubjectIds` and triggers `level-autofill` key (`planlyLevelAutofillKey`).
4. Confirming levels generates `syllabus_snapshot` (`syllabus_snapshot_id`, `syllabus_snapshot_version`).
5. Editing the syllabus creates a new version; restoring an older version updates the active snapshot.
6. Changing weekly `mon..sun` availability recalculates `Est. days` live and invalidates stale `sprint-preview` results.
7. Picking `Today` vs `Tomorrow` vs `Custom date` runs real-time remaining-daylight validation (`canStartToday`).

### Flow 2: Starting a Study Session & Timer Synchronization
1. User clicks `Start studying` (Today's first pending task) or clicks a specific unlocked task.
2. Client calls `POST /days/{dayId}/start` (if day is `not_started`) and `POST /days/{dayId}/tasks/{taskId}/start`.
3. Server creates/resumes a `study_session` (`session_id`, `timer_state = "running"`, `last_sequence = 0`, `active_seconds`).
4. Every heartbeat interval, client sends `POST /timer/{sessionId}/heartbeat` with incremented sequence and active seconds.
5. **Visibility / Inactivity / Refresh Guard:**
   - Manual pause → `POST /timer/{sessionId}/pause` (`paused_manual`).
   - Idle timeout → `paused_inactivity`.
   - `beforeunload` / `visibilitychange` → `paused_tab_closed`.
   - Reloading page sees non-running timer state and opens `"Timer paused — Resume where you left off"` modal. Paused elapsed wall time is **never** added to `active_seconds`.

### Flow 3: Completing a Task & Cross-Module Sync
1. User marks task complete (from Daily Planner, Plan Detail, or Practice submission).
2. Server sets `task.status = "completed"`, `completed_at = now()`, updates `day.tasks_completed` and `day.actual_minutes`, recalculates `day.status` (`in_progress` → `partially_completed` → `completed`), and updates sprint/plan progress percentages and streak.
3. Client broadcasts `planly:progress-changed` so Dashboard, Sprint cards, and Task Chrome update immediately.

### Flow 4: Missed-Day Detection & Recovery
1. On loading Planly Home or Plan Detail, server compares `calendar_date < calendar_today` for non-off, non-vacation days with incomplete tasks.
2. Days past due with `0` tasks completed transition to `missed`; partially completed past days transition to `partially_completed`.
3. `catch_up.required = true` triggers the Catch-up Banner & Modal (`missed_days_count`, `pending_tasks_count`, `estimated_catch_up_minutes`).
4. User selects a recovery option:
   - **Add extra day (`add_catch_up_day`):** Packs pending overdue tasks into a catch-up day (or spread without exceeding daily caps), shifts subsequent uncompleted sprint days forward, updates `current_completion_date`, and sets sprint status to `catch_up`.
   - **Move to backlog (`move_to_backlog`):** Marks overdue pending tasks as `backlog` (`is_backlog: true`) so they remain accessible in a backlog drawer/filter without disturbing upcoming scheduled dates.
   - *(Enhanced in our implementation: also support **Rebalance across remaining days** before the original deadline within a safe max daily overload cap!)*

### Flow 5: Plan Adjustment & Pause/Resume
1. User clicks `Adjust plan` → edits `mon..sun` availability (or target deadline/rest days) → clicks Preview (`POST /adjust/preview`).
2. Preview modal displays `old` vs `new` completion date, duration change, and affected sprint diffs.
3. Confirm (`POST /adjust/confirm`) repacks all **uncompleted** tasks from today onward while **preserving all completed tasks, logged `actual_minutes`, practice records, and sprint history**.
4. User clicks `Take a break` → `POST /plans/{id}/pause` (`status = "paused"`). Clicking `Resume plan` (`POST /plans/{id}/resume`) shifts future uncompleted days forward by the break duration and recalculates `current_completion_date`.
