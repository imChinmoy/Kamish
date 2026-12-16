CREATE INDEX "milestones_user_target_idx" ON "milestones" USING btree ("user_id","target_date");--> statement-breakpoint
CREATE INDEX "milestones_plan_target_idx" ON "milestones" USING btree ("plan_id","target_date");--> statement-breakpoint
CREATE INDEX "preparation_goals_user_status_updated_idx" ON "preparation_goals" USING btree ("user_id","status","updated_at");--> statement-breakpoint
CREATE INDEX "sprint_notes_plan_user_updated_idx" ON "sprint_notes" USING btree ("plan_id","user_id","updated_at");--> statement-breakpoint
CREATE INDEX "study_days_plan_date_idx" ON "study_days" USING btree ("plan_id","calendar_date");--> statement-breakpoint
CREATE INDEX "study_days_plan_user_day_idx" ON "study_days" USING btree ("plan_id","user_id","plan_day_no");--> statement-breakpoint
CREATE INDEX "study_plans_user_status_activity_idx" ON "study_plans" USING btree ("user_id","status","last_activity_at");--> statement-breakpoint
CREATE INDEX "study_plans_user_updated_idx" ON "study_plans" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "study_sessions_user_state_idx" ON "study_sessions" USING btree ("user_id","timer_state");--> statement-breakpoint
CREATE INDEX "study_tasks_plan_user_rank_idx" ON "study_tasks" USING btree ("plan_id","user_id","rank","id");--> statement-breakpoint
CREATE INDEX "study_tasks_user_sprint_status_idx" ON "study_tasks" USING btree ("user_id","sprint_id","status");--> statement-breakpoint
CREATE INDEX "ai_messages_user_role_created_idx" ON "ai_messages" USING btree ("user_id","role","created_at");--> statement-breakpoint
CREATE INDEX "mock_interviews_user_status_idx" ON "mock_interviews" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "roadmap_modules_roadmap_order_idx" ON "roadmap_modules" USING btree ("roadmap_id","module_order");--> statement-breakpoint
CREATE INDEX "roadmap_topics_roadmap_stage_id_idx" ON "roadmap_topics" USING btree ("roadmap_id","stage_id","id");--> statement-breakpoint
CREATE INDEX "user_roadmap_progress_user_status_rm_idx" ON "user_roadmap_progress" USING btree ("user_id","status","roadmap_id");