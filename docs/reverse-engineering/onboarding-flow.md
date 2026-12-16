# Planly — Onboarding Flow Analysis

---

## 1. Dual Step Model: 5 Visible Steps vs. 6 Internal Stages

- **[Observed]** On `/planly/draft` (Step 1), the bottom progress bar explicitly reads **`Step 1 of 5`** alongside a thin blue progress line.
- **[Evidence-Backed]** In the client bundle (`source-60`), two constants exist:
  1. `PLANLY_COMPACT_ONBOARDING_STEPS` (`PLANLY_COMPACT_ONBOARDING_TOTAL = 5`):
     1. `About you`
     2. `Build your preparation`
     3. `Review your roadmap`
     4. `Setup weekly availability`
     5. `Finalise your plan`
  2. `PLANLY_ANALYTICS_STEP_NAMES` (6 granular server/analytics steps):
     - `1: "about_you"`
     - `2: "subjects"`
     - `3: "levels"`
     - `4: "roadmap"`
     - `5: "availability"`
     - `6: "finalise"`
- **[Evidence-Backed]** Server draft step enum (`step` field on `drafts/{id}`):
  `draft_started` → `draft_goal_added` → `draft_subjects_selected` → `draft_levels_confirmed` → `draft_syllabus_reviewed` → `draft_availability_selected` → `draft_preview_ready` → `plan_generated` (or `draft_discarded`).
- **[Evidence-Backed]** Planly also supports an **alternate entry path** (`syllabus_source: "existing_subject"` with `source_subject_slug`) launched from PrepHub sheets (`"Plan with Planly"` button), which skips Steps 1–3 (`next_step: 4`, `resolvePlanlyDraftStep` floor = 4) and jumps straight to Roadmap / Availability / Finalise!

---

## 2. Step-by-Step Breakdown

### Step 1: About You (`about_you`)
- **[Observed]** Header: `About you` | Right actions: `Discard my plan` (disabled initially on blank draft), `Close`.
- **[Observed]** Visual preview (`3_wait-1.png`) also shows a mascot (`Tufy with notes`) and bubble `"Let's get to know you better!"`.
- **[Observed]** Desktop shows all 4 questions simultaneously as selectable pill/chip `RadioGroup` items; **[Evidence-Backed]** Mobile (`PlanlyMobileOnboarding`) walks through them one sub-screen at a time (`role` → `experience` → `target` → `region` → `summary`).
- **Questions & Exact Options [Observed & Evidence-Backed]:**
  1. **`1. Which role are you preparing for?*`** (`role`)
     - Observed on live `/planly/draft`: `SDE Intern`, `Software Engineer`
     - Additional options present in normalizer/schema (`source-58`): `Backend Engineer`, `Frontend Engineer`
  2. **`2. How much experience do you have?*`** (`experience`)
     - Observed on live `/planly/draft`: `0 - 2 years`, `2 - 5 years`, `5+ years`
     - Schema values: `fresher` (default/auto-resolved for `SDE Intern`), `0-2`, `2-5`, `5+`
  3. **`3. What kind of interviews are you mainly targeting?*`** (`interviewTarget`)
     - Observed on live `/planly/draft`: `Startups`, `FAANG`, `All Product Based Companies`, `Open to all`
     - Schema values: `Startups`, `FAANG`, `Product-based companies`, `Open to all`
  4. **`4. Which region are you preparing for?*`** (`companyRegion`)
     - Observed on live `/planly/draft`: `India`, `US/Europe/Others`
     - Schema values: `india`, `us_europe`, `others` (mapped to `us_europe` on save)
  - Note: **Preferred Coding Language** (`prefered_coding_language`: `cpp` [`C++`], `java` [`Java`], `python` [`Python`]) appears in `PlanlyCodingLanguageField` (`source-59`) and `buildGoalSavePayload` / `buildLevelsSavePayload`, defaulting to `"cpp"` and configurable when DSA/coding subjects are selected.
- **Validation [Evidence-Backed]:**
  - `Continue` button stays disabled until all required fields are selected.
  - Validation strings: `"Select a role to continue."`, `"Select your experience level."`, `"Select your interview target."`, `"Select the company region you are preparing for."`
