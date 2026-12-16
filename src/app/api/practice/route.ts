import { NextResponse } from "next/server";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import {
  createPracticeRecord,
  listPracticeRecords,
} from "@/server/services/productivity";
import { PracticeRecordCreateSchema } from "@/lib/validations/planly";
import { ensureProfileRecord } from "@/lib/auth/session";

export async function GET() {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const data = await listPracticeRecords(ctx.user.id);
    return NextResponse.json(data);
  } catch (err) {
    return serverErrorResponse(err, "Failed to load practice records.");
  }
}

export async function POST(request: Request) {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const body = await request.json();
    const parsed = PracticeRecordCreateSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const record = await createPracticeRecord(ctx.user.id, parsed.data);
    return NextResponse.json({ record }, { status: 201 });
  } catch (err) {
    return serverErrorResponse(err, "Failed to save practice record.");
  }
}
