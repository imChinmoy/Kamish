# Planly — User Journey

---

## 1. End-to-End User Lifecycle

```
[Unauthenticated Visitor]
   │
   ├─▶ /planly (Landing & 7-stage interactive feature preview)
   │      └─ Click "Create my plan" ──▶ /planly/draft (Step 1: About you)
   │
   ├─▶ /dashboard (Planly promo card: "Build my plan" + legacy Daily Planner sign-in prompt)
   │      └─ Click "Build my plan" ──▶ /planly/draft
   │
   ▼
[Step 1 Guest Draft]
   │  Saves `planly-guest-goal` in sessionStorage
   │  Click "Continue" ──▶ Modal: "Save your goals and build your plan"
   │      ├─ "Get started" ──▶ /get-started?next=/planly/draft
   │      └─ "Skip for now" ──▶ Closes modal; stays on Step 1 (Step 2+ requires auth)
   │
   ▼
[Authenticated User]
   ├─▶ Onboarding Wizard (/planly/draft?step=1..6)
   │      ├─ Checks `/v1/plus/planly/drafts/entry-check` & `/drafts/current`
   │      ├─ Resumes existing draft or creates new draft (`POST /drafts`)
   │      └─ Completes Steps 1–5 (internally 6 sub-stages) ─▶ `POST /drafts/{id}/generate`
   │
   ├─▶ Planly Home (/planly & /planly?tab=completed)
   │      ├─ Lists Active / Scheduled / Paused / Locked / Completed plans
   │      ├─ Displays combined daily workload health banner if overloaded
   │      └─ Primary CTA per plan: `get_started` | `continue` | `view_plan` | `resume` | `start_next_sprint` | `view_summary`
   │
   ├─▶ Plan Detail Workspace (/planly/:slug)
   │      ├─ Header: Plan name, sprint/day position, start & est. completion dates, Adjust plan, Take a break
   │      ├─ Health / Catch-up / Pause / Free-window banners
   │      ├─ Today's Focus card + Daily Task list + Revision list toggle
   │      ├─ Weekly Sprint accordion / roadmap with Day 1..7 breakdown & Sprint Performance modal
   │      └─ Sprint Wrap-up -> Smart Notes (/planly/:slug/notes/:sprintId) & Sprint Quiz (/planly/:slug/:quizId)
   │
   └─▶ Task Execution & Study Loop
          ├─ Start Day (`POST /days/{dayId}/start`)
          ├─ Start Task (`POST /days/{dayId}/tasks/{taskId}/start`) -> Opens practice/theory workspace with Planly Task Chrome
          ├─ Live Timer Heartbeat (`POST /timer/{sessionId}/heartbeat`), Pause, Resume
          ├─ Complete / Skip / Mark for Revision
          └─ Return / Reload -> Catch-up modal if days missed -> Plan recalculates
```

---

## 2. Detailed Journey Stages

### Stage A — Discovery & Unauthenticated Entry
- **[Observed]** Visiting `https://takeuforward.org/planly` displays:
  - Left navigation sidebar (`PREP`: Dashboard, Prephub, Practice [DSA, SQL, Aptitude], **Planly**, Blogs; `ADDITIONAL`; `MY SPACE`; footer: Contact support, See plans and pricing, `Log in / Sign up`).
  - Top bar: Global Search, Streak icon, `Upgrade to Plus`.
  - Main hero card: Title, user avatar cluster + `70.7K+ plans created with Planly`, subtitle, two-column interactive preview card (7 clickable steps on left, live UI preview on right), and primary CTA `Create my plan ->` with `"Takes less than 3 minutes"`.
- **[Observed]** Clicking `Create my plan` routes directly to `/planly/draft` without forcing upfront registration.
- **[Observed]** Users can complete Step 1 (`About you` — 4 radio groups) as a guest. A status indicator displays `"Draft saved locally"`, and `sessionStorage` stores `planly-guest-goal`.
- **[Observed]** Clicking `Continue` after filling Step 1 triggers the `"Save your goals and build your plan"` dialog (`"Log in or sign up to save your selections and create your personalised study plan."`) with `"Skip for now"` and `"Get started"`. Clicking `"Skip for now"` dismisses the modal while keeping selections locally; clicking `"Continue"` again re-prompts auth, confirming Step 2+ is server-backed.

