import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import {
  buildSyllabusSnapshotForGoal,
  restoreSyllabusVersion,
} from "@/server/services/onboarding";

const SyllabusActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("rebuild"),
    goalId: z.number().int().positive(),
  }),
  z.object({
    action: z.literal("restore"),
    goalId: z.number().int().positive(),
    versionId: z.number().int().positive(),
  }),
]);

export async function POST(request: Request) {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    const body = await request.json();
    const parsed = SyllabusActionSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    if (parsed.data.action === "restore") {
      const result = await restoreSyllabusVersion(
        ctx.user.id,
        parsed.data.goalId,
        parsed.data.versionId
      );
      return NextResponse.json(result);
    }

    const result = await buildSyllabusSnapshotForGoal(ctx.user.id, parsed.data.goalId, {
      saveVersion: true,
      changeSummary: "Rebuilt roadmap",
    });
    return NextResponse.json(result);
  } catch (err) {
    return serverErrorResponse(err, "Failed to update syllabus.");
  }
}
