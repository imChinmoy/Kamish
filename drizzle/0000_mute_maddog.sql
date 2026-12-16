CREATE TABLE "milestones" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "milestones_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"plan_id" bigint NOT NULL,
	"sprint_id" bigint,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"target_date" date NOT NULL,
	"achieved_at" timestamp with time zone,
	"status" text DEFAULT 'upcoming' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "notifications_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"type" text NOT NULL,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"action_href" text,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "practice_records" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "practice_records_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"plan_id" bigint,
	"task_id" bigint,
	"subject_id" bigint NOT NULL,
	"topic_id" bigint,
	"problem_title" text NOT NULL,
	"problem_slug" text,
	"difficulty" text DEFAULT 'medium' NOT NULL,
	"is_correct" boolean DEFAULT true NOT NULL,
	"attempts" integer DEFAULT 1 NOT NULL,
	"duration_minutes" integer DEFAULT 20 NOT NULL,
	"notes" text,
	"solved_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "preparation_goals" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "preparation_goals_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"wizard_step" text DEFAULT 'draft_started' NOT NULL,
	"plan_name" text,
	"role" text,
	"experience" text,
	"interview_target" text,
	"company_region" text,
	"preferred_language" text DEFAULT 'cpp' NOT NULL,
	"preferred_study_time" text DEFAULT 'evening' NOT NULL,
	"target_completion_date" date,
	"start_date" date,
	"availability" jsonb DEFAULT '{"mon":120,"tue":120,"wed":120,"thu":120,"fri":120,"sat":180,"sun":0}'::jsonb NOT NULL,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"active_snapshot_id" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"full_name" text DEFAULT '' NOT NULL,
	"avatar_url" text,
	"timezone" text DEFAULT 'UTC' NOT NULL,
	"preferred_language" text DEFAULT 'cpp' NOT NULL,
	"theme_preference" text DEFAULT 'system' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sprint_notes" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "sprint_notes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"plan_id" bigint NOT NULL,
	"sprint_id" bigint NOT NULL,
	"task_id" bigint,
	"title" text NOT NULL,
	"key_ideas" text DEFAULT '' NOT NULL,
	"approach" text DEFAULT '' NOT NULL,
	"pseudocode" text DEFAULT '' NOT NULL,
	"time_complexity" text DEFAULT '' NOT NULL,
	"space_complexity" text DEFAULT '' NOT NULL,
	"common_pointers" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "study_days" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "study_days_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"plan_id" bigint NOT NULL,
	"sprint_id" bigint NOT NULL,
	"user_id" uuid NOT NULL,
	"plan_day_no" integer NOT NULL,
	"sprint_day_no" integer NOT NULL,
	"calendar_date" date NOT NULL,
	"status" text DEFAULT 'upcoming' NOT NULL,
	"purpose" text,
	"available_minutes" integer DEFAULT 0 NOT NULL,
	"est_minutes" integer DEFAULT 0 NOT NULL,
	"actual_minutes" integer DEFAULT 0 NOT NULL,
	"is_day_off" boolean DEFAULT false NOT NULL,
	"is_catch_up_day" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "study_plans" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "study_plans_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"goal_id" bigint NOT NULL,
	"slug" text NOT NULL,
	"display_name" text NOT NULL,
	"role" text,
	"interview_target" text,
	"status" text DEFAULT 'active' NOT NULL,
	"health" text DEFAULT 'on_track' NOT NULL,
	"start_date" date NOT NULL,
	"target_completion_date" date,
	"initial_completion_date" date NOT NULL,
	"current_completion_date" date NOT NULL,
	"availability" jsonb NOT NULL,
	"total_est_minutes" integer DEFAULT 0 NOT NULL,
	"total_actual_minutes" integer DEFAULT 0 NOT NULL,
	"paused_at" timestamp with time zone,
	"paused_days" integer DEFAULT 0 NOT NULL,
	"completed_at" timestamp with time zone,
	"last_activity_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "study_sessions" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "study_sessions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"plan_id" bigint,
	"task_id" bigint,
	"subject_id" bigint,
	"timer_state" text DEFAULT 'idle' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"last_heartbeat_at" timestamp with time zone DEFAULT now() NOT NULL,
	"active_seconds" integer DEFAULT 0 NOT NULL,
	"last_sequence" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "study_tasks" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "study_tasks_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"plan_id" bigint NOT NULL,
	"sprint_id" bigint NOT NULL,
	"day_id" bigint NOT NULL,
	"user_id" uuid NOT NULL,
	"subject_id" bigint,
	"topic_id" bigint,
	"title" text NOT NULL,
	"description" text,
	"task_type" text DEFAULT 'practice' NOT NULL,
	"difficulty" text DEFAULT 'medium' NOT NULL,
	"status" text DEFAULT 'not_started' NOT NULL,
	"priority" text DEFAULT 'medium' NOT NULL,
	"est_minutes" integer DEFAULT 30 NOT NULL,
	"actual_minutes" integer DEFAULT 0 NOT NULL,
	"rank" integer DEFAULT 0 NOT NULL,
	"notes" text,
	"skip_reason" text,
	"is_carried_forward" boolean DEFAULT false NOT NULL,
	"is_backlog" boolean DEFAULT false NOT NULL,
	"is_revision" boolean DEFAULT false NOT NULL,
	"completed_at" timestamp with time zone,
	"last_session_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subjects" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "subjects_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"default_importance" text DEFAULT 'essential' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"is_core" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "syllabus_versions" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "syllabus_versions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"goal_id" bigint NOT NULL,
	"user_id" uuid NOT NULL,
	"version_no" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"change_summary" text DEFAULT 'Initial roadmap' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_history" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "task_history_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"plan_id" bigint NOT NULL,
	"task_id" bigint NOT NULL,
	"action" text NOT NULL,
	"from_status" text,
	"to_status" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "topics" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "topics_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"subject_id" bigint NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"category_name" text NOT NULL,
	"subcategory_name" text,
	"task_type" text DEFAULT 'practice' NOT NULL,
	"difficulty" text DEFAULT 'medium' NOT NULL,
	"base_est_minutes" integer DEFAULT 45 NOT NULL,
	"priority_rank" integer DEFAULT 100 NOT NULL,
	"prerequisite_topic_id" bigint,
	"objectives" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"practice_problems_count" integer DEFAULT 2 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_preferences" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "user_preferences_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"user_id" uuid NOT NULL,
	"daily_reminder_enabled" boolean DEFAULT true NOT NULL,
	"missed_day_alert_enabled" boolean DEFAULT true NOT NULL,
	"sprint_wrap_up_alert_enabled" boolean DEFAULT true NOT NULL,
	"reminder_time" text DEFAULT '09:00' NOT NULL,
	"inactivity_pause_enabled" boolean DEFAULT true NOT NULL,
	"inactivity_pause_minutes" integer DEFAULT 10 NOT NULL,
	"streak_target_minutes" integer DEFAULT 30 NOT NULL,
	"default_study_time" text DEFAULT 'evening' NOT NULL,
	"default_availability" jsonb DEFAULT '{"mon":120,"tue":120,"wed":120,"thu":120,"fri":120,"sat":180,"sun":0}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_subjects" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "user_subjects_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"goal_id" bigint NOT NULL,
	"user_id" uuid NOT NULL,
	"subject_id" bigint NOT NULL,
	"selected" boolean DEFAULT true NOT NULL,
	"knowledge_level" text,
	"priority_weight" integer DEFAULT 50 NOT NULL,
	"focus_preset" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_topics" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "user_topics_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"goal_id" bigint NOT NULL,
	"user_id" uuid NOT NULL,
	"topic_id" bigint NOT NULL,
	"included" boolean DEFAULT true NOT NULL,
	"custom_est_minutes" integer,
	"order_index" integer DEFAULT 0 NOT NULL,
	"existing_mastery" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "weekly_sprints" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "weekly_sprints_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"plan_id" bigint NOT NULL,
	"user_id" uuid NOT NULL,
	"sprint_no" integer NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'upcoming' NOT NULL,
	"objectives" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"focus_subjects" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"planned_start_date" date NOT NULL,
	"planned_end_date" date NOT NULL,
	"actual_start_date" date,
	"actual_end_date" date,
	"initial_days_assigned" integer DEFAULT 7 NOT NULL,
	"actual_days_taken" integer DEFAULT 0 NOT NULL,
	"total_est_minutes" integer DEFAULT 0 NOT NULL,
	"total_actual_minutes" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_plan_id_study_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."study_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_sprint_id_weekly_sprints_id_fk" FOREIGN KEY ("sprint_id") REFERENCES "public"."weekly_sprints"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_records" ADD CONSTRAINT "practice_records_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_records" ADD CONSTRAINT "practice_records_plan_id_study_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."study_plans"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_records" ADD CONSTRAINT "practice_records_task_id_study_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."study_tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_records" ADD CONSTRAINT "practice_records_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "practice_records" ADD CONSTRAINT "practice_records_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preparation_goals" ADD CONSTRAINT "preparation_goals_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_notes" ADD CONSTRAINT "sprint_notes_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_notes" ADD CONSTRAINT "sprint_notes_plan_id_study_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."study_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_notes" ADD CONSTRAINT "sprint_notes_sprint_id_weekly_sprints_id_fk" FOREIGN KEY ("sprint_id") REFERENCES "public"."weekly_sprints"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sprint_notes" ADD CONSTRAINT "sprint_notes_task_id_study_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."study_tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_days" ADD CONSTRAINT "study_days_plan_id_study_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."study_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_days" ADD CONSTRAINT "study_days_sprint_id_weekly_sprints_id_fk" FOREIGN KEY ("sprint_id") REFERENCES "public"."weekly_sprints"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_days" ADD CONSTRAINT "study_days_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_plans" ADD CONSTRAINT "study_plans_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_plans" ADD CONSTRAINT "study_plans_goal_id_preparation_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."preparation_goals"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_plan_id_study_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."study_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_task_id_study_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."study_tasks"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_sessions" ADD CONSTRAINT "study_sessions_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_tasks" ADD CONSTRAINT "study_tasks_plan_id_study_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."study_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_tasks" ADD CONSTRAINT "study_tasks_sprint_id_weekly_sprints_id_fk" FOREIGN KEY ("sprint_id") REFERENCES "public"."weekly_sprints"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_tasks" ADD CONSTRAINT "study_tasks_day_id_study_days_id_fk" FOREIGN KEY ("day_id") REFERENCES "public"."study_days"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_tasks" ADD CONSTRAINT "study_tasks_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_tasks" ADD CONSTRAINT "study_tasks_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_tasks" ADD CONSTRAINT "study_tasks_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "syllabus_versions" ADD CONSTRAINT "syllabus_versions_goal_id_preparation_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."preparation_goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "syllabus_versions" ADD CONSTRAINT "syllabus_versions_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_history" ADD CONSTRAINT "task_history_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_history" ADD CONSTRAINT "task_history_plan_id_study_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."study_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_history" ADD CONSTRAINT "task_history_task_id_study_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."study_tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "topics" ADD CONSTRAINT "topics_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_preferences" ADD CONSTRAINT "user_preferences_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_subjects" ADD CONSTRAINT "user_subjects_goal_id_preparation_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."preparation_goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_subjects" ADD CONSTRAINT "user_subjects_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_subjects" ADD CONSTRAINT "user_subjects_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_topics" ADD CONSTRAINT "user_topics_goal_id_preparation_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."preparation_goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_topics" ADD CONSTRAINT "user_topics_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_topics" ADD CONSTRAINT "user_topics_topic_id_topics_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_sprints" ADD CONSTRAINT "weekly_sprints_plan_id_study_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."study_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weekly_sprints" ADD CONSTRAINT "weekly_sprints_user_id_profiles_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "milestones_user_id_idx" ON "milestones" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "milestones_plan_id_idx" ON "milestones" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "milestones_sprint_id_idx" ON "milestones" USING btree ("sprint_id");--> statement-breakpoint
