import { NextResponse } from "next/server";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { ensureProfileRecord } from "@/lib/auth/session";
import {
  AiEvaluateAttemptSchema,
  AiGenerateQuestionSchema,
  AiMockInterviewSchema,
  AiProjectPlanSchema,
  AiResumeFeedbackSchema,
  AiStudySheetRequestSchema,
} from "@/lib/validations/kamish";
import {
  evaluateQuestionAttempt,
  generateAndSaveQuestion,
  generateAndSaveStudySheet,
  generateProjectBlueprintWithAi,
  reviewResumeWithAi,
  runMockInterviewStep,
} from "@/server/services/ai";
import { z } from "zod";

const WorkspaceActionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("study_sheet"), payload: AiStudySheetRequestSchema }),
  z.object({ kind: z.literal("generate_question"), payload: AiGenerateQuestionSchema }),
  z.object({ kind: z.literal("evaluate_attempt"), payload: AiEvaluateAttemptSchema }),
  z.object({ kind: z.literal("mock_interview"), payload: AiMockInterviewSchema }),
  z.object({ kind: z.literal("resume_feedback"), payload: AiResumeFeedbackSchema }),
  z.object({ kind: z.literal("project_plan"), payload: AiProjectPlanSchema }),
]);

export async function POST(request: Request) {
  const ctx = await requireApiContext({
    request,
    maxBodyBytes: 65_536,
  });
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const body = await request.json();
    const parsed = WorkspaceActionSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    switch (parsed.data.kind) {
      case "study_sheet":
        return NextResponse.json(
          await generateAndSaveStudySheet({ userId: ctx.user.id, ...parsed.data.payload }),
          { status: 201 }
        );
      case "generate_question":
        return NextResponse.json(
          { question: await generateAndSaveQuestion({ userId: ctx.user.id, ...parsed.data.payload }) },
          { status: 201 }
        );
      case "evaluate_attempt":
        return NextResponse.json(
          await evaluateQuestionAttempt({ userId: ctx.user.id, ...parsed.data.payload })
        );
      case "mock_interview":
        return NextResponse.json(
          await runMockInterviewStep({ userId: ctx.user.id, ...parsed.data.payload })
        );
      case "resume_feedback":
        return NextResponse.json({
          review: await reviewResumeWithAi({ userId: ctx.user.id, ...parsed.data.payload }),
        });
      case "project_plan":
        return NextResponse.json({
          blueprint: await generateProjectBlueprintWithAi({
            userId: ctx.user.id,
            ...parsed.data.payload,
          }),
        });
    }
  } catch (err) {
    return serverErrorResponse(err, "AI workspace action failed.", ctx.requestId);
  }
}
