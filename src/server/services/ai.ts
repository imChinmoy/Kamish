import { and, desc, eq, gte, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/lib/db";
import { callGroqStructured } from "@/lib/ai/groq";
import { awardXpAndSync } from "./gamification";

const RATE_WINDOW_MINUTES = 10;
const MAX_REQUESTS_PER_WINDOW = 30;

async function enforceAiRateLimit(userId: string) {
  const cutoff = new Date(Date.now() - RATE_WINDOW_MINUTES * 60_000);
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.aiMessages)
    .where(
      and(
        eq(schema.aiMessages.userId, userId),
        eq(schema.aiMessages.role, "user"),
        gte(schema.aiMessages.createdAt, cutoff)
      )
    );
  if (count >= MAX_REQUESTS_PER_WINDOW) {
    throw new Error(
      `AI rate limit reached (${MAX_REQUESTS_PER_WINDOW} prompts per ${RATE_WINDOW_MINUTES} minutes). Please wait a moment.`
    );
  }
}

async function buildUserGroundingSummary(userId: string): Promise<string> {
  const [prefs, levelRow] = await Promise.all([
    db.query.userPreferences.findFirst({
      where: eq(schema.userPreferences.userId, userId),
    }),
    db.query.userLevels.findFirst({
      where: eq(schema.userLevels.userId, userId),
    }),
  ]);
  return [
    `User role target: ${prefs?.targetRole ?? "Software Engineer"} (${prefs?.careerStage ?? "student"}).`,
    levelRow
      ? `Level ${levelRow.levelNumber} (${levelRow.levelTitle}), Total XP: ${levelRow.totalXp}, Streak: ${levelRow.currentStreak}d.`
      : "Level 1 (Beginner), Total XP: 0.",
  ].join(" ");
}

const ChatReplySchema = z.object({
  answer: z.string().min(1),
  actionItems: z.array(z.string()).default([]),
  recommendedLinks: z
    .array(
      z.object({
        label: z.string(),
        href: z.string(),
      })
    )
    .default([]),
});

export async function sendAiMentorMessage(params: {
  userId: string;
  conversationId?: number;
  contextType: "general" | "roadmap" | "dsa" | "system_design" | "project" | "placement" | "resume";
  contextSlug?: string;
  message: string;
}) {
  await enforceAiRateLimit(params.userId);
  const grounding = await buildUserGroundingSummary(params.userId);

  let convId = params.conversationId;
  if (convId) {
    const ownConv = await db.query.aiConversations.findFirst({
      where: and(
        eq(schema.aiConversations.id, convId),
        eq(schema.aiConversations.userId, params.userId)
      ),
    });
    if (!ownConv) throw new Error("Conversation not found.");
  } else {
    const [created] = await db
      .insert(schema.aiConversations)
      .values({
        userId: params.userId,
        title: params.message.slice(0, 64),
        contextType: params.contextType,
        contextSlug: params.contextSlug ?? null,
      })
      .returning();
    convId = created.id;
  }

  await db.insert(schema.aiMessages).values({
    conversationId: convId,
    userId: params.userId,
    role: "user",
    content: params.message,
  });

  const history = await db
    .select()
    .from(schema.aiMessages)
    .where(eq(schema.aiMessages.conversationId, convId))
    .orderBy(desc(schema.aiMessages.createdAt))
    .limit(6);

  const historyText = history
    .reverse()
    .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
    .join("\n");

  const { data, model, tokensUsed } = await callGroqStructured(
    {
      systemPrompt: `You are KAMISH AI, a crisp, practical senior staff engineer & career mentor.
Context about the learner: ${grounding}
Active context: ${params.contextType}${params.contextSlug ? ` (${params.contextSlug})` : ""}.
Return JSON with keys:
- "answer": clear, concise markdown explanation with code snippet if relevant
- "actionItems": array of 2-4 concrete next engineering steps
- "recommendedLinks": array of { "label": string, "href": string } pointing ONLY to real KAMISH routes like /roadmaps, /dsa, /system-design, /projects, /placement, /learn, /revision, /planly`,
      userPrompt: `Recent conversation:\n${historyText}`,
      maxCompletionTokens: 2048,
      reasoningEffort: "low",
    },
    ChatReplySchema
  );

  const [assistantMsg] = await db
    .insert(schema.aiMessages)
    .values({
      conversationId: convId,
      userId: params.userId,
      role: "assistant",
      content: data.answer,
      structuredPayload: data,
      model,
      tokensUsed,
    })
    .returning();

  await db
    .update(schema.aiConversations)
    .set({ updatedAt: new Date() })
    .where(eq(schema.aiConversations.id, convId));

  return { conversationId: convId, message: assistantMsg, structured: data };
}

