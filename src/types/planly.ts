export type RoleOption =
  | "SDE Intern"
  | "Software Engineer"
  | "Backend Engineer"
  | "Frontend Engineer";

export type ExperienceOption = "fresher" | "0-2" | "2-5" | "5+";

export type InterviewTargetOption =
  | "Startups"
  | "FAANG"
  | "Product-based companies"
  | "Open to all";

export type CompanyRegionOption = "india" | "us_europe" | "others";

export type CodingLanguageOption = "cpp" | "java" | "python";

export type KnowledgeLevel = "new_to_this" | "basic" | "intermediate" | "strong";

export type StudyTimeOfDay = "morning" | "afternoon" | "evening" | "night" | "flexible";

export type WeekdayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export type WeeklyAvailability = Record<WeekdayKey, number>; // minutes per weekday

export type PlanStatus =
  | "scheduled"
  | "active"
  | "paused"
  | "completed"
  | "dropped";

export type PlanHealth =
  | "on_track"
  | "slightly_behind"
  | "needs_attention"
  | "overloaded";

export type SprintStatus =
  | "upcoming"
  | "active"
  | "catch_up"
  | "completed"
  | "completed_with_backlog";

export type DayStatus =
  | "upcoming"
  | "not_started"
  | "in_progress"
  | "completed"
  | "partially_completed"
  | "missed"
  | "vacation";

export type TaskStatus =
  | "not_started"
  | "in_progress"
  | "completed"
  | "skipped"
  | "moved_to_next_day"
  | "backlog";

export type TaskType = "theory" | "practice" | "revision" | "personal";

export type DifficultyLevel = "easy" | "medium" | "hard";

export type TaskPriority = "high" | "medium" | "low";

export type TimerState =
  | "idle"
  | "running"
  | "paused_manual"
  | "paused_inactivity"
  | "paused_tab_closed"
  | "stopped";

export type WizardStepKey =
  | "draft_started"
  | "draft_goal_added"
  | "draft_subjects_selected"
  | "draft_levels_confirmed"
  | "draft_syllabus_reviewed"
  | "draft_availability_selected"
  | "draft_preview_ready"
  | "plan_generated"
  | "draft_discarded";

export type CatchUpStrategy =
  | "add_catch_up_day"
  | "rebalance_remaining"
  | "move_to_backlog";

export interface SyllabusTopicSnapshot {
  topicId: number;
  topicSlug: string;
  title: string;
  categoryName: string;
  subcategoryName: string | null;
  taskType: TaskType;
  difficulty: DifficultyLevel;
  baseEstMinutes: number;
  adjustedEstMinutes: number;
  priorityRank: number;
  prerequisiteTopicId: number | null;
  included: boolean;
}

export interface SyllabusSubjectSnapshot {
  subjectId: number;
  subjectSlug: string;
  subjectName: string;
  knowledgeLevel: KnowledgeLevel;
  priorityWeight: number;
  estMinutes: number;
  topics: SyllabusTopicSnapshot[];
}

export interface SyllabusSnapshot {
  totalEstMinutes: number;
  subjects: SyllabusSubjectSnapshot[];
}
