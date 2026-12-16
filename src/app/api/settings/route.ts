import { NextResponse } from "next/server";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import { ensureProfileRecord } from "@/lib/auth/session";
import { getUserSettings, updateUserSettings } from "@/server/services/productivity";
import { UserSettingsSchema } from "@/lib/validations/planly";

export async function GET() {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const settings = await getUserSettings(ctx.user.id);
    return NextResponse.json(settings);
  } catch (err) {
    return serverErrorResponse(err, "Failed to load settings.");
  }
}

export async function PATCH(request: Request) {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const body = await request.json();
    const parsed = UserSettingsSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    const updated = await updateUserSettings(ctx.user.id, parsed.data);
    return NextResponse.json(updated);
  } catch (err) {
    return serverErrorResponse(err, "Failed to save settings.");
  }
}
