import { NextResponse } from "next/server";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { applyCatchUpStrategyForPlan } from "@/server/services/recovery";
import { CatchUpApplySchema } from "@/lib/validations/planly";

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
    const parsed = CatchUpApplySchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const result = await applyCatchUpStrategyForPlan(
      ctx.user.id,
      planId,
      parsed.data.strategy
    );
    return NextResponse.json({ result });
  } catch (err) {
    return serverErrorResponse(err, "Failed to apply catch-up strategy.");
  }
}
