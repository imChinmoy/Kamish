import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import {
  confirmAvailabilityChangeForPlan,
  previewAvailabilityChangeForPlan,
} from "@/server/services/recovery";
import { WeeklyAvailabilitySchema } from "@/lib/validations/planly";

const AdjustSchema = z.object({
  mode: z.enum(["preview", "confirm"]),
  availability: WeeklyAvailabilitySchema,
});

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
    const parsed = AdjustSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    if (parsed.data.mode === "preview") {
      const preview = await previewAvailabilityChangeForPlan(
        ctx.user.id,
        planId,
        parsed.data.availability
      );
      return NextResponse.json({ preview });
    }

    const applied = await confirmAvailabilityChangeForPlan(
      ctx.user.id,
      planId,
      parsed.data.availability
    );
    return NextResponse.json({ applied });
  } catch (err) {
    return serverErrorResponse(err, "Failed to adjust plan.");
  }
}
