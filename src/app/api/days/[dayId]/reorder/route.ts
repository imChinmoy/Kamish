import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { reorderDayTasks } from "@/server/services/plans";

const ReorderSchema = z.object({
  orderedTaskIds: z.array(z.number().int().positive()).min(1),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ dayId: string }> }
) {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  const { dayId: rawDayId } = await context.params;
  const dayId = Number(rawDayId);
  if (!Number.isInteger(dayId) || dayId <= 0) {
    return NextResponse.json({ error: "Invalid dayId" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = ReorderSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    await reorderDayTasks(ctx.user.id, dayId, parsed.data.orderedTaskIds);
    return NextResponse.json({ reordered: true });
  } catch (err) {
    return serverErrorResponse(err, "Failed to reorder tasks.");
  }
}
