import crypto from "node:crypto";

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface TelemetryCounters {
  cacheHits: number;
  cacheMisses: number;
  cacheErrors: number;
  rateLimitAllowed: number;
  rateLimitBlocked: number;
  aiRequests: number;
  aiFailures: number;
  dbSlowQueries: number;
}

const globalForMetrics = globalThis as unknown as {
  kamishTelemetry?: TelemetryCounters;
};

function getCounters(): TelemetryCounters {
  if (!globalForMetrics.kamishTelemetry) {
    globalForMetrics.kamishTelemetry = {
      cacheHits: 0,
      cacheMisses: 0,
      cacheErrors: 0,
      rateLimitAllowed: 0,
      rateLimitBlocked: 0,
      aiRequests: 0,
      aiFailures: 0,
      dbSlowQueries: 0,
    };
  }
  return globalForMetrics.kamishTelemetry;
}

export function incrementTelemetry(metric: keyof TelemetryCounters, by = 1): void {
  const counters = getCounters();
  counters[metric] += by;
}

export function getTelemetrySnapshot(): TelemetryCounters & { cacheHitRatio: number } {
  const counters = getCounters();
  const totalLookups = counters.cacheHits + counters.cacheMisses;
  const cacheHitRatio =
    totalLookups > 0 ? Math.round((counters.cacheHits / totalLookups) * 1000) / 1000 : 0;
  return { ...counters, cacheHitRatio };
}

const REDACTED_KEYS = new Set([
  "password",
  "token",
  "secret",
  "apiKey",
  "api_key",
  "apiSecret",
  "api_secret",
  "authorization",
  "cookie",
  "databaseUrl",
  "DATABASE_URL",
  "REDIS_TOKEN",
  "GROQ_API_KEY",
  "SUPABASE_SECRET_KEY",
]);

function sanitizeMeta(value: unknown, depth = 0): unknown {
  if (depth > 3) return "[truncated]";
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    return value.length > 260 ? `${value.slice(0, 260)}...` : value;
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.slice(0, 10).map((item) => sanitizeMeta(item, depth + 1));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(k) || /secret|token|password|key|cookie|auth/i.test(k)) {
        out[k] = "[redacted]";
      } else {
        out[k] = sanitizeMeta(v, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}

export function createRequestId(): string {
  return crypto.randomUUID().slice(0, 12);
}

export function logEvent(
  level: LogLevel,
  event: string,
  meta: Record<string, unknown> = {}
): void {
  if (process.env.NODE_ENV === "test" && level !== "error") {
    return;
  }
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(sanitizeMeta(meta) as Record<string, unknown>),
  };
  const line = JSON.stringify(payload);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}
