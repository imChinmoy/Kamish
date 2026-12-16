import { NextResponse } from "next/server";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { ensureProfileRecord } from "@/lib/auth/session";
import { RoadmapProgressPatchSchema } from "@/lib/validations/kamish";
import { updateRoadmapTopicProgress } from "@/server/services/ecosystem";

export async function PATCH(request: Request) {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const body = await request.json();
    const parsed = RoadmapProgressPatchSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const result = await updateRoadmapTopicProgress({
      userId: ctx.user.id,
      topicId: parsed.data.topicId,
      status: parsed.data.status,
      notes: parsed.data.notes,
    });
    return NextResponse.json(result);
  } catch (err) {
    return serverErrorResponse(err, "Failed to update roadmap topic progress.");
  }
}
