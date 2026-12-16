import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getRedisClient } from "./client";
import { getRedisConfig } from "./config";
import { RedisKeys } from "./keys";
import { incrementTelemetry, logEvent } from "@/lib/observability/logger";

/**
 * Atomic Lua sliding-window rate limiter on Redis ZSET.
 * Returns [allowed (1|0), currentCount, oldestScoreMs].
 */
const SLIDING_WINDOW_LUA = `
local key = KEYS[1]
local now = tonumber(ARGV[1])
local window_ms = tonumber(ARGV[2])
local limit = tonumber(ARGV[3])
local member = ARGV[4]

redis.call("ZREMRANGEBYSCORE", key, 0, now - window_ms)
local current = redis.call("ZCARD", key)
if current >= limit then
  local oldest = redis.call("ZRANGE", key, 0, 0, "WITHSCORES")
  local oldest_ts = tonumber(oldest[2]) or now
  return { 0, current, oldest_ts }
end
redis.call("ZADD", key, now, member)
redis.call("PEXPIRE", key, window_ms + 1000)
return { 1, current + 1, now }
`;

export type RateLimitScope =
  | "ai_chat"
  | "ai_workspace"
  | "search"
  | "media_upload"
  | "revision_review"
  | "onboarding_generate"
  | "write_mutation"
  | "auth";

export interface RateLimitPolicy {
  limit: number;
  windowSeconds: number;
  highRiskFailClosed?: boolean;
}

export const RATE_LIMIT_POLICIES: Record<RateLimitScope, RateLimitPolicy> = {
  ai_chat: { limit: 25, windowSeconds: 600, highRiskFailClosed: true },
  ai_workspace: { limit: 20, windowSeconds: 600, highRiskFailClosed: true },
  search: { limit: 60, windowSeconds: 60 },
  media_upload: { limit: 6, windowSeconds: 600, highRiskFailClosed: true },
  revision_review: { limit: 60, windowSeconds: 300 },
  onboarding_generate: { limit: 12, windowSeconds: 600 },
  write_mutation: { limit: 90, windowSeconds: 60 },
  auth: { limit: 15, windowSeconds: 300, highRiskFailClosed: true },
};

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  retryAfterSeconds: number;
  mode: "redis" | "memory-fallback" | "fail-closed";
}

// Bounded in-memory fallback sliding window (max 10k tracked keys to avoid memory leaks)
const MAX_FALLBACK_KEYS = 10_000;
const globalForRateLimit = globalThis as unknown as {
  kamishRateLimitFallback?: Map<string, number[]>;
};

function getFallbackStore(): Map<string, number[]> {
  if (!globalForRateLimit.kamishRateLimitFallback) {
    globalForRateLimit.kamishRateLimitFallback = new Map();
  }
  return globalForRateLimit.kamishRateLimitFallback;
}

function checkInMemoryFallback(
  key: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const store = getFallbackStore();
  const now = Date.now();
  const cutoff = now - windowMs;

  if (store.size >= MAX_FALLBACK_KEYS && !store.has(key)) {
    // Evict oldest 10% entries to bound memory strictly
    const keysToDelete = Array.from(store.keys()).slice(0, 1000);
    for (const k of keysToDelete) store.delete(k);
  }

  const timestamps = (store.get(key) ?? []).filter((ts) => ts > cutoff);
  if (timestamps.length >= limit) {
    const oldest = timestamps[0] ?? now;
    const resetAtMs = oldest + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - now) / 1000));
    store.set(key, timestamps);
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAtMs,
      retryAfterSeconds,
      mode: "memory-fallback",
    };
  }

  timestamps.push(now);
  store.set(key, timestamps);
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - timestamps.length),
    resetAtMs: now + windowMs,
    retryAfterSeconds: 0,
    mode: "memory-fallback",
  };
}

export async function checkRateLimit(
  scope: RateLimitScope,
  identifier: string,
  overridePolicy?: Partial<RateLimitPolicy>
): Promise<RateLimitResult> {
  const base = RATE_LIMIT_POLICIES[scope];
  const policy: RateLimitPolicy = { ...base, ...overridePolicy };
  const windowMs = policy.windowSeconds * 1000;
  const key = RedisKeys.rateLimit(scope, identifier);
  const client = getRedisClient();

  if (client) {
    const now = Date.now();
    const member = `${now}:${crypto.randomUUID().slice(0, 8)}`;
    try {
      const raw = (await client.eval(
        SLIDING_WINDOW_LUA,
        [key],
        [now, windowMs, policy.limit, member]
      )) as [number, number, number] | null;

      if (Array.isArray(raw) && raw.length >= 3) {
        const allowed = Number(raw[0]) === 1;
        const count = Number(raw[1]);
        const oldestTs = Number(raw[2]) || now;
        const resetAtMs = allowed ? now + windowMs : oldestTs + windowMs;
        const retryAfterSeconds = allowed
          ? 0
          : Math.max(1, Math.ceil((resetAtMs - now) / 1000));

        incrementTelemetry(allowed ? "rateLimitAllowed" : "rateLimitBlocked");
        if (!allowed) {
          logEvent("warn", "security.rate_limit_blocked", { scope, mode: "redis" });
        }

        return {
          allowed,
          limit: policy.limit,
          remaining: allowed ? Math.max(0, policy.limit - count) : 0,
          resetAtMs,
          retryAfterSeconds,
          mode: "redis",
        };
      }
    } catch (err) {
      incrementTelemetry("cacheErrors");
      logEvent("warn", "redis.rate_limit_error", {
        scope,
        message: err instanceof Error ? err.message : "unknown",
      });
    }
  }

  const cfg = getRedisConfig();
  if (cfg.failClosedStrict && policy.highRiskFailClosed) {
    incrementTelemetry("rateLimitBlocked");
    logEvent("error", "security.rate_limit_fail_closed", { scope });
    return {
      allowed: false,
      limit: policy.limit,
      remaining: 0,
      resetAtMs: Date.now() + 60_000,
      retryAfterSeconds: 60,
      mode: "fail-closed",
    };
  }

  const fallback = checkInMemoryFallback(key, policy.limit, windowMs);
  incrementTelemetry(fallback.allowed ? "rateLimitAllowed" : "rateLimitBlocked");
  if (!fallback.allowed) {
    logEvent("warn", "security.rate_limit_blocked", { scope, mode: "memory-fallback" });
  }
  return fallback;
}

export function applyRateLimitHeaders(res: NextResponse, result: RateLimitResult): NextResponse {
  res.headers.set("X-RateLimit-Limit", String(result.limit));
  res.headers.set("X-RateLimit-Remaining", String(result.remaining));
  res.headers.set("X-RateLimit-Reset", String(Math.ceil(result.resetAtMs / 1000)));
  if (!result.allowed) {
    res.headers.set("Retry-After", String(result.retryAfterSeconds));
  }
  return res;
}

export function rateLimitExceededResponse(
  result: RateLimitResult,
  message = "Too many requests. Please slow down and try again shortly."
): NextResponse {
  const res = NextResponse.json(
    {
      error:
        result.mode === "fail-closed"
          ? "Rate-limit verification temporarily unavailable. Please retry in a moment."
          : message,
      retryAfterSeconds: result.retryAfterSeconds,
    },
    { status: result.mode === "fail-closed" ? 503 : 429 }
  );
  return applyRateLimitHeaders(res, result);
}
