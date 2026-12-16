import { NextResponse } from "next/server";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { createPersonalTask } from "@/server/services/plans";
import { CreatePersonalTaskSchema } from "@/lib/validations/planly";

export async function POST(request: Request) {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    const body = await request.json();
    const parsed = CreatePersonalTaskSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const task = await createPersonalTask(ctx.user.id, parsed.data);
    return NextResponse.json({ task }, { status: 201 });
  } catch (err) {
    return serverErrorResponse(err, "Failed to create task.");
  }
}
