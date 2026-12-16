import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import {
  buildSyllabusSnapshotForGoal,
  checkPlanNameUnique,
} from "@/server/services/onboarding";
import { generateStudyPlanSchedule } from "@/engine/scheduler";
import { WeeklyAvailabilitySchema } from "@/lib/validations/planly";

const PreviewRequestSchema = z.object({
  goalId: z.number().int().positive(),
  planName: z.string().trim().min(1).max(60).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  targetCompletionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  availability: WeeklyAvailabilitySchema,
});

export async function POST(request: Request) {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    const body = await request.json();
    const parsed = PreviewRequestSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const { snapshot } = await buildSyllabusSnapshotForGoal(ctx.user.id, parsed.data.goalId);
    const schedule = generateStudyPlanSchedule({
      syllabus: snapshot,
      availability: parsed.data.availability,
      startDate: parsed.data.startDate,
      targetCompletionDate: parsed.data.targetCompletionDate ?? null,
    });

    const nameStatus = parsed.data.planName
      ? await checkPlanNameUnique(ctx.user.id, parsed.data.planName)
      : { available: true, slug: "" };

    return NextResponse.json({
      schedule,
      nameAvailable: nameStatus.available,
    });
  } catch (err) {
    return serverErrorResponse(err, "Failed to generate sprint preview.");
  }
}