- **Persistence:** Guest state saved to `sessionStorage["planly-guest-goal"]` (`"Draft saved locally"`). Authenticated state calls `POST /drafts/{id}` with `step: "draft_goal_added"`.

---

### Step 2: Build Your Preparation — Subjects & Knowledge Levels (`subjects` + `levels`)
- **[Evidence-Backed]** Transition mascot affirmation: `"Noted! / Got it! Next up — we'll lock in the subjects that matter."`
- **Sub-part 2A — Subject Selection (`subjects`):**
  - Fetches `GET /drafts/{id}/recommended-subjects`, returning:
    - `subjects[]`: recommended core subjects (`subject_slug`, `subject_name`, `importance`, `rank`, `reason`, `allowed_levels[]`)
    - `additional_subjects[]`: optional extra subjects
    - `hld_guidance`: optional contextual guidance banner (`code: "A" | "B"`, `title`, `message`) for High-Level Design relevance based on experience/target.
  - Observed subject slugs in bundle: `dsa` (`DSA`), `dbms` (`DBMS`), `oops` (`OOPs`), `lld` (`LLD`), `operating-system`, `computer-networks` (+ `sql`, `aptitude`, `hld` in broader platform).
  - Pre-selects recommended subjects (`Recommended — We've handpicked these subjects to best match your preparation needs. You can customise them however you like.`).
  - Users toggle subjects under **Selected subjects** and **Other additional subjects**.
  - Validation: `"Select at least one subject."`; stale/retired subjects must be removed (`"Remove subjects that are no longer available before continuing."`).
  - Primary CTA: `Continue with selected subjects`.

- **Sub-part 2B — Comfort / Knowledge Levels (`levels`) & Coding Language:**
  - Transition mascot affirmation: `"Subjects set. Let's mark your comfort level on each."`
  - Fetches `GET /drafts/{id}/level-autofill`, which inspects prior platform problem-solving activity (`detected`, `detected_level`, `allowed_levels`, `confidence`, `solved_count`, `total_count`).
  - Banner copy: `"We estimated your level from your TUF activity. You can change it before generating the plan."`
  - **Generic 4-tier levels (`PLANLY_LEVEL_OPTIONS`):**
    - `new_to_this` — *New to this* ("Little or no idea about this subject")
    - `basic` — *Basic* ("Know the basics, need structure")
    - `intermediate` — *Intermediate* ("Can solve common problems, need consistency")
    - `strong` — *Strong* ("Mainly need revision and advanced practice")
  - **Subject-specific descriptive presets (`PLANLY_SUBJECT_LEVEL_OPTIONS`):**
    - **DSA:** `Start from zero`, `DSA Foundations`, `Pattern Mastery`, `Quick Revision`
    - **Core CS (OS, CN, DBMS):** `Learn in Depth`, `Interview Preparation`
    - **OOPs / LLD:** `Learn from Fundamentals`, `Interview Preparation`
  - Includes `PlanlyCodingLanguageField` (`C++`, `Java`, `Python`).
  - Validation: `"Select a level for every subject."`, `"Select your preferred coding language."`
  - Primary CTA: `Confirm levels` → saves `step: "draft_levels_confirmed"`.

---

### Step 3: Review Your Roadmap (`roadmap`)
- **[Evidence-Backed]** Transition mascot affirmation: `"Levels locked. Here's a roadmap built around you."`
- **Content & Hierarchy:**
  - Displays `PlanlySyllabusSnapshot` (`total_est_minutes`, `subjects[]` → `categories[]` → `subcategories[]` → `topics[]` → `content_id`, `content_name`, `content_type`, `est_minutes`, `rank`).
  - Shows a **"Weighted schedule preview"**: *"Tasks are mixed across subjects in backend order. This is the planned sequence before availability packing."*
