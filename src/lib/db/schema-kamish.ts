import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type {
  LevelTitle,
  RoadmapCategory,
  RoadmapNodeStatus,
  ThemeTokens,
} from "@/types/kamish";
import type { DifficultyLevel } from "@/types/planly";
import { profiles } from "./schema";

export const customThemes = pgTable(
  "custom_themes",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    isActive: boolean("is_active").notNull().default(false),
    lightTokens: jsonb("light_tokens").$type<Partial<ThemeTokens>>().notNull().default({}),
    darkTokens: jsonb("dark_tokens").$type<Partial<ThemeTokens>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("custom_themes_user_id_idx").on(table.userId),
    uniqueIndex("custom_themes_user_name_uidx").on(table.userId, table.name),
  ]
);

export const roadmaps = pgTable(
  "roadmaps",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    subtitle: text("subtitle").notNull(),
    category: text("category").$type<RoadmapCategory>().notNull(),
    difficulty: text("difficulty").$type<DifficultyLevel>().notNull().default("medium"),
    estHours: integer("est_hours").notNull().default(60),
    description: text("description").notNull(),
    objectives: jsonb("objectives").$type<string[]>().notNull().default([]),
    prerequisites: jsonb("prerequisites").$type<string[]>().notNull().default([]),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    isFeatured: boolean("is_featured").notNull().default(false),
    displayOrder: integer("display_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("roadmaps_slug_uidx").on(table.slug)]
);

export const roadmapStages = pgTable(
  "roadmap_stages",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    roadmapId: bigint("roadmap_id", { mode: "number" })
      .notNull()
      .references(() => roadmaps.id, { onDelete: "cascade" }),
    stageOrder: integer("stage_order").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    estHours: integer("est_hours").notNull().default(12),
    milestoneTitle: text("milestone_title").notNull(),
    xpReward: integer("xp_reward").notNull().default(120),
  },
  (table) => [
    uniqueIndex("roadmap_stages_roadmap_order_uidx").on(table.roadmapId, table.stageOrder),
    index("roadmap_stages_roadmap_id_idx").on(table.roadmapId),
  ]
);

export const roadmapModules = pgTable(
  "roadmap_modules",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    roadmapId: bigint("roadmap_id", { mode: "number" })
      .notNull()
      .references(() => roadmaps.id, { onDelete: "cascade" }),
    stageId: bigint("stage_id", { mode: "number" })
      .notNull()
      .references(() => roadmapStages.id, { onDelete: "cascade" }),
    moduleOrder: integer("module_order").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    estMinutes: integer("est_minutes").notNull().default(120),
    isOptional: boolean("is_optional").notNull().default(false),
  },
  (table) => [
    index("roadmap_modules_roadmap_id_idx").on(table.roadmapId),
    index("roadmap_modules_roadmap_order_idx").on(table.roadmapId, table.moduleOrder),
    index("roadmap_modules_stage_id_idx").on(table.stageId),
  ]
);

export const roadmapTopics = pgTable(
  "roadmap_topics",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    roadmapId: bigint("roadmap_id", { mode: "number" })
      .notNull()
      .references(() => roadmaps.id, { onDelete: "cascade" }),
    stageId: bigint("stage_id", { mode: "number" })
      .notNull()
      .references(() => roadmapStages.id, { onDelete: "cascade" }),
    moduleId: bigint("module_id", { mode: "number" })
      .notNull()
      .references(() => roadmapModules.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    whyItMatters: text("why_it_matters").notNull(),
    estMinutes: integer("est_minutes").notNull().default(45),
    difficulty: text("difficulty").$type<DifficultyLevel>().notNull().default("medium"),
    xpReward: integer("xp_reward").notNull().default(30),
    nodeKind: text("node_kind")
      .$type<"core" | "recommended" | "optional" | "milestone">()
      .notNull()
      .default("core"),
    posX: integer("pos_x").notNull().default(0),
    posY: integer("pos_y").notNull().default(0),
    resources: jsonb("resources")
      .$type<Array<{ title: string; kind: "docs" | "article" | "guide" | "practice"; summary: string }>>()
      .notNull()
      .default([]),
    practicePrompts: jsonb("practice_prompts").$type<string[]>().notNull().default([]),
    isOptional: boolean("is_optional").notNull().default(false),
  },
  (table) => [
    uniqueIndex("roadmap_topics_roadmap_slug_uidx").on(table.roadmapId, table.slug),
    index("roadmap_topics_roadmap_id_idx").on(table.roadmapId),
    index("roadmap_topics_roadmap_stage_id_idx").on(table.roadmapId, table.stageId, table.id),
    index("roadmap_topics_stage_id_idx").on(table.stageId),
    index("roadmap_topics_module_id_idx").on(table.moduleId),
  ]
);

