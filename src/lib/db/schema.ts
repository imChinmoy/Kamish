import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type {
  CodingLanguageOption,
  CompanyRegionOption,
  DayStatus,
  DifficultyLevel,
  ExperienceOption,
  InterviewTargetOption,
  KnowledgeLevel,
  PlanHealth,
  PlanStatus,
  RoleOption,
  SprintStatus,
  StudyTimeOfDay,
  SyllabusSnapshot,
  TaskPriority,
  TaskStatus,
  TaskType,
  TimerState,
  WeeklyAvailability,
  WizardStepKey,
} from "@/types/planly";
import type {
  FontScale,
  MotionIntensity,
  PalettePresetId,
  RadiusStyle,
  ThemeMode,
  UiDensity,
} from "@/types/kamish";

export const profiles = pgTable(
  "profiles",
  {
    id: uuid("id").primaryKey(),
    email: text("email").notNull(),
    fullName: text("full_name").notNull().default(""),
    avatarUrl: text("avatar_url"),
    bannerUrl: text("banner_url"),
    timezone: text("timezone").notNull().default("UTC"),
    preferredLanguage: text("preferred_language").$type<CodingLanguageOption>().notNull().default("cpp"),
    themePreference: text("theme_preference").$type<"light" | "dark" | "system">().notNull().default("system"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("profiles_email_uidx").on(table.email)]
);

export const userPreferences = pgTable(
  "user_preferences",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    dailyReminderEnabled: boolean("daily_reminder_enabled").notNull().default(true),
    missedDayAlertEnabled: boolean("missed_day_alert_enabled").notNull().default(true),
    sprintWrapUpAlertEnabled: boolean("sprint_wrap_up_alert_enabled").notNull().default(true),
    reminderTime: text("reminder_time").notNull().default("09:00"),
    inactivityPauseEnabled: boolean("inactivity_pause_enabled").notNull().default(true),
    inactivityPauseMinutes: integer("inactivity_pause_minutes").notNull().default(10),
    streakTargetMinutes: integer("streak_target_minutes").notNull().default(30),
    defaultStudyTime: text("default_study_time").$type<StudyTimeOfDay>().notNull().default("evening"),
    defaultAvailability: jsonb("default_availability")
      .$type<WeeklyAvailability>()
      .notNull()
      .default({ mon: 120, tue: 120, wed: 120, thu: 120, fri: 120, sat: 180, sun: 0 }),
    careerStage: text("career_stage").notNull().default("student"),
    targetRole: text("target_role").notNull().default("Software Engineer"),
    currentSkills: jsonb("current_skills").$type<string[]>().notNull().default([]),
    preferredTechnologies: jsonb("preferred_technologies").$type<string[]>().notNull().default([]),
    learningStyle: text("learning_style").notNull().default("balanced"),
    themeMode: text("theme_mode").$type<ThemeMode>().notNull().default("dark"),
    palettePreset: text("palette_preset").$type<PalettePresetId>().notNull().default("midnight-indigo"),
    uiDensity: text("ui_density").$type<UiDensity>().notNull().default("comfortable"),
    fontScale: text("font_scale").$type<FontScale>().notNull().default("default"),
    radiusStyle: text("radius_style").$type<RadiusStyle>().notNull().default("rounded"),
    motionIntensity: text("motion_intensity").$type<MotionIntensity>().notNull().default("full"),
    sidebarCollapsed: boolean("sidebar_collapsed").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("user_preferences_user_id_uidx").on(table.userId)]
);

export const subjects = pgTable(
  "subjects",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    defaultImportance: text("default_importance").notNull().default("essential"),
    displayOrder: integer("display_order").notNull().default(0),
    isCore: boolean("is_core").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("subjects_slug_uidx").on(table.slug)]
);

