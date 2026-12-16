import crypto from "node:crypto";
import { getRedisClient } from "./client";
import { RedisKeys } from "./keys";
import { incrementTelemetry, logEvent } from "@/lib/observability/logger";

const RELEASE_LOCK_LUA = `
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
else
  return 0
end
`;

export interface AcquiredLock {
  key: string;
  token: string;
  release: () => Promise<void>;
}

/**
 * Acquires a short-lived distributed lock using atomic SET NX PX.
 * Never throws when Redis is degraded; returns null if already locked or Redis unavailable.
 */
export async function acquireLock(
  resource: string,
  ttlMs = 5000
): Promise<AcquiredLock | null> {
  const client = getRedisClient();
  if (!client) return null;

  const key = RedisKeys.lock(resource);
  const token = crypto.randomUUID();
  const boundedTtl = Math.min(Math.max(ttlMs, 250), 15_000);

  try {
    const acquired = await client.setNxPx(key, token, boundedTtl);
    if (!acquired) return null;

    return {
      key,
      token,
      async release() {
        try {
          await client.eval(RELEASE_LOCK_LUA, [key], [token]);
        } catch (err) {
          incrementTelemetry("cacheErrors");
          logEvent("warn", "redis.lock_release_failed", {
            key,
            message: err instanceof Error ? err.message : "unknown",
          });
        }
      },
    };
  } catch (err) {
    incrementTelemetry("cacheErrors");
    logEvent("warn", "redis.lock_acquire_failed", {
      key,
      message: err instanceof Error ? err.message : "unknown",
    });
    return null;
  }
}

export async function withDistributedLock<T>(
  resource: string,
  ttlMs: number,
  fn: () => Promise<T>,
  options?: { runIfRedisUnavailable?: boolean; onLocked?: () => Promise<T> | T }
): Promise<T> {
  const client = getRedisClient();
  if (!client) {
    if (options?.runIfRedisUnavailable ?? true) {
      return await fn();
    }
    throw new Error("Distributed lock unavailable.");
  }

  const lock = await acquireLock(resource, ttlMs);
  if (!lock) {
    if (options?.onLocked) {
      return await options.onLocked();
    }
    return await fn();
  }

  try {
    return await fn();
  } finally {
    await lock.release();
  }
}
