import { getRedisClient } from "./client";
import { getRedisConfig, type RedisProvider } from "./config";
import { getTelemetrySnapshot } from "@/lib/observability/logger";

export interface RedisHealthReport {
  configured: boolean;
  enabled: boolean;
  provider: RedisProvider;
  healthy: boolean;
  latencyMs: number | null;
  telemetry: ReturnType<typeof getTelemetrySnapshot>;
}

export async function checkRedisHealth(): Promise<RedisHealthReport> {
  const cfg = getRedisConfig();
  const telemetry = getTelemetrySnapshot();

  if (!cfg.enabled) {
    return {
      configured: Boolean(cfg.url),
      enabled: false,
      provider: cfg.provider,
      healthy: false,
      latencyMs: null,
      telemetry,
    };
  }

  const client = getRedisClient();
  if (!client) {
    return {
      configured: false,
      enabled: false,
      provider: "disabled",
      healthy: false,
      latencyMs: null,
      telemetry,
    };
  }

  const startedAt = performance.now();
  try {
    const ok = await client.ping();
    return {
      configured: true,
      enabled: true,
      provider: client.provider,
      healthy: ok,
      latencyMs: Math.round(performance.now() - startedAt),
      telemetry: getTelemetrySnapshot(),
    };
  } catch {
    return {
      configured: true,
      enabled: true,
      provider: client.provider,
      healthy: false,
      latencyMs: Math.round(performance.now() - startedAt),
      telemetry: getTelemetrySnapshot(),
    };
  }
}
