import { z } from "zod";
import { isValidCalendarDateIso } from "@/lib/security";

export const CalendarDateIsoSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format.")
  .refine(isValidCalendarDateIso, "Enter a valid calendar date.");

export const RoleSchema = z.enum([
  "SDE Intern",
  "Software Engineer",
  "Backend Engineer",
  "Frontend Engineer",
]);

export const ExperienceSchema = z.enum(["fresher", "0-2", "2-5", "5+"]);

export const InterviewTargetSchema = z.enum([
  "Startups",
  "FAANG",
  "Product-based companies",
  "Open to all",
]);

export const CompanyRegionSchema = z.enum(["india", "us_europe", "others"]);

export const CodingLanguageSchema = z.enum(["cpp", "java", "python"]);

export const KnowledgeLevelSchema = z.enum([
  "new_to_this",
  "basic",
  "intermediate",
  "strong",
]);

export const StudyTimeSchema = z.enum([
  "morning",
  "afternoon",
  "evening",
  "night",
  "flexible",
]);

export const WeeklyAvailabilitySchema = z
  .object({
    mon: z.number().int().min(0).max(1440),
    tue: z.number().int().min(0).max(1440),
    wed: z.number().int().min(0).max(1440),
    thu: z.number().int().min(0).max(1440),
    fri: z.number().int().min(0).max(1440),
    sat: z.number().int().min(0).max(1440),
    sun: z.number().int().min(0).max(1440),
  })
  .refine(
    (v) => v.mon + v.tue + v.wed + v.thu + v.fri + v.sat + v.sun >= 60,
    { message: "Allocate at least 1 study hour per week." }
  );

export const AboutYouStepSchema = z.object({
  fullName: z.string().trim().min(1, "Enter your name to continue.").max(80).optional(),
  role: RoleSchema,
  experience: ExperienceSchema,
  interviewTarget: InterviewTargetSchema,
  companyRegion: CompanyRegionSchema,
  preferredLanguage: CodingLanguageSchema.default("cpp"),
  preferredStudyTime: StudyTimeSchema.default("evening"),
});

export const SubjectLevelSelectionSchema = z.object({
  subjectId: z.number().int().positive(),
  selected: z.boolean(),
  knowledgeLevel: KnowledgeLevelSchema.nullable(),
  priorityWeight: z.number().int().min(10).max(100).optional(),
});

export const SaveDraftSchema = z.object({
  wizardStep: z
    .enum([
      "draft_started",
      "draft_goal_added",
      "draft_subjects_selected",
      "draft_levels_confirmed",
      "draft_syllabus_reviewed",
      "draft_availability_selected",
      "draft_preview_ready",
    ])
    .optional(),
  fullName: z.string().trim().max(80).optional(),
  role: RoleSchema.optional(),
  experience: ExperienceSchema.optional(),
  interviewTarget: InterviewTargetSchema.optional(),
  companyRegion: CompanyRegionSchema.optional(),
  preferredLanguage: CodingLanguageSchema.optional(),
  preferredStudyTime: StudyTimeSchema.optional(),
  targetCompletionDate: CalendarDateIsoSchema.nullable().optional(),
  startDate: CalendarDateIsoSchema.nullable().optional(),
  planName: z.string().trim().min(1).max(60).optional(),
  timezone: z.string().min(1).max(64).optional(),
  availability: WeeklyAvailabilitySchema.optional(),
  subjects: z.array(SubjectLevelSelectionSchema).max(20).optional(),
  excludedTopicIds: z.array(z.number().int().positive()).max(300).optional(),
});

export const GeneratePlanSchema = z.object({
  goalId: z.number().int().positive(),
  planName: z.string().trim().min(1, "Enter a plan name (1–60 characters).").max(60),
  startDate: CalendarDateIsoSchema,
  targetCompletionDate: CalendarDateIsoSchema.nullable().optional(),
  availability: WeeklyAvailabilitySchema,
});

export const ReorderDayTasksSchema = z.object({
  orderedTaskIds: z.array(z.number().int().positive()).min(1).max(100),
});

export const TaskStatusUpdateSchema = z.object({
  status: z.enum([
    "not_started",
    "in_progress",
    "completed",
    "skipped",
    "moved_to_next_day",
    "backlog",
  ]),
  skipReason: z.string().trim().max(300).optional(),
  actualMinutes: z.number().int().min(0).max(1440).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export const CreatePersonalTaskSchema = z.object({
  planId: z.number().int().positive(),
  dayId: z.number().int().positive(),
  subjectId: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(2, "Task title is required.").max(120),
  description: z.string().trim().max(500).optional(),
  taskType: z.enum(["theory", "practice", "revision", "personal"]).default("personal"),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  priority: z.enum(["high", "medium", "low"]).default("medium"),
  estMinutes: z.number().int().min(5).max(360).default(30),
});

export const UpdateTaskDetailsSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  estMinutes: z.number().int().min(5).max(480).optional(),
  actualMinutes: z.number().int().min(0).max(1440).optional(),
  priority: z.enum(["high", "medium", "low"]).optional(),
  notes: z.string().trim().max(2000).optional(),
  targetDayId: z.number().int().positive().optional(),
  isRevision: z.boolean().optional(),
});

export const PracticeRecordCreateSchema = z.object({
  planId: z.number().int().positive().nullable().optional(),
  taskId: z.number().int().positive().nullable().optional(),
  subjectId: z.number().int().positive(),
  topicId: z.number().int().positive().nullable().optional(),
  problemTitle: z.string().trim().min(2, "Enter problem title.").max(140),
  difficulty: z.enum(["easy", "medium", "hard"]),
  isCorrect: z.boolean(),
  attempts: z.number().int().min(1).max(50).default(1),
  durationMinutes: z.number().int().min(1).max(600),
  notes: z.string().trim().max(2000).optional(),
});

export const TimerHeartbeatSchema = z.object({
  sessionId: z.number().int().positive(),
  activeSeconds: z.number().int().min(0).max(86400),
  sequence: z.number().int().min(0),
});

export const CatchUpApplySchema = z.object({
  strategy: z.enum(["add_catch_up_day", "rebalance_remaining", "move_to_backlog"]),
});

export const SprintNoteUpsertSchema = z.object({
  noteId: z.number().int().positive().optional(),
  taskId: z.number().int().positive().nullable().optional(),
  title: z.string().trim().min(2).max(140),
  keyIdeas: z.string().max(4000).default(""),
  approach: z.string().max(4000).default(""),
  pseudocode: z.string().max(4000).default(""),
  timeComplexity: z.string().max(64).default(""),
  spaceComplexity: z.string().max(64).default(""),
  commonPointers: z.array(z.string().trim().max(300)).max(20).default([]),
});

export const UserSettingsSchema = z.object({
  fullName: z.string().trim().min(1, "Name is required.").max(80),
  timezone: z.string().min(1).max(64),
  preferredLanguage: CodingLanguageSchema,
  themePreference: z.enum(["light", "dark", "system"]),
  dailyReminderEnabled: z.boolean(),
  missedDayAlertEnabled: z.boolean(),
  sprintWrapUpAlertEnabled: z.boolean(),
  reminderTime: z.string().regex(/^\d{2}:\d{2}$/),
  inactivityPauseEnabled: z.boolean(),
  inactivityPauseMinutes: z.number().int().min(1).max(60),
  streakTargetMinutes: z.number().int().min(5).max(300),
  defaultStudyTime: StudyTimeSchema,
  defaultAvailability: WeeklyAvailabilitySchema,
});