export const roadmapDependencies = pgTable(
  "roadmap_dependencies",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    roadmapId: bigint("roadmap_id", { mode: "number" })
      .notNull()
      .references(() => roadmaps.id, { onDelete: "cascade" }),
    topicId: bigint("topic_id", { mode: "number" })
      .notNull()
      .references(() => roadmapTopics.id, { onDelete: "cascade" }),
    prerequisiteTopicId: bigint("prerequisite_topic_id", { mode: "number" })
      .notNull()
      .references(() => roadmapTopics.id, { onDelete: "cascade" }),
    relationType: text("relation_type")
      .$type<"required" | "recommended">()
      .notNull()
      .default("required"),
  },
  (table) => [
    uniqueIndex("roadmap_deps_pair_uidx").on(table.topicId, table.prerequisiteTopicId),
    index("roadmap_deps_roadmap_id_idx").on(table.roadmapId),
    index("roadmap_deps_topic_id_idx").on(table.topicId),
    index("roadmap_deps_prereq_id_idx").on(table.prerequisiteTopicId),
  ]
);

export const userRoadmapProgress = pgTable(
  "user_roadmap_progress",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    roadmapId: bigint("roadmap_id", { mode: "number" })
      .notNull()
      .references(() => roadmaps.id, { onDelete: "cascade" }),
    topicId: bigint("topic_id", { mode: "number" })
      .notNull()
      .references(() => roadmapTopics.id, { onDelete: "cascade" }),
    status: text("status").$type<RoadmapNodeStatus>().notNull().default("not_started"),
    notes: text("notes").notNull().default(""),
    startedAt: timestamp("started_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("user_roadmap_progress_user_topic_uidx").on(table.userId, table.topicId),
    index("user_roadmap_progress_user_roadmap_idx").on(table.userId, table.roadmapId),
    index("user_roadmap_progress_user_status_rm_idx").on(table.userId, table.status, table.roadmapId),
  ]
);

export const userLevels = pgTable("user_levels", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => profiles.id, { onDelete: "cascade" }),
  totalXp: integer("total_xp").notNull().default(0),
  levelNumber: integer("level_number").notNull().default(1),
  levelTitle: text("level_title").$type<LevelTitle>().notNull().default("Beginner"),
  currentStreak: integer("current_streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  lastActiveDate: date("last_active_date"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const xpTransactions = pgTable(
  "xp_transactions",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    eventKey: text("event_key").notNull(),
    sourceType: text("source_type")
      .$type<
        | "roadmap_topic"
        | "practice_problem"
        | "study_session"
        | "revision_review"
        | "project_milestone"
        | "mock_interview"
        | "daily_challenge"
        | "achievement"
      >()
      .notNull(),
    sourceId: text("source_id").notNull(),
    xpAmount: integer("xp_amount").notNull(),
    description: text("description").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("xp_transactions_user_event_uidx").on(table.userId, table.eventKey),
    index("xp_transactions_user_created_idx").on(table.userId, table.createdAt),
  ]
);

export const achievements = pgTable(
  "achievements",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    category: text("category")
      .$type<"roadmap" | "dsa" | "streak" | "system_design" | "projects" | "revision" | "interview">()
      .notNull(),
    tier: text("tier").$type<"standard" | "rare" | "epic">().notNull().default("standard"),
    xpReward: integer("xp_reward").notNull().default(75),
    ruleType: text("rule_type").notNull(),
    ruleTarget: integer("rule_target").notNull().default(1),
    iconName: text("icon_name").notNull().default("Award"),
  },
  (table) => [uniqueIndex("achievements_slug_uidx").on(table.slug)]
);

export const userAchievements = pgTable(
  "user_achievements",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    achievementId: bigint("achievement_id", { mode: "number" })
      .notNull()
      .references(() => achievements.id, { onDelete: "cascade" }),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("user_achievements_user_ach_uidx").on(table.userId, table.achievementId),
    index("user_achievements_user_id_idx").on(table.userId),
  ]
);

export const dailyChallenges = pgTable(
  "daily_challenges",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    challengeDate: date("challenge_date").notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    challengeType: text("challenge_type")
      .$type<"roadmap_topic" | "practice_problem" | "revision_review" | "study_minutes">()
      .notNull(),
    targetCount: integer("target_count").notNull().default(1),
    xpReward: integer("xp_reward").notNull().default(50),
  },
  (table) => [uniqueIndex("daily_challenges_date_slug_uidx").on(table.challengeDate, table.slug)]
);

export const userDailyChallenges = pgTable(
  "user_daily_challenges",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    challengeId: bigint("challenge_id", { mode: "number" })
      .notNull()
      .references(() => dailyChallenges.id, { onDelete: "cascade" }),
    progressCount: integer("progress_count").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("user_daily_challenges_user_ch_uidx").on(table.userId, table.challengeId),
    index("user_daily_challenges_user_id_idx").on(table.userId),
  ]
);