- **Customization Capabilities:**
  1. **Manual Editing:** Queue removals at subject, category, subcategory, or topic level (`removeSyllabusSubject`, `removeSyllabusCategory`, `removeSyllabusTopic`). Guardrail: `"Keep at least one topic in your roadmap."` / `"Keep at least one subject in your roadmap."`
  2. **AI Syllabus Assistant ("Ask Tufy"):** Conversational drawer/panel (`POST /drafts/{id}/syllabus/chat/messages` with SSE streaming events: `turn_started`, `agent_iteration`, `tool_call`, `tool_result`, `proposal`, `clarification`) allowing prompts like *"remove graphs, add SQL join practice"*. Proposals show `Added` / `Removed` diffs and require explicit user `Apply` or `Reject`.
  3. **Version History:** `GET /drafts/{id}/syllabus/versions` + `PlanlySyllabusVersionChanges` (added/removed items diff) + one-click `restore` (`"Version restored successfully"`).
- Primary CTA: `Confirm content` → saves `step: "draft_syllabus_reviewed"`.

---

### Step 4: Setup Weekly Availability (`availability`)
- **[Evidence-Backed]** Subtitle: *"Set a pace that works for you. Tell us how much time you can give each day so we can schedule your roadmap realistically."*
- **Controls (`PlanlyDialogs-module` & `source-60`):**
  - Per-weekday hour steppers (`Monday` through `Sunday`), stored in minutes (`mon..sun = hours * 60`).
  - `Copy hours` utility action (copy one day's hours to other days).
  - Live summary readout:
    - Total weekly hours (`"You have allocated a total of X hours for your weekly schedule."`)
    - Live `Est. days` calculation (`total_est_minutes` packed against weekly availability).
    - Encouragement tip: *"You can finish earlier by adding more hours on any day."*
- **Validation:**
  - At least 1 study hour per week (`"Allocate at least one study hour in your week."`).
  - No single day > 24 hours (`"A single day cannot exceed 24 study hours."`).
- Primary CTA: `Confirm availability` → saves `step: "draft_availability_selected"`.

---

### Step 5: Finalise Your Plan (`finalise`)
- **[Evidence-Backed]** Transition mascot affirmation: `"Schedule's in — time to finalise your plan."`
- **Two Views (`&view=preview` and `&view=details`):**
  1. **Plan Details:**
     - **Plan Name** (`Name my plan`): 1–60 characters, live uniqueness check via `name-check` (`"This plan name is already taken. Try another."`).
     - **Start Date** (`When do you want to start?`): `Today`, `Tomorrow`, `Custom date`.
       - Smart time-remaining check (`getPlanlyStartDateAvailability`): compares remaining seconds today in the user's timezone (`Asia/Kolkata` / client timezone) against `today`'s allocated study minutes. If insufficient time remains today, displays: *"There isn't enough time left today for your allocated study hours. Choose tomorrow or a later date — we'll adjust your roadmap from there."*
  2. **Your Sprint Preview (`GET /drafts/{id}/sprint-preview`):**
     - Summary metrics: `Total sprints`, `Subjects`, `Study hours`, `Est. duration`.
     - Expandable sprint list (`View all sprints` / `Hide rest`) showing each sprint's number, planned start/end dates, estimated hours, and day-by-day tasks!
- **Generation Sequence (`POST /drafts/{id}/generate`):**
  - **[Observed in `5_wait-2.png`]** Animated checklist interstitial (`Creating your personalized roadmap — Getting ready...`):
    1. *Understanding your goals*
    2. *Estimating preparation time*
    3. *Arranging the topics*
    4. *Organising into sprints*
    5. *Crafting your plan*
  - Routes to `/planly` or `/planly/:slug` upon completion.

---

## 3. Draft Resume & Discard Behavior
- **[Observed & Evidence-Backed]** `Discard my plan` opens a confirmation dialog (`"Discard this plan? This draft will be permanently removed and cannot be undone."`).
- **[Evidence-Backed]** Re-entering `/planly/draft` with an active incomplete draft checks `GET /drafts/current` and resumes at `mapDraftStepToWizardStep(draft.step)` while verifying `syllabus_version` and `contentRevision` currency so stale concurrent loads never overwrite newer edits.
