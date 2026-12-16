import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { upsertSprintNote } from "@/server/services/plans";
import { SprintNoteUpsertSchema } from "@/lib/validations/planly";

export async function POST(
  request: Request,
  context: { params: Promise<{ planId: string }> }
) {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  const { planId: rawPlanId } = await context.params;
  const planId = Number(rawPlanId);
  if (!Number.isInteger(planId) || planId <= 0) {
    return NextResponse.json({ error: "Invalid planId" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = SprintNoteUpsertSchema.extend({
      sprintId: z.number().int().positive(),
    }).safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const note = await upsertSprintNote(
      ctx.user.id,
      planId,
      parsed.data.sprintId,
      parsed.data
    );
    return NextResponse.json({ note });
  } catch (err) {
    return serverErrorResponse(err, "Failed to save sprint note.");
  }
}
