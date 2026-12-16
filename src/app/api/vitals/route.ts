import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, getClientIp } from "@/lib/security";
import { checkRateLimit } from "@/lib/redis";
import { logEvent } from "@/lib/observability/logger";

const WebVitalSchema = z.object({
  name: z.enum(["LCP", "INP", "CLS", "FCP", "TTFB"]),
  value: z.number().min(0).max(600_000),
  rating: z.enum(["good", "needs-improvement", "poor"]).optional(),
  path: z.string().max(120).optional(),
});

export async function POST(request: Request) {
  const originCheck = assertSameOrigin(request);
  if (!originCheck.ok) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }

  const rl = await checkRateLimit("search", `vitals:${getClientIp(request)}`, {
    limit: 60,
    windowSeconds: 60,
  });
  if (!rl.allowed) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = WebVitalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    logEvent("info", "perf.web_vital", {
      metric: parsed.data.name,
      value: Math.round(parsed.data.value * 100) / 100,
      rating: parsed.data.rating ?? "unknown",
      path: parsed.data.path ?? "/",
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