export const aiConversations = pgTable(
  "ai_conversations",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    contextType: text("context_type")
      .$type<"general" | "roadmap" | "dsa" | "system_design" | "project" | "placement" | "resume">()
      .notNull()
      .default("general"),
    contextSlug: text("context_slug"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("ai_conversations_user_updated_idx").on(table.userId, table.updatedAt)]
);

export const aiMessages = pgTable(
  "ai_messages",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    conversationId: bigint("conversation_id", { mode: "number" })
      .notNull()
      .references(() => aiConversations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    role: text("role").$type<"user" | "assistant">().notNull(),
    content: text("content").notNull(),
    structuredPayload: jsonb("structured_payload").$type<Record<string, unknown> | null>(),
    model: text("model"),
    tokensUsed: integer("tokens_used").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("ai_messages_conv_created_idx").on(table.conversationId, table.createdAt),
    index("ai_messages_user_created_idx").on(table.userId, table.createdAt),
    index("ai_messages_user_role_created_idx").on(table.userId, table.role, table.createdAt),
  ]
);

export const generatedQuestions = pgTable(
  "generated_questions",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    questionType: text("question_type").$type<"mcq" | "dsa" | "coding" | "system_design">().notNull(),
    topicSlug: text("topic_slug").notNull(),
    title: text("title").notNull(),
    difficulty: text("difficulty").$type<DifficultyLevel>().notNull().default("medium"),
    promptMarkdown: text("prompt_markdown").notNull(),
    options: jsonb("options").$type<string[]>().notNull().default([]),
    correctAnswer: text("correct_answer").notNull().default(""),
    starterCode: text("starter_code").notNull().default(""),
    explanation: text("explanation").notNull(),
    hints: jsonb("hints").$type<string[]>().notNull().default([]),
    source: text("source").$type<"groq" | "curated">().notNull().default("groq"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("generated_questions_user_created_idx").on(table.userId, table.createdAt),
    index("generated_questions_topic_idx").on(table.topicSlug),
  ]
);

export const questionAttempts = pgTable(
  "question_attempts",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    questionId: bigint("question_id", { mode: "number" })
      .notNull()
      .references(() => generatedQuestions.id, { onDelete: "cascade" }),
    submittedAnswer: text("submitted_answer").notNull(),
    isCorrect: boolean("is_correct").notNull().default(false),
    scorePercent: integer("score_percent").notNull().default(0),
    aiFeedback: text("ai_feedback").notNull(),
    durationSeconds: integer("duration_seconds").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("question_attempts_user_id_idx").on(table.userId),
    index("question_attempts_question_id_idx").on(table.questionId),
  ]
);

export const savedStudySheets = pgTable(
  "saved_study_sheets",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    topicSlug: text("topic_slug").notNull(),
    summary: text("summary").notNull(),
    sections: jsonb("sections")
      .$type<Array<{ heading: string; bullets: string[] }>>()
      .notNull()
      .default([]),
    codeExamples: jsonb("code_examples")
      .$type<Array<{ language: string; label: string; code: string }>>()
      .notNull()
      .default([]),
    keyTakeaways: jsonb("key_takeaways").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("saved_study_sheets_user_created_idx").on(table.userId, table.createdAt)]
);

export const flashcards = pgTable(
  "flashcards",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    topicSlug: text("topic_slug").notNull(),
    front: text("front").notNull(),
    back: text("back").notNull(),
    difficulty: text("difficulty").$type<DifficultyLevel>().notNull().default("medium"),
    easeFactor: real("ease_factor").notNull().default(2.5),
    intervalDays: integer("interval_days").notNull().default(1),
    repetitions: integer("repetitions").notNull().default(0),
    nextReviewAt: timestamp("next_review_at", { withTimezone: true }).defaultNow().notNull(),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("flashcards_user_due_idx").on(table.userId, table.nextReviewAt)]
);

export const flashcardReviews = pgTable(
  "flashcard_reviews",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    flashcardId: bigint("flashcard_id", { mode: "number" })
      .notNull()
      .references(() => flashcards.id, { onDelete: "cascade" }),
    quality: integer("quality").notNull(), // 0..5 SM-2 rating
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("flashcard_reviews_user_id_idx").on(table.userId),
    index("flashcard_reviews_card_id_idx").on(table.flashcardId),
  ]
);

