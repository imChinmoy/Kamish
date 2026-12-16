import { NextResponse } from "next/server";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { generatePlanFromDraft } from "@/server/services/onboarding";
import { GeneratePlanSchema } from "@/lib/validations/planly";
import { invalidateUserOverviewCaches } from "@/lib/redis";

export async function POST(request: Request) {
  const ctx = await requireApiContext({
    request,
    rateLimitScope: "onboarding_generate",
    maxBodyBytes: 65_536,
  });
  if (!ctx.ok) return ctx.response;

  try {
    const body = await request.json();
    const parsed = GeneratePlanSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const plan = await generatePlanFromDraft(ctx.user.id, parsed.data);
    await invalidateUserOverviewCaches(ctx.user.id, false);
    return NextResponse.json({ plan }, { status: 201 });
  } catch (err) {
    return serverErrorResponse(err, "Failed to generate study plan.", ctx.requestId);
  }
}