const GeneratedStudySheetSchema = z.object({
  title: z.string().min(2),
  summary: z.string().min(10),
  sections: z
    .array(
      z.object({
        heading: z.string(),
        bullets: z.array(z.string()).min(1),
      })
    )
    .min(2),
  codeExamples: z
    .array(
      z.object({
        language: z.string(),
        label: z.string(),
        code: z.string(),
      })
    )
    .default([]),
  keyTakeaways: z.array(z.string()).min(2),
  flashcards: z
    .array(
      z.object({
        front: z.string().min(4),
        back: z.string().min(4),
      })
    )
    .min(2)
    .max(5),
});

export async function generateAndSaveStudySheet(params: {
  userId: string;
  topicSlug: string;
  topicTitle: string;
  focusArea?: string;
}) {
  await enforceAiRateLimit(params.userId);
  const grounding = await buildUserGroundingSummary(params.userId);

  const { data } = await callGroqStructured(
    {
      systemPrompt: `You create concise high-yield engineering revision study sheets.
Learner context: ${grounding}
Return JSON with keys:
- "title": string
- "summary": 2-sentence overview
- "sections": array of { "heading": string, "bullets": string[] } (3-4 sections)
- "codeExamples": array of { "language": string, "label": string, "code": string } (1-2 crisp examples)
- "keyTakeaways": string[] (3-5 crisp revision bullets)
- "flashcards": 3 active-recall flashcards { "front": string, "back": string }`,
      userPrompt: `Create a study sheet for topic "${params.topicTitle}" (${params.topicSlug}).${
        params.focusArea ? ` Focus especially on: ${params.focusArea}.` : ""
      }`,
      maxCompletionTokens: 2400,
    },
    GeneratedStudySheetSchema
  );

  const [sheet] = await db
    .insert(schema.savedStudySheets)
    .values({
      userId: params.userId,
      title: data.title,
      topicSlug: params.topicSlug,
      summary: data.summary,
      sections: data.sections,
      codeExamples: data.codeExamples,
      keyTakeaways: data.keyTakeaways,
    })
    .returning();

  // Save starter flashcards in Revision Center
  const createdCards = await db
    .insert(schema.flashcards)
    .values(
      data.flashcards.map((fc) => ({
        userId: params.userId,
        topicSlug: params.topicSlug,
        front: fc.front,
        back: fc.back,
        difficulty: "medium" as const,
      }))
    )
    .returning();

  return { sheet, flashcards: createdCards };
}

const GeneratedQuestionAiSchema = z.object({
  title: z.string().min(3),
  promptMarkdown: z.string().min(15),
  options: z.array(z.string()).default([]),
  correctAnswer: z.string().min(1),
  starterCode: z.string().default(""),
  explanation: z.string().min(10),
  hints: z.array(z.string()).default([]),
});

export async function generateAndSaveQuestion(params: {
  userId: string;
  questionType: "mcq" | "dsa" | "coding" | "system_design";
  topicSlug: string;
  topicTitle: string;
  difficulty: "easy" | "medium" | "hard";
}) {
  await enforceAiRateLimit(params.userId);

  const typeRules =
    params.questionType === "mcq"
      ? "Provide exactly 4 distinct multiple-choice options in 'options' and exact matching winning option text in 'correctAnswer'."
      : "Leave 'options' as an empty array [], include realistic constraints/examples in 'promptMarkdown', clean starter function signature in 'starterCode' if coding/dsa, and reference solution/architecture outline in 'correctAnswer'.";

  const { data } = await callGroqStructured(
    {
      systemPrompt: `You design realistic software engineering interview & assessment questions.
${typeRules}
Return JSON with keys: "title", "promptMarkdown", "options", "correctAnswer", "starterCode", "explanation", "hints".`,
      userPrompt: `Generate one ${params.difficulty} ${params.questionType} question on "${params.topicTitle}" (slug: ${params.topicSlug}).`,
      maxCompletionTokens: 2048,
    },
    GeneratedQuestionAiSchema
  );

  const [saved] = await db
    .insert(schema.generatedQuestions)
    .values({
      userId: params.userId,
      questionType: params.questionType,
      topicSlug: params.topicSlug,
      title: data.title,
      difficulty: params.difficulty,
      promptMarkdown: data.promptMarkdown,
      options: data.options,
      correctAnswer: data.correctAnswer,
      starterCode: data.starterCode,
      explanation: data.explanation,
      hints: data.hints,
      source: "groq",
    })
    .returning();

  return saved;
}