export const learningResources = pgTable(
  "learning_resources",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    category: text("category")
      .$type<"frontend" | "backend" | "databases" | "devops" | "system_design" | "dsa" | "cs" | "mobile" | "ai">()
      .notNull(),
    topicSlug: text("topic_slug").notNull(),
    resourceType: text("resource_type")
      .$type<"guide" | "comparison" | "checklist" | "architecture" | "pattern">()
      .notNull(),
    difficulty: text("difficulty").$type<DifficultyLevel>().notNull().default("medium"),
    summary: text("summary").notNull(),
    contentMarkdown: text("content_markdown").notNull(),
    comparisons: jsonb("comparisons")
      .$type<Array<{ aspect: string; optionA: string; optionB: string }>>()
      .notNull()
      .default([]),
    checklist: jsonb("checklist").$type<string[]>().notNull().default([]),
    codeSnippet: text("code_snippet").notNull().default(""),
    estMinutes: integer("est_minutes").notNull().default(20),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("learning_resources_slug_uidx").on(table.slug),
    index("learning_resources_category_idx").on(table.category),
  ]
);

export const userSavedItems = pgTable(
  "user_saved_items",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    itemType: text("item_type")
      .$type<"roadmap" | "topic" | "resource" | "project" | "study_sheet">()
      .notNull(),
    itemSlug: text("item_slug").notNull(),
    title: text("title").notNull(),
    href: text("href").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("user_saved_items_user_type_slug_uidx").on(
      table.userId,
      table.itemType,
      table.itemSlug
    ),
    index("user_saved_items_user_id_idx").on(table.userId),
  ]
);

export const projects = pgTable(
  "projects",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    tagline: text("tagline").notNull(),
    difficulty: text("difficulty").$type<DifficultyLevel>().notNull().default("medium"),
    category: text("category").notNull(),
    techStack: jsonb("tech_stack").$type<string[]>().notNull().default([]),
    estHours: integer("est_hours").notNull().default(20),
    skillsCovered: jsonb("skills_covered").$type<string[]>().notNull().default([]),
    architectureNotes: text("architecture_notes").notNull(),
    githubChecklist: jsonb("github_checklist").$type<string[]>().notNull().default([]),
    isFeatured: boolean("is_featured").notNull().default(false),
  },
  (table) => [uniqueIndex("projects_slug_uidx").on(table.slug)]
);

export const projectMilestones = pgTable(
  "project_milestones",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    projectId: bigint("project_id", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    stepOrder: integer("step_order").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    deliverables: jsonb("deliverables").$type<string[]>().notNull().default([]),
    xpReward: integer("xp_reward").notNull().default(60),
  },
  (table) => [index("project_milestones_project_id_idx").on(table.projectId)]
);

export const userProjectProgress = pgTable(
  "user_project_progress",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    projectId: bigint("project_id", { mode: "number" })
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    status: text("status")
      .$type<"not_started" | "in_progress" | "completed">()
      .notNull()
      .default("not_started"),
    completedMilestoneIds: jsonb("completed_milestone_ids").$type<number[]>().notNull().default([]),
    repoUrl: text("repo_url").notNull().default(""),
    notes: text("notes").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("user_project_progress_user_proj_uidx").on(table.userId, table.projectId),
    index("user_project_progress_user_id_idx").on(table.userId),
  ]
);

export const placementTracks = pgTable(
  "placement_tracks",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    trackKind: text("track_kind")
      .$type<"aptitude" | "quant" | "logical" | "technical" | "hr" | "resume" | "company_style">()
      .notNull(),
    description: text("description").notNull(),
    disclaimer: text("disclaimer").notNull().default(""),
    sections: jsonb("sections")
      .$type<Array<{ title: string; focus: string; drills: string[] }>>()
      .notNull()
      .default([]),
    estHours: integer("est_hours").notNull().default(12),
  },
  (table) => [uniqueIndex("placement_tracks_slug_uidx").on(table.slug)]
);

export const mockInterviews = pgTable(
  "mock_interviews",
  {
    id: bigint("id", { mode: "number" }).generatedAlwaysAsIdentity().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => profiles.id, { onDelete: "cascade" }),
    trackSlug: text("track_slug").notNull(),
    interviewType: text("interview_type")
      .$type<"technical" | "system_design" | "hr" | "aptitude">()
      .notNull(),
    targetRole: text("target_role").notNull(),
    transcript: jsonb("transcript")
      .$type<Array<{ role: "interviewer" | "candidate"; message: string; feedback?: string }>>()
      .notNull()
      .default([]),
    evaluation: jsonb("evaluation").$type<{
      strengths: string[];
      gaps: string[];
      nextSteps: string[];
    } | null>(),
    readinessScore: integer("readiness_score"),
    status: text("status").$type<"active" | "completed">().notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("mock_interviews_user_created_idx").on(table.userId, table.createdAt),
    index("mock_interviews_user_status_idx").on(table.userId, table.status),
  ]
);
