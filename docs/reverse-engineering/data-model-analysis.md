# Planly — Data Model Analysis

All schemas below are derived from **`[Evidence-Backed]`** client Zod schemas (`source-54`, `source-58`, `source-60`) and **`[Assumed]`** relational normalization for our PostgreSQL + Drizzle ORM implementation.

---

## 1. Observed Core Entities & Enums

### Enumerations `[Evidence-Backed]`
- **Plan Status (`PlanlyPlanStatusSchema`):** `scheduled`, `active`, `paused`, `locked`, `completed`, `dropped`, `deleted`
- **Plan Health (`PlanlyPlanHealthSchema`):** `on_track`, `slightly_behind`, `needs_attention`, `overloaded`
- **Sprint Status (`PlanlySprintStatusSchema`):** `upcoming`, `active`, `catch_up`, `completed`, `completed_with_backlog`
- **Day Status (`PlanlyDayStatusSchema`):** `upcoming`, `not_started`, `in_progress`, `completed`, `partially_completed`, `missed`, `vacation`
- **Task Status (`PlanlyTaskStatusSchema`):** `not_started`, `in_progress`, `completed`, `skipped`, `moved_to_next_day`, `backlog`
- **Task Type (`PlanlyTaskTypeSchema`):** `theory`, `practice`
- **Timer State (`PlanlyTimerStateSchema`):** `idle`, `running`, `paused_manual`, `paused_inactivity`, `paused_tab_closed`, `stopped`
- **Notes / Quiz Generation Status (`PlanlyNotesStatusSchema`):** `none`, `generating`, `ready`, `failed`
- **Catch-up Strategy:** `add_catch_up_day`, `move_to_backlog` *(plus `rebalance_remaining_days` in our engine)*
- **Onboarding Step Keys:** `draft_started`, `draft_goal_added`, `draft_subjects_selected`, `draft_levels_confirmed`, `draft_syllabus_reviewed`, `draft_availability_selected`, `draft_preview_ready`, `plan_generated`, `draft_discarded`
- **Knowledge Levels:** `new_to_this`, `basic`, `intermediate`, `strong`
- **Coding Languages:** `cpp`, `java`, `python`

---

## 2. Entity Shapes Observed in API Contracts `[Evidence-Backed]`

### Draft / Onboarding Session
- `plan_id`, `step`, `syllabus_source` (`curated | existing_subject`), `source_subject_slug`
- `plan_name`, `role`, `experience`, `interview_target`, `company_region`, `prefered_coding_language`
- `subjects[]`: `{ subject_slug, selected, edited_level }`
- `availability`: `{ mon, tue, wed, thu, fri, sat, sun }` (minutes per weekday)
- `start_date`, `timezone`
- `syllabus_snapshot_id`, `syllabus_snapshot_version`, `syllabus_snapshot`

### Syllabus Hierarchy (`PlanlySyllabusSnapshotSchema`)
```
SyllabusSnapshot (total_est_minutes)
 └─ Subject (subject_slug, subject_name, selected_level, importance, priority_rank, est_minutes)
     └─ Category (id, name, slug, est_minutes)
         ├─ Subcategory (id, name, slug, type, est_minutes)
         │   └─ Topic/ContentItem (content_id, content_name, content_slug, content_type, est_minutes, rank)
         └─ Direct Topic/ContentItem
```

### Study Plan (`PlanlyPlanDetailResponseSchema` / `PlanlyListPlanSchema`)
- `plan_id`, `slug`, `display_name`, `role`, `interview_target`, `status`, `health`
- `start_date`, `initial_completion_date`, `current_completion_date`
- `current_sprint_no`, `current_day_no`, `last_activity_at`, `paused_at`, `paused_days`, `completed_at`
- `progress`: `{ percent_completed, sprints_completed, sprints_total, topics_completed, topics_total, actual_minutes, est_minutes }`
- `timer`: `{ session_id, active_task_id, active_day_id, timer_state, active_seconds, last_sequence }`
- `catch_up`: `{ required, missed_days_count, pending_tasks_count, estimated_catch_up_minutes, options[] }`

### Weekly Sprint
- `sprint_id`, `sprint_no`, `status`, `catch_up_status`
- `sprint_availability`: `{ mon..sun }`
- `planned_start_date`, `planned_end_date`, `actual_start_date`, `actual_end_date`
- `initial_days_assigned`, `actual_days_taken`, `total_est_minutes`, `total_actual_minutes`
- `focus_areas`, `backlog_task_ids[]`

### Study Day
- `day_id`, `sprint_id`, `plan_day_no`, `sprint_day_no`, `calendar_date`, `status`
- `est_minutes`, `actual_minutes`, `tasks_total`, `tasks_completed`, `purpose`
- `is_day_off`, `is_catch_up_day`

### Study Task (`PlanlyTaskSchema`)
- `task_id`, `sprint_id`, `day_id`, `subject_slug`, `type` (`theory | practice`)
- `content_id`, `content_name`, `content_slug`, `content_type`
- `status`, `est_minutes`, `actual_minutes`, `rank`
- `completed_at`, `last_session_at`
- `is_carried_forward`, `is_backlog`, `is_revision`

---

## 3. Target Normalized PostgreSQL Schema (Drizzle ORM) `[Assumed & Planned]`