### Stage B — Authentication & Draft Hydration
- **[Observed]** `/get-started?next=%2Fplanly` offers Email OTP login (`1-Day session`) and Google OAuth (`30-Day session`), plus `"Skip and continue to Planly"`.
- **[Evidence-Backed]** Upon login and returning to `/planly/draft`, the client:
  1. Checks `GET /v1/plus/planly/drafts/entry-check` (evaluates `creation_policy`: `can_create_plan`, `max_active_plans`, `active_plan_count`, `free_plan_limit`).
  2. Checks `GET /v1/plus/planly/drafts/current` to resume an incomplete draft (`isPlanlyDraftResumable`: `plan_id` present and step not `plan_generated` or `draft_discarded`).
  3. Hydrates local `planly-guest-goal` if no conflicting server draft exists, or offers a `"Resume my plan"` / `"Discard draft"` choice (`"Finish or discard your draft plan to start another one."`).

### Stage C — Onboarding & Plan Generation
- **[Evidence-Backed]** User progresses through the remaining steps (Subjects & Knowledge Levels, Roadmap Review & Customization, Weekly Availability, Name & Start Date + Sprint Preview), with server autosave (`Draft saving…` → `Draft saved`).
- **[Evidence-Backed]** Submitting `Generate my plan` runs `POST /v1/plus/planly/drafts/{id}/generate` and routes to `/planly` or `/planly/:slug` with sprint 1 ready to start.

### Stage D — Daily Study, Practice & Timer Execution
- **[Evidence-Backed]** From `/planly/:slug` (or `/planly` home card), the user starts their active sprint and day (`Start studying` / `Start Sprint X`).
- **[Observed & Evidence-Backed]** Opening a task navigates with deep-link parameters (`?source=planly&plan=<slug>&task=<taskId>`) into the problem/study view, where a floating/top **Planly Task Chrome** displays `Task 2 / 4`, a dropdown of today's tasks, and a live timer (`Day · 4h 20m | 18:00 [pause]`).
- **[Evidence-Backed]** If the user pauses the timer, goes idle, or closes the tab (`paused_manual`, `paused_inactivity`, `paused_tab_closed`), a `"Timer paused — Resume where you left off"` modal prompts them to resume or exit Planly Mode.

### Stage E — Sprint Wrap-up, Notes, Quizzes & Analytics
- **[Observed & Evidence-Backed]** Completing Day 7 (or clicking `Complete sprint`) finishes the sprint. If pending tasks remain, a confirmation warns: *"You have N pending tasks of this sprint. By completing Sprint X, all N tasks will be moved to backlog."*
- **[Evidence-Backed]** After sprint completion, the user can open **Sprint Performance** (estimated vs actual hours chart + area breakdown), **Smart Notes** (structured per-problem notes: `Key ideas`, `Approach`, `Pseudocode`, `Time`, `Space`, `Common pointers`), and **Sprint Quiz** (MCQ questions with `Check answer`, `Explanation`, progress persistence, and submission).

### Stage F — Disruptions, Breaks & Recovery
- **[Observed & Evidence-Backed]** When days are missed, the plan health degrades (`on_track` → `slightly_behind` → `needs_attention`) and displays a Catch-up prompt: *"You missed X days with Y pending tasks."* Users choose between:
  1. **Add extra day** (`add_catch_up_day`) — inserts a catch-up day for pending tasks and shifts later tasks forward in order.
  2. **Continue with today's plan** (`move_to_backlog`) — moves pending tasks to backlog on their original days and keeps future schedule unchanged.
- **[Observed & Evidence-Backed]** Users can also proactively click **Take a break** (`POST /plans/{id}/pause` — *"Taking a break! We'll hold your spot"*) or **Adjust plan** (`/adjust/preview` → `/adjust/confirm`) to change weekly availability and preview the impact on completion dates and sprints before confirming.