export const topics = pgTable(
  "topics",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    subjectId: bigint("subject_id", { mode: "number" })
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    categoryName: text("category_name").notNull(),
    subcategoryName: text("subcategory_name"),
    taskType: text("task_type").$type<TaskType>().notNull().default("practice"),
    difficulty: text("difficulty").$type<DifficultyLevel>().notNull().default("medium"),
    baseEstMinutes: integer("base_est_minutes").notNull().default(45),
    priorityRank: integer("priority_rank").notNull().default(100),
    prerequisiteTopicId: bigint("prerequisite_topic_id", { mode: "number" }),
    objectives: jsonb("objectives").$type<string[]>().notNull().default([]),
    practiceProblemsCount: integer("practice_problems_count").notNull().default(2),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("topics_subject_slug_uidx").on(table.subjectId, table.slug),
    index("topics_subject_id_idx").on(table.subjectId),
    index("topics_prerequisite_idx").on(table.prerequisiteTopicId),
  ]
);

export const preparationGoals = pgTable(
  "preparation_goals",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    status: text("status").$type<"draft" | "generated" | "discarded">().notNull().default("draft"),
    wizardStep: text("wizard_step").$type<WizardStepKey>().notNull().default("draft_started"),
    planName: text("plan_name"),
    role: text("role").$type<RoleOption>(),
    experience: text("experience").$type<ExperienceOption>(),
    interviewTarget: text("interview_target").$type<InterviewTargetOption>(),
    companyRegion: text("company_region").$type<CompanyRegionOption>(),
    preferredLanguage: text("preferred_language").$type<CodingLanguageOption>().notNull().default("cpp"),
    preferredStudyTime: text("preferred_study_time").$type<StudyTimeOfDay>().notNull().default("evening"),
    targetCompletionDate: date("target_completion_date"),
    startDate: date("start_date"),
    availability: jsonb("availability")
      .$type<WeeklyAvailability>()
      .notNull()
      .default({ mon: 120, tue: 120, wed: 120, thu: 120, fri: 120, sat: 180, sun: 0 }),
    timezone: text("timezone").notNull().default("UTC"),
    activeSnapshotId: bigint("active_snapshot_id", { mode: "number" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("preparation_goals_user_id_idx").on(table.userId),
    index("preparation_goals_user_status_idx").on(table.userId, table.status),
    index("preparation_goals_user_status_updated_idx").on(table.userId, table.status, table.updatedAt),
  ]
);

export const userSubjects = pgTable(
  "user_subjects",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    goalId: bigint("goal_id", { mode: "number" })
      .notNull()
      .references(() => preparationGoals.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    subjectId: bigint("subject_id", { mode: "number" })
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    selected: boolean("selected").notNull().default(true),
    knowledgeLevel: text("knowledge_level").$type<KnowledgeLevel>(),
    priorityWeight: integer("priority_weight").notNull().default(50),
    focusPreset: text("focus_preset"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("user_subjects_goal_subject_uidx").on(table.goalId, table.subjectId),
    index("user_subjects_goal_id_idx").on(table.goalId),
    index("user_subjects_user_id_idx").on(table.userId),
    index("user_subjects_subject_id_idx").on(table.subjectId),
  ]
);

export const userTopics = pgTable(
  "user_topics",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    goalId: bigint("goal_id", { mode: "number" })
      .notNull()
      .references(() => preparationGoals.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    topicId: bigint("topic_id", { mode: "number" })
      .notNull()
      .references(() => topics.id, { onDelete: "cascade" }),
    included: boolean("included").notNull().default(true),
    customEstMinutes: integer("custom_est_minutes"),
    orderIndex: integer("order_index").notNull().default(0),
    existingMastery: boolean("existing_mastery").notNull().default(false),
  },
  (table) => [
    uniqueIndex("user_topics_goal_topic_uidx").on(table.goalId, table.topicId),
    index("user_topics_goal_id_idx").on(table.goalId),
    index("user_topics_user_id_idx").on(table.userId),
    index("user_topics_topic_id_idx").on(table.topicId),
  ]
);

export const syllabusVersions = pgTable(
  "syllabus_versions",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    goalId: bigint("goal_id", { mode: "number" })
      .notNull()
      .references(() => preparationGoals.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    versionNo: integer("version_no").notNull(),
    snapshot: jsonb("snapshot").$type<SyllabusSnapshot>().notNull(),
    changeSummary: text("change_summary").notNull().default("Initial roadmap"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("syllabus_versions_goal_ver_uidx").on(table.goalId, table.versionNo),
    index("syllabus_versions_goal_id_idx").on(table.goalId),
    index("syllabus_versions_user_id_idx").on(table.userId),
  ]
);

export const studyPlans = pgTable(
  "study_plans",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    goalId: bigint("goal_id", { mode: "number" })
      .notNull()
      .references(() => preparationGoals.id, { onDelete: "restrict" }),
    slug: text("slug").notNull(),
    displayName: text("display_name").notNull(),
    role: text("role").$type<RoleOption>(),
    interviewTarget: text("interview_target").$type<InterviewTargetOption>(),
    status: text("status").$type<PlanStatus>().notNull().default("active"),
    health: text("health").$type<PlanHealth>().notNull().default("on_track"),
    startDate: date("start_date").notNull(),
    targetCompletionDate: date("target_completion_date"),
    initialCompletionDate: date("initial_completion_date").notNull(),
    currentCompletionDate: date("current_completion_date").notNull(),
    availability: jsonb("availability").$type<WeeklyAvailability>().notNull(),
    totalEstMinutes: integer("total_est_minutes").notNull().default(0),
    totalActualMinutes: integer("total_actual_minutes").notNull().default(0),
    pausedAt: timestamp("paused_at", { withTimezone: true }),
    pausedDays: integer("paused_days").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    lastActivityAt: timestamp("last_activity_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("study_plans_user_slug_uidx").on(table.userId, table.slug),
    index("study_plans_user_id_idx").on(table.userId),
    index("study_plans_user_status_idx").on(table.userId, table.status),
    index("study_plans_user_status_activity_idx").on(table.userId, table.status, table.lastActivityAt),
    index("study_plans_user_updated_idx").on(table.userId, table.updatedAt),
    index("study_plans_goal_id_idx").on(table.goalId),
  ]
);

export const weeklySprints = pgTable(
  "weekly_sprints",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    planId: bigint("plan_id", { mode: "number" })
      .notNull()
      .references(() => studyPlans.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    sprintNo: integer("sprint_no").notNull(),
    title: text("title").notNull(),
    status: text("status").$type<SprintStatus>().notNull().default("upcoming"),
    objectives: jsonb("objectives").$type<string[]>().notNull().default([]),
    focusSubjects: jsonb("focus_subjects").$type<string[]>().notNull().default([]),
    plannedStartDate: date("planned_start_date").notNull(),
    plannedEndDate: date("planned_end_date").notNull(),
    actualStartDate: date("actual_start_date"),
    actualEndDate: date("actual_end_date"),
    initialDaysAssigned: integer("initial_days_assigned").notNull().default(7),
    actualDaysTaken: integer("actual_days_taken").notNull().default(0),
    totalEstMinutes: integer("total_est_minutes").notNull().default(0),
    totalActualMinutes: integer("total_actual_minutes").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("weekly_sprints_plan_no_uidx").on(table.planId, table.sprintNo),
    index("weekly_sprints_plan_id_idx").on(table.planId),
    index("weekly_sprints_user_id_idx").on(table.userId),
  ]
);

export const studyDays = pgTable(
  "study_days",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    planId: bigint("plan_id", { mode: "number" })
      .notNull()
      .references(() => studyPlans.id, { onDelete: "cascade" }),
    sprintId: bigint("sprint_id", { mode: "number" })
      .notNull()
      .references(() => weeklySprints.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    planDayNo: integer("plan_day_no").notNull(),
    sprintDayNo: integer("sprint_day_no").notNull(),
    calendarDate: date("calendar_date").notNull(),
    status: text("status").$type<DayStatus>().notNull().default("upcoming"),
    purpose: text("purpose"),
    availableMinutes: integer("available_minutes").notNull().default(0),
    estMinutes: integer("est_minutes").notNull().default(0),
    actualMinutes: integer("actual_minutes").notNull().default(0),
    isDayOff: boolean("is_day_off").notNull().default(false),
    isCatchUpDay: boolean("is_catch_up_day").notNull().default(false),
  },
  (table) => [
    uniqueIndex("study_days_plan_day_no_uidx").on(table.planId, table.planDayNo),
    index("study_days_plan_id_idx").on(table.planId),
    index("study_days_plan_date_idx").on(table.planId, table.calendarDate),
    index("study_days_plan_user_day_idx").on(table.planId, table.userId, table.planDayNo),
    index("study_days_sprint_id_idx").on(table.sprintId),
    index("study_days_user_id_idx").on(table.userId),
    index("study_days_user_date_idx").on(table.userId, table.calendarDate),
  ]
);

export const studyTasks = pgTable(
  "study_tasks",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    planId: bigint("plan_id", { mode: "number" })
      .notNull()
      .references(() => studyPlans.id, { onDelete: "cascade" }),
    sprintId: bigint("sprint_id", { mode: "number" })
      .notNull()
      .references(() => weeklySprints.id, { onDelete: "cascade" }),
    dayId: bigint("day_id", { mode: "number" })
      .notNull()
      .references(() => studyDays.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    subjectId: bigint("subject_id", { mode: "number" }).references(() => subjects.id, {
      onDelete: "set null",
    }),
    topicId: bigint("topic_id", { mode: "number" }).references(() => topics.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    description: text("description"),
    taskType: text("task_type").$type<TaskType>().notNull().default("practice"),
    difficulty: text("difficulty").$type<DifficultyLevel>().notNull().default("medium"),
    status: text("status").$type<TaskStatus>().notNull().default("not_started"),
    priority: text("priority").$type<TaskPriority>().notNull().default("medium"),
    estMinutes: integer("est_minutes").notNull().default(30),
    actualMinutes: integer("actual_minutes").notNull().default(0),
    rank: integer("rank").notNull().default(0),
    notes: text("notes"),
    skipReason: text("skip_reason"),
    isCarriedForward: boolean("is_carried_forward").notNull().default(false),
    isBacklog: boolean("is_backlog").notNull().default(false),
    isRevision: boolean("is_revision").notNull().default(false),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    lastSessionAt: timestamp("last_session_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("study_tasks_plan_id_idx").on(table.planId),
    index("study_tasks_plan_user_rank_idx").on(table.planId, table.userId, table.rank, table.id),
    index("study_tasks_sprint_id_idx").on(table.sprintId),
    index("study_tasks_user_sprint_status_idx").on(table.userId, table.sprintId, table.status),
    index("study_tasks_day_rank_idx").on(table.dayId, table.rank),
    index("study_tasks_user_status_idx").on(table.userId, table.status),
    index("study_tasks_subject_id_idx").on(table.subjectId),
    index("study_tasks_topic_id_idx").on(table.topicId),
  ]
);

export const studySessions = pgTable(
  "study_sessions",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    planId: bigint("plan_id", { mode: "number" }).references(() => studyPlans.id, {
      onDelete: "cascade",
    }),
    taskId: bigint("task_id", { mode: "number" }).references(() => studyTasks.id, {
      onDelete: "set null",
    }),
    subjectId: bigint("subject_id", { mode: "number" }).references(() => subjects.id, {
      onDelete: "set null",
    }),
    timerState: text("timer_state").$type<TimerState>().notNull().default("idle"),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    lastHeartbeatAt: timestamp("last_heartbeat_at", { withTimezone: true }).defaultNow().notNull(),
    activeSeconds: integer("active_seconds").notNull().default(0),
    lastSequence: integer("last_sequence").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("study_sessions_user_id_idx").on(table.userId),
    index("study_sessions_user_state_idx").on(table.userId, table.timerState),
    index("study_sessions_plan_id_idx").on(table.planId),
    index("study_sessions_task_id_idx").on(table.taskId),
    index("study_sessions_subject_id_idx").on(table.subjectId),
    index("study_sessions_user_started_idx").on(table.userId, table.startedAt),
  ]
);

export const practiceRecords = pgTable(
  "practice_records",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    planId: bigint("plan_id", { mode: "number" }).references(() => studyPlans.id, {
      onDelete: "set null",
    }),
    taskId: bigint("task_id", { mode: "number" }).references(() => studyTasks.id, {
      onDelete: "set null",
    }),
    subjectId: bigint("subject_id", { mode: "number" })
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    topicId: bigint("topic_id", { mode: "number" }).references(() => topics.id, {
      onDelete: "set null",
    }),
    problemTitle: text("problem_title").notNull(),
    problemSlug: text("problem_slug"),
    difficulty: text("difficulty").$type<DifficultyLevel>().notNull().default("medium"),
    isCorrect: boolean("is_correct").notNull().default(true),
    attempts: integer("attempts").notNull().default(1),
    durationMinutes: integer("duration_minutes").notNull().default(20),
    notes: text("notes"),
    solvedAt: timestamp("solved_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("practice_records_user_solved_idx").on(table.userId, table.solvedAt),
    index("practice_records_plan_id_idx").on(table.planId),
    index("practice_records_task_id_idx").on(table.taskId),
    index("practice_records_subject_id_idx").on(table.subjectId),
    index("practice_records_topic_id_idx").on(table.topicId),
  ]
);

export const sprintNotes = pgTable(
  "sprint_notes",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    planId: bigint("plan_id", { mode: "number" })
      .notNull()
      .references(() => studyPlans.id, { onDelete: "cascade" }),
    sprintId: bigint("sprint_id", { mode: "number" })
      .notNull()
      .references(() => weeklySprints.id, { onDelete: "cascade" }),
    taskId: bigint("task_id", { mode: "number" }).references(() => studyTasks.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    keyIdeas: text("key_ideas").notNull().default(""),
    approach: text("approach").notNull().default(""),
    pseudocode: text("pseudocode").notNull().default(""),
    timeComplexity: text("time_complexity").notNull().default(""),
    spaceComplexity: text("space_complexity").notNull().default(""),
    commonPointers: jsonb("common_pointers").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("sprint_notes_user_id_idx").on(table.userId),
    index("sprint_notes_plan_id_idx").on(table.planId),
    index("sprint_notes_plan_user_updated_idx").on(table.planId, table.userId, table.updatedAt),
    index("sprint_notes_sprint_id_idx").on(table.sprintId),
    index("sprint_notes_task_id_idx").on(table.taskId),
  ]
);

export const milestones = pgTable(
  "milestones",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    planId: bigint("plan_id", { mode: "number" })
      .notNull()
      .references(() => studyPlans.id, { onDelete: "cascade" }),
    sprintId: bigint("sprint_id", { mode: "number" }).references(() => weeklySprints.id, {
      onDelete: "set null",
    }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    targetDate: date("target_date").notNull(),
    achievedAt: timestamp("achieved_at", { withTimezone: true }),
    status: text("status").$type<"upcoming" | "achieved" | "missed">().notNull().default("upcoming"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("milestones_user_id_idx").on(table.userId),
    index("milestones_user_target_idx").on(table.userId, table.targetDate),
    index("milestones_plan_id_idx").on(table.planId),
    index("milestones_plan_target_idx").on(table.planId, table.targetDate),
    index("milestones_sprint_id_idx").on(table.sprintId),
  ]
);

export const taskHistory = pgTable(
  "task_history",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    planId: bigint("plan_id", { mode: "number" })
      .notNull()
      .references(() => studyPlans.id, { onDelete: "cascade" }),
    taskId: bigint("task_id", { mode: "number" })
      .notNull()
      .references(() => studyTasks.id, { onDelete: "cascade" }),
    action: text("action")
      .$type<"created" | "started" | "completed" | "skipped" | "rescheduled" | "backlog" | "edited">()
      .notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("task_history_user_id_idx").on(table.userId),
    index("task_history_plan_id_idx").on(table.planId),
    index("task_history_task_id_idx").on(table.taskId),
  ]
);

export const notifications = pgTable(
  "notifications",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    actionHref: text("action_href"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("notifications_user_created_idx").on(table.userId, table.createdAt)]
);

export * from "./schema-kamish";
