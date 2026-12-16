import { z } from "zod";
import { sanitizeHttpUrl } from "@/lib/security";

export const HexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Enter a valid 6-digit hex color.");

export const InternalHrefSchema = z
  .string()
  .trim()
  .min(1)
  .max(240)
  .refine(
    (v) => v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\"),
    "Only safe internal application paths are allowed."
  );

export const SafeHttpUrlSchema = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || sanitizeHttpUrl(v) !== null, "Enter a valid http(s) URL.");

export const SearchQuerySchema = z.object({
  q: z.string().trim().max(80, "Search query is too long.").default(""),
});

export const ThemeTokensPatchSchema = z
  .object({
    background: HexColorSchema.optional(),
    surface: HexColorSchema.optional(),
    surfaceElevated: HexColorSchema.optional(),
    foreground: HexColorSchema.optional(),
    muted: HexColorSchema.optional(),
    mutedForeground: HexColorSchema.optional(),
    border: HexColorSchema.optional(),
    primary: HexColorSchema.optional(),
    primaryForeground: HexColorSchema.optional(),
    secondary: HexColorSchema.optional(),
    secondaryForeground: HexColorSchema.optional(),
    success: HexColorSchema.optional(),
    warning: HexColorSchema.optional(),
    danger: HexColorSchema.optional(),
    focusRing: HexColorSchema.optional(),
  })
  .strict();

export const ThemePreferencesPatchSchema = z.object({
  themeMode: z.enum(["light", "dark", "system", "amoled"]).optional(),
  palettePreset: z
    .enum([
      "midnight-indigo",
      "graphite-lime",
      "obsidian-violet",
      "forest-mint",
      "ember",
      "arctic-blue",
      "rose-quartz",
      "solar-gold",
      "custom",
    ])
    .optional(),
  uiDensity: z.enum(["compact", "comfortable", "spacious"]).optional(),
  fontScale: z.enum(["small", "default", "large"]).optional(),
  radiusStyle: z.enum(["rounded", "sharp"]).optional(),
  motionIntensity: z.enum(["full", "subtle", "reduced"]).optional(),
  sidebarCollapsed: z.boolean().optional(),
  customLightTokens: ThemeTokensPatchSchema.nullable().optional(),
  customDarkTokens: ThemeTokensPatchSchema.nullable().optional(),
  saveCustomThemeName: z.string().trim().min(2).max(40).optional(),
});

export const RoadmapProgressPatchSchema = z.object({
  topicId: z.number().int().positive(),
  status: z.enum(["not_started", "in_progress", "completed", "skipped"]),
  notes: z.string().max(4000).optional(),
});

export const SavedItemToggleSchema = z.object({
  itemType: z.enum(["roadmap", "topic", "resource", "project", "study_sheet"]),
  itemSlug: z.string().trim().min(1).max(160),
  title: z.string().trim().min(1).max(200),
  href: InternalHrefSchema,
});

export const FlashcardReviewSchema = z.object({
  flashcardId: z.number().int().positive(),
  quality: z.number().int().min(0).max(5),
});

export const FlashcardCreateSchema = z.object({
  topicSlug: z.string().trim().min(1).max(120),
  front: z.string().trim().min(3).max(500),
  back: z.string().trim().min(3).max(2000),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
});

export const ProjectProgressPatchSchema = z.object({
  projectId: z.number().int().positive(),
  status: z.enum(["not_started", "in_progress", "completed"]).optional(),
  toggleMilestoneId: z.number().int().positive().optional(),
  repoUrl: SafeHttpUrlSchema.optional(),
  notes: z.string().max(4000).optional(),
});

export const AiChatRequestSchema = z.object({
  conversationId: z.number().int().positive().optional(),
  contextType: z
    .enum(["general", "roadmap", "dsa", "system_design", "project", "placement", "resume"])
    .default("general"),
  contextSlug: z.string().trim().max(160).optional(),
  message: z.string().trim().min(2, "Enter a prompt or question.").max(4000),
});

export const AiStudySheetRequestSchema = z.object({
  topicSlug: z.string().trim().min(1).max(120),
  topicTitle: z.string().trim().min(2).max(160),
  focusArea: z.string().trim().max(300).optional(),
});

export const AiGenerateQuestionSchema = z.object({
  questionType: z.enum(["mcq", "dsa", "coding", "system_design"]),
  topicSlug: z.string().trim().min(1).max(120),
  topicTitle: z.string().trim().min(2).max(160),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
});

export const AiEvaluateAttemptSchema = z.object({
  questionId: z.number().int().positive(),
  submittedAnswer: z.string().trim().min(1, "Provide an answer before submitting.").max(8000),
  durationSeconds: z.number().int().min(0).max(14400).default(60),
});

export const AiMockInterviewSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    trackSlug: z.string().trim().min(1).max(120),
    interviewType: z.enum(["technical", "system_design", "hr", "aptitude"]),
    targetRole: z.string().trim().min(2).max(80),
  }),
  z.object({
    action: z.literal("respond"),
    interviewId: z.number().int().positive(),
    answer: z.string().trim().min(2).max(6000),
    finish: z.boolean().default(false),
  }),
]);

export const AiResumeFeedbackSchema = z.object({
  targetRole: z.string().trim().min(2).max(80),
  resumeText: z.string().trim().min(40, "Paste your resume bullet points or summary.").max(12000),
});

export const AiProjectPlanSchema = z.object({
  skillFocus: z.string().trim().min(2).max(200),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  hoursBudget: z.number().int().min(4).max(160).default(20),
});
