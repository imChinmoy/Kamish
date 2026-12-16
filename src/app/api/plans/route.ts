import { NextResponse } from "next/server";
import { requireApiContext, serverErrorResponse } from "@/lib/api/response";
import { listUserPlans } from "@/server/services/plans";

export async function GET() {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    const plans = await listUserPlans(ctx.user.id);
    return NextResponse.json({ plans });
  } catch (err) {
    return serverErrorResponse(err, "Failed to list plans.");
  }
}