CREATE INDEX "notifications_user_created_idx" ON "notifications" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "practice_records_user_solved_idx" ON "practice_records" USING btree ("user_id","solved_at");--> statement-breakpoint
CREATE INDEX "practice_records_plan_id_idx" ON "practice_records" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "practice_records_task_id_idx" ON "practice_records" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "practice_records_subject_id_idx" ON "practice_records" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "practice_records_topic_id_idx" ON "practice_records" USING btree ("topic_id");--> statement-breakpoint
CREATE INDEX "preparation_goals_user_id_idx" ON "preparation_goals" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "preparation_goals_user_status_idx" ON "preparation_goals" USING btree ("user_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "profiles_email_uidx" ON "profiles" USING btree ("email");--> statement-breakpoint
CREATE INDEX "sprint_notes_user_id_idx" ON "sprint_notes" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sprint_notes_plan_id_idx" ON "sprint_notes" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "sprint_notes_sprint_id_idx" ON "sprint_notes" USING btree ("sprint_id");--> statement-breakpoint
CREATE INDEX "sprint_notes_task_id_idx" ON "sprint_notes" USING btree ("task_id");--> statement-breakpoint
CREATE UNIQUE INDEX "study_days_plan_day_no_uidx" ON "study_days" USING btree ("plan_id","plan_day_no");--> statement-breakpoint
CREATE INDEX "study_days_plan_id_idx" ON "study_days" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "study_days_sprint_id_idx" ON "study_days" USING btree ("sprint_id");--> statement-breakpoint
CREATE INDEX "study_days_user_id_idx" ON "study_days" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "study_days_user_date_idx" ON "study_days" USING btree ("user_id","calendar_date");--> statement-breakpoint
CREATE UNIQUE INDEX "study_plans_user_slug_uidx" ON "study_plans" USING btree ("user_id","slug");--> statement-breakpoint
CREATE INDEX "study_plans_user_id_idx" ON "study_plans" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "study_plans_user_status_idx" ON "study_plans" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "study_plans_goal_id_idx" ON "study_plans" USING btree ("goal_id");--> statement-breakpoint
CREATE INDEX "study_sessions_user_id_idx" ON "study_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "study_sessions_plan_id_idx" ON "study_sessions" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "study_sessions_task_id_idx" ON "study_sessions" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "study_sessions_subject_id_idx" ON "study_sessions" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "study_sessions_user_started_idx" ON "study_sessions" USING btree ("user_id","started_at");--> statement-breakpoint
CREATE INDEX "study_tasks_plan_id_idx" ON "study_tasks" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "study_tasks_sprint_id_idx" ON "study_tasks" USING btree ("sprint_id");--> statement-breakpoint
CREATE INDEX "study_tasks_day_rank_idx" ON "study_tasks" USING btree ("day_id","rank");--> statement-breakpoint
CREATE INDEX "study_tasks_user_status_idx" ON "study_tasks" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "study_tasks_subject_id_idx" ON "study_tasks" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "study_tasks_topic_id_idx" ON "study_tasks" USING btree ("topic_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_slug_uidx" ON "subjects" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "syllabus_versions_goal_ver_uidx" ON "syllabus_versions" USING btree ("goal_id","version_no");--> statement-breakpoint
CREATE INDEX "syllabus_versions_goal_id_idx" ON "syllabus_versions" USING btree ("goal_id");--> statement-breakpoint
CREATE INDEX "syllabus_versions_user_id_idx" ON "syllabus_versions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "task_history_user_id_idx" ON "task_history" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "task_history_plan_id_idx" ON "task_history" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "task_history_task_id_idx" ON "task_history" USING btree ("task_id");--> statement-breakpoint
CREATE UNIQUE INDEX "topics_subject_slug_uidx" ON "topics" USING btree ("subject_id","slug");--> statement-breakpoint
CREATE INDEX "topics_subject_id_idx" ON "topics" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "topics_prerequisite_idx" ON "topics" USING btree ("prerequisite_topic_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_preferences_user_id_uidx" ON "user_preferences" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_subjects_goal_subject_uidx" ON "user_subjects" USING btree ("goal_id","subject_id");--> statement-breakpoint
CREATE INDEX "user_subjects_goal_id_idx" ON "user_subjects" USING btree ("goal_id");--> statement-breakpoint
CREATE INDEX "user_subjects_user_id_idx" ON "user_subjects" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_subjects_subject_id_idx" ON "user_subjects" USING btree ("subject_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_topics_goal_topic_uidx" ON "user_topics" USING btree ("goal_id","topic_id");--> statement-breakpoint
CREATE INDEX "user_topics_goal_id_idx" ON "user_topics" USING btree ("goal_id");--> statement-breakpoint
CREATE INDEX "user_topics_user_id_idx" ON "user_topics" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_topics_topic_id_idx" ON "user_topics" USING btree ("topic_id");--> statement-breakpoint
CREATE UNIQUE INDEX "weekly_sprints_plan_no_uidx" ON "weekly_sprints" USING btree ("plan_id","sprint_no");--> statement-breakpoint
CREATE INDEX "weekly_sprints_plan_id_idx" ON "weekly_sprints" USING btree ("plan_id");--> statement-breakpoint
CREATE INDEX "weekly_sprints_user_id_idx" ON "weekly_sprints" USING btree ("user_id");