const AnswerEvaluationAiSchema = z.object({
  isCorrect: z.boolean(),
  scorePercent: z.number().int().min(0).max(100),
  feedback: z.string().min(5),
});

export async function evaluateQuestionAttempt(params: {
  userId: string;
  questionId: number;
  submittedAnswer: string;
  durationSeconds: number;
}) {
  const question = await db.query.generatedQuestions.findFirst({
    where: and(
      eq(schema.generatedQuestions.id, params.questionId),
      eq(schema.generatedQuestions.userId, params.userId)
    ),
  });
  if (!question) throw new Error("Question not found.");

  let evalResult: { isCorrect: boolean; scorePercent: number; feedback: string };

  if (question.questionType === "mcq" && question.options.length > 0) {
    const normalizedSub = params.submittedAnswer.trim().toLowerCase();
    const normalizedAns = question.correctAnswer.trim().toLowerCase();
    const isCorrect = normalizedSub === normalizedAns;
    evalResult = {
      isCorrect,
      scorePercent: isCorrect ? 100 : 0,
      feedback: isCorrect
        ? `Correct! ${question.explanation}`
        : `Expected "${question.correctAnswer}". ${question.explanation}`,
    };
  } else {
    await enforceAiRateLimit(params.userId);
    const { data } = await callGroqStructured(
      {
        systemPrompt: `Evaluate a candidate's engineering answer fairly and specifically.
Return JSON with keys: "isCorrect" (boolean, true if scorePercent >= 70), "scorePercent" (0..100), "feedback" (concise constructive review).`,
        userPrompt: `Question: ${question.title}\nPrompt: ${question.promptMarkdown}\nReference Solution: ${question.correctAnswer}\n\nCandidate Answer:\n${params.submittedAnswer}`,
        maxCompletionTokens: 1200,
      },
      AnswerEvaluationAiSchema
    );
    evalResult = data;
  }

  const [attempt] = await db
    .insert(schema.questionAttempts)
    .values({
      userId: params.userId,
      questionId: question.id,
      submittedAnswer: params.submittedAnswer,
      isCorrect: evalResult.isCorrect,
      scorePercent: evalResult.scorePercent,
      aiFeedback: evalResult.feedback,
      durationSeconds: params.durationSeconds,
    })
    .returning();

  let xpResult = null;
  if (evalResult.isCorrect) {
    xpResult = await awardXpAndSync({
      userId: params.userId,
      eventKey: `ai_question:${question.id}`,
      sourceType: "practice_problem",
      sourceId: String(question.id),
      xpAmount: question.difficulty === "hard" ? 45 : question.difficulty === "medium" ? 30 : 20,
      description: `Solved AI challenge: ${question.title}`,
    });
  }

  return { attempt, evaluation: evalResult, xpResult };
}

const InterviewTurnSchema = z.object({
  feedbackOnLastAnswer: z.string().default(""),
  nextQuestion: z.string().min(5),
  evaluation: z
    .object({
      readinessScore: z.number().int().min(0).max(100),
      strengths: z.array(z.string()).min(1),
      gaps: z.array(z.string()).min(1),
      nextSteps: z.array(z.string()).min(1),
    })
    .optional(),
});

