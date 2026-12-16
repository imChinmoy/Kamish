import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db, hasConfiguredDatabaseUrl } from "@/lib/db";
import { checkRedisHealth } from "@/lib/redis";
import { getTelemetrySnapshot } from "@/lib/observability/logger";

export const dynamic = "force-dynamic";

export async function GET() {
  const startedAt = performance.now();
  let dbHealthy = false;
  let dbLatencyMs: number | null = null;

  if (hasConfiguredDatabaseUrl()) {
    const dbStart = performance.now();
    try {
      await db.execute(sql`SELECT 1`);
      dbHealthy = true;
      dbLatencyMs = Math.round(performance.now() - dbStart);
    } catch {
      dbHealthy = false;
      dbLatencyMs = Math.round(performance.now() - dbStart);
    }
  }

  const redis = await checkRedisHealth();
  const telemetry = getTelemetrySnapshot();
  const status = dbHealthy ? (redis.enabled && !redis.healthy ? "degraded" : "ok") : "unhealthy";

  return NextResponse.json(
    {
      status,
      timestamp: new Date().toISOString(),
      durationMs: Math.round(performance.now() - startedAt),
      database: {
        configured: hasConfiguredDatabaseUrl(),
        healthy: dbHealthy,
        latencyMs: dbLatencyMs,
      },
      redis: {
        configured: redis.configured,
        enabled: redis.enabled,
        provider: redis.provider,
        healthy: redis.healthy,
        latencyMs: redis.latencyMs,
      },
      telemetry,
    },
    { status: dbHealthy ? 200 : 503 }
  );
}
