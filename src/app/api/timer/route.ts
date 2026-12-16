import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiContext, serverErrorResponse, validationErrorResponse } from "@/lib/api/response";
import {
  getActiveOrLatestSession,
  heartbeatTimerSession,
  startOrResumeTimerSession,
  transitionTimerSession,
} from "@/server/services/productivity";
import { TimerHeartbeatSchema } from "@/lib/validations/planly";
import { ensureProfileRecord } from "@/lib/auth/session";

const TimerCommandSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("start"),
    sessionId: z.number().int().positive().optional(),
    planId: z.number().int().positive().nullable().optional(),
    taskId: z.number().int().positive().nullable().optional(),
    subjectId: z.number().int().positive().nullable().optional(),
  }),
  z.object({
    action: z.literal("heartbeat"),
    sessionId: z.number().int().positive(),
    activeSeconds: z.number().int().min(0).max(86400),
    sequence: z.number().int().min(0),
  }),
  z.object({
    action: z.literal("pause"),
    sessionId: z.number().int().positive(),
    reason: z
      .enum(["paused_manual", "paused_inactivity", "paused_tab_closed"])
      .default("paused_manual"),
    activeSeconds: z.number().int().min(0).max(86400).optional(),
  }),
  z.object({
    action: z.literal("stop"),
    sessionId: z.number().int().positive(),
    activeSeconds: z.number().int().min(0).max(86400).optional(),
  }),
]);

export async function GET() {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const data = await getActiveOrLatestSession(ctx.user.id);
    return NextResponse.json(data);
  } catch (err) {
    return serverErrorResponse(err, "Failed to load timer session.");
  }
}

export async function POST(request: Request) {
  const ctx = await requireApiContext();
  if (!ctx.ok) return ctx.response;

  try {
    await ensureProfileRecord(ctx.user);
    const body = await request.json();
    const parsed = TimerCommandSchema.safeParse(body);
    if (!parsed.success) return validationErrorResponse(parsed.error);

    switch (parsed.data.action) {
      case "start": {
        const session = await startOrResumeTimerSession(ctx.user.id, parsed.data);
        return NextResponse.json({ session });
      }
      case "heartbeat": {
        const valid = TimerHeartbeatSchema.parse(parsed.data);
        const session = await heartbeatTimerSession(ctx.user.id, valid);
        return NextResponse.json({ session });
      }
      case "pause": {
        const session = await transitionTimerSession(
          ctx.user.id,
          parsed.data.sessionId,
          parsed.data.reason,
          parsed.data.activeSeconds
        );
        return NextResponse.json({ session });
      }
      case "stop": {
        const session = await transitionTimerSession(
          ctx.user.id,
          parsed.data.sessionId,
          "stopped",
          parsed.data.activeSeconds
        );
        return NextResponse.json({ session });
      }
    }
  } catch (err) {
    return serverErrorResponse(err, "Timer operation failed.");
  }
}