export async function runMockInterviewStep(params: {
  userId: string;
  action: "start" | "respond";
  trackSlug?: string;
  interviewType?: "technical" | "system_design" | "hr" | "aptitude";
  targetRole?: string;
  interviewId?: number;
  answer?: string;
  finish?: boolean;
}) {
  await enforceAiRateLimit(params.userId);

  if (params.action === "start") {
    const { data } = await callGroqStructured(
      {
        systemPrompt: `You are an experienced engineering interviewer conducting a ${params.interviewType} round for a ${params.targetRole} candidate.
Return JSON: { "feedbackOnLastAnswer": "", "nextQuestion": "<opening focused interview question>" }`,
        userPrompt: `Start the interview for track "${params.trackSlug}" and ask your crisp first question.`,
        maxCompletionTokens: 900,
      },
      InterviewTurnSchema
    );

    const [interview] = await db
      .insert(schema.mockInterviews)
      .values({
        userId: params.userId,
        trackSlug: params.trackSlug ?? "general",
        interviewType: params.interviewType ?? "technical",
        targetRole: params.targetRole ?? "Software Engineer",
        transcript: [{ role: "interviewer", message: data.nextQuestion }],
        status: "active",
      })
      .returning();

    return { interview };
  }

  const existing = await db.query.mockInterviews.findFirst({
    where: and(
      eq(schema.mockInterviews.id, params.interviewId!),
      eq(schema.mockInterviews.userId, params.userId)
    ),
  });
  if (!existing) throw new Error("Mock interview not found.");

  const updatedTranscript = [
    ...existing.transcript,
    { role: "candidate" as const, message: params.answer! },
  ];

  const transcriptText = updatedTranscript
    .map((m) => `${m.role.toUpperCase()}: ${m.message}`)
    .join("\n\n");

  const { data } = await callGroqStructured(
    {
      systemPrompt: `You are evaluating a ${existing.interviewType} interview for ${existing.targetRole}.
${
  params.finish
    ? 'Finish the interview now. Return JSON with "feedbackOnLastAnswer", "nextQuestion": "Interview complete — see evaluation below.", and "evaluation": { "readinessScore": number (0..100), "strengths": string[], "gaps": string[], "nextSteps": string[] }.'
    : 'Give concise feedback on the candidate answer and ask ONE follow-up probing deeper. Return JSON: { "feedbackOnLastAnswer": string, "nextQuestion": string }.'
}`,
      userPrompt: `Transcript:\n${transcriptText}`,
      maxCompletionTokens: 1500,
    },
    InterviewTurnSchema
  );

  const finalTranscript = [
    ...updatedTranscript,
    {
      role: "interviewer" as const,
      message: data.nextQuestion,
      feedback: data.feedbackOnLastAnswer,
    },
  ];

  const isCompleted = Boolean(params.finish && data.evaluation);
  const [saved] = await db
    .update(schema.mockInterviews)
    .set({
      transcript: finalTranscript,
      evaluation: data.evaluation
        ? {
            strengths: data.evaluation.strengths,
            gaps: data.evaluation.gaps,
            nextSteps: data.evaluation.nextSteps,
          }
        : existing.evaluation,
      readinessScore: data.evaluation?.readinessScore ?? existing.readinessScore,
      status: isCompleted ? "completed" : "active",
      completedAt: isCompleted ? new Date() : null,
    })
    .where(eq(schema.mockInterviews.id, existing.id))
    .returning();

  let xpResult = null;
  if (isCompleted) {
    xpResult = await awardXpAndSync({
      userId: params.userId,
      eventKey: `mock_interview:${existing.id}`,
      sourceType: "mock_interview",
      sourceId: String(existing.id),
      xpAmount: 85,
      description: `Completed ${existing.interviewType} mock interview`,
    });
  }

  return { interview: saved, xpResult };
}

const ResumeFeedbackAiSchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  strengths: z.array(z.string()).min(1),
  atsGaps: z.array(z.string()).min(1),
  bulletRewrites: z
    .array(
      z.object({
        original: z.string(),
        improved: z.string(),
      })
    )
    .min(1),
  nextActions: z.array(z.string()).min(2),
});

export async function reviewResumeWithAi(params: {
  userId: string;
  targetRole: string;
  resumeText: string;
}) {
  await enforceAiRateLimit(params.userId);
  const { data } = await callGroqStructured(
    {
      systemPrompt: `You are a technical hiring bar-raiser reviewing a software engineer's resume for a ${params.targetRole} role.
Return JSON: { "overallScore": 0..100, "strengths": string[], "atsGaps": string[], "bulletRewrites": [{ "original": string, "improved": string }], "nextActions": string[] }`,
      userPrompt: `Resume excerpt:\n${params.resumeText}`,
      maxCompletionTokens: 1800,
    },
    ResumeFeedbackAiSchema
  );
  return data;
}

const ProjectBlueprintAiSchema = z.object({
  title: z.string().min(3),
  tagline: z.string().min(5),
  techStack: z.array(z.string()).min(2),
  architectureSummary: z.string().min(15),
  milestones: z
    .array(
      z.object({
        title: z.string(),
        deliverable: z.string(),
        estHours: z.number().int().min(1).max(40),
      })
    )
    .min(3),
  githubChecklist: z.array(z.string()).min(2),
});

export async function generateProjectBlueprintWithAi(params: {
  userId: string;
  skillFocus: string;
  difficulty: "easy" | "medium" | "hard";
  hoursBudget: number;
}) {
  await enforceAiRateLimit(params.userId);
  const { data } = await callGroqStructured(
    {
      systemPrompt: `You scope portfolio-worthy software engineering projects tailored to realistic time budgets.
Return JSON: { "title": string, "tagline": string, "techStack": string[], "architectureSummary": string, "milestones": [{ "title": string, "deliverable": string, "estHours": number }], "githubChecklist": string[] }`,
      userPrompt: `Scope a ${params.difficulty} engineering project focusing on "${params.skillFocus}" fitting roughly ${params.hoursBudget} total hours.`,
      maxCompletionTokens: 1800,
    },
    ProjectBlueprintAiSchema
  );
  return data;
}