To satisfy both Planly's observed data model and all standalone product requirements (practice tracking, personal tasks, milestones, task history, notification prefs), our Drizzle schema in `src/lib/db/schema.ts` will define:

1. **`profiles`** — `id` (UUID matching Supabase Auth `auth.users.id`), `full_name`, `email`, `avatar_url`, `timezone`, `preferred_language`, `theme_preference`, `created_at`, `updated_at`
2. **`user_preferences`** — `user_id` (FK), `daily_reminder_enabled`, `reminder_time`, `auto_pause_minutes`, `inactivity_pause_enabled`, `streak_target_minutes`, `default_study_time_of_day`
3. **`subjects`** — Canonical catalog (`id`, `slug`, `name`, `description`, `default_importance`, `display_order`, `is_core`)
4. **`topics`** — Canonical topic catalog (`id`, `subject_id`, `category_name`, `subcategory_name`, `slug`, `title`, `task_type` [`theory|practice|revision`], `difficulty` [`easy|medium|hard`], `base_est_minutes`, `priority_rank`, `prerequisite_topic_id`, `objectives_json`)
5. **`preparation_goals` (Drafts & Active Goal Config)** — `id`, `user_id`, `status` (`draft | generated | discarded`), `wizard_step`, `plan_name`, `role`, `experience`, `interview_target`, `company_region`, `preferred_language`, `target_completion_date`, `preferred_study_time`, `start_date`, `availability_json` (`mon..sun` mins), `syllabus_snapshot_id`, `created_at`, `updated_at`
6. **`user_subjects`** — `id`, `goal_id`, `subject_id`, `selected`, `knowledge_level` (`new_to_this | basic | intermediate | strong`), `priority_weight`, `focus_preset`
7. **`user_topics`** — `id`, `goal_id`, `topic_id`, `included`, `custom_est_minutes`, `order_index`, `existing_mastery`
8. **`syllabus_versions`** — `id`, `goal_id`, `version_no`, `snapshot_json`, `change_summary`, `created_at`
9. **`study_plans`** — `id`, `user_id`, `goal_id`, `slug`, `display_name`, `status`, `health`, `start_date`, `target_end_date`, `initial_completion_date`, `current_completion_date`, `availability_json`, `total_est_minutes`, `total_actual_minutes`, `paused_at`, `paused_days`, `completed_at`, `last_activity_at`, `created_at`, `updated_at`
10. **`weekly_sprints`** — `id`, `plan_id`, `sprint_no`, `title`, `status`, `objectives_json`, `focus_subjects_json`, `planned_start_date`, `planned_end_date`, `actual_start_date`, `actual_end_date`, `initial_days_assigned`, `actual_days_taken`, `total_est_minutes`, `total_actual_minutes`
11. **`study_days`** — `id`, `plan_id`, `sprint_id`, `plan_day_no`, `sprint_day_no`, `calendar_date`, `status`, `purpose`, `available_minutes`, `est_minutes`, `actual_minutes`, `is_day_off`, `is_catch_up_day`
12. **`study_tasks`** — `id`, `plan_id`, `sprint_id`, `day_id`, `topic_id` (nullable for personal tasks), `subject_id` (nullable), `title`, `description`, `task_type` (`theory | practice | revision | personal`), `difficulty`, `status`, `priority` (`high | medium | low`), `est_minutes`, `actual_minutes`, `rank`, `notes`, `skip_reason`, `is_carried_forward`, `is_backlog`, `is_revision`, `completed_at`, `created_at`, `updated_at`
13. **`study_sessions` (Timer Tracking)** — `id`, `user_id`, `plan_id`, `task_id`, `subject_id`, `timer_state`, `started_at`, `ended_at`, `last_heartbeat_at`, `active_seconds`, `last_sequence`, `created_at`
14. **`practice_records`** — `id`, `user_id`, `plan_id`, `task_id` (nullable), `subject_id`, `topic_id` (nullable), `problem_title`, `problem_slug`, `platform_source`, `difficulty` (`easy | medium | hard`), `is_correct`, `attempts`, `duration_minutes`, `notes`, `solved_at`
15. **`sprint_notes`** — `id`, `user_id`, `sprint_id`, `task_id` (nullable), `title`, `key_ideas`, `approach`, `pseudocode`, `time_complexity`, `space_complexity`, `common_pointers_json`, `updated_at`
16. **`milestones`** — `id`, `plan_id`, `sprint_id` (nullable), `title`, `description`, `target_date`, `achieved_at`, `status`
17. **`task_history`** — Audit log (`id`, `user_id`, `task_id`, `action` [`created|started|completed|skipped|rescheduled|backlog|edited`], `from_status`, `to_status`, `metadata_json`, `created_at`)
18. **`notifications`** — `id`, `user_id`, `type`, `title`, `body`, `read_at`, `created_at`

All user-owned tables will enforce strict server-side ownership checks (`eq(table.userId, sessionUser.id)`), proper foreign-key `onDelete: "cascade"` / `"set null"`, unique constraints (`(user_id, slug)` on `study_plans`, `(plan_id, sprint_no)` on `weekly_sprints`), and indexes on `(user_id, status)`, `(day_id, rank)`, and `(calendar_date)`.
