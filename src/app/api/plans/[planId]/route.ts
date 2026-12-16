import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import {
  completeSprint,
  deletePlan,
  pausePlan,
  renamePlan,
  resumePlan,
} from "@/server/services/plans";

const PlanMutationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("pause") }),
  z.object({ action: z.literal("resume") }),
  z.object({
    action: z.literal("rename"),
    displayName: z.string().trim().min(1).max(60),
  }),
  z.object({
    action: z.literal("complete_sprint"),
    sprintId: z.number().int().positive(),
  }),
]);

export async function PATCH(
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
    const parsed = PlanMutationSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    switch (parsed.data.action) {
      case "pause":
        return NextResponse.json({ plan: await pausePlan(ctx.user.id, planId) });
      case "resume":
        return NextResponse.json({ plan: await resumePlan(ctx.user.id, planId) });
      case "rename":
        return NextResponse.json({
          plan: await renamePlan(ctx.user.id, planId, parsed.data.displayName),
        });
      case "complete_sprint":
        return NextResponse.json(
          await completeSprint(ctx.user.id, planId, parsed.data.sprintId)
        );
    }
  } catch (err) {
    return serverErrorResponse(err, "Failed to update plan.");
  }
}

export async function DELETE(
  _request: Request,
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
    await deletePlan(ctx.user.id, planId);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return serverErrorResponse(err, "Failed to delete plan.");
  }
}
