import { NextResponse } from "next/server";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { updateTaskDetails, updateTaskStatus } from "@/server/services/plans";
import {
  TaskStatusUpdateSchema,
  UpdateTaskDetailsSchema,
} from "@/lib/validations/planly";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ taskId: string }> }
) {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  const { taskId: rawTaskId } = await context.params;
  const taskId = Number(rawTaskId);
  if (!Number.isInteger(taskId) || taskId <= 0) {
    return NextResponse.json({ error: "Invalid taskId" }, { status: 400 });
  }

  try {
    const body = await request.json();

    if ("status" in body) {
      const parsed = TaskStatusUpdateSchema.safeParse(body);
      if (!parsed.success) return validationErrorResponse(parsed.error);
      const task = await updateTaskStatus(ctx.user.id, taskId, parsed.data);
      return NextResponse.json({ task });
    }

    const parsed = UpdateTaskDetailsSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);
    const task = await updateTaskDetails(ctx.user.id, taskId, parsed.data);
    return NextResponse.json({ task });
  } catch (err) {
    return serverErrorResponse(err, "Failed to update task.");
  }
}
