import { getRedisClient } from "./client";
import { RedisKeys } from "./keys";
import { acquireLock } from "./locks";
import { incrementTelemetry, logEvent } from "@/lib/observability/logger";

const globalForSingleFlight = globalThis as unknown as {
  kamishInFlight?: Map<string, Promise<unknown>>;
};

function getInFlightMap(): Map<string, Promise<unknown>> {
  if (!globalForSingleFlight.kamishInFlight) {
    globalForSingleFlight.kamishInFlight = new Map();
  }
  return globalForSingleFlight.kamishInFlight;
}

interface CacheEnvelope<T> {
  v: 1;
  freshUntil: number;
  data: T;
}

function applyJitter(ttlSeconds: number): number {
  if (ttlSeconds <= 10) return Math.max(1, Math.round(ttlSeconds));
  const jitterFraction = (Math.random() * 0.2 - 0.1) * ttlSeconds; // +/-10%
  return Math.max(1, Math.round(ttlSeconds + jitterFraction));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = getRedisClient();
  if (!client) return null;

  try {
    const raw = await client.get(key);
    if (!raw) {
      incrementTelemetry("cacheMisses");
      return null;
    }
    const parsed = JSON.parse(raw) as CacheEnvelope<T> | T;
    incrementTelemetry("cacheHits");
    if (
      parsed &&
      typeof parsed === "object" &&
      "v" in parsed &&
      "data" in parsed &&
      (parsed as CacheEnvelope<T>).v === 1
    ) {
      return (parsed as CacheEnvelope<T>).data;
    }
    return parsed as T;
  } catch (err) {
    incrementTelemetry("cacheErrors");
    logEvent("warn", "redis.cache_get_failed", {
      key,
      message: err instanceof Error ? err.message : "unknown",
    });
    return null;
  }
}

export async function cacheSet<T>(
  key: string,
  value: T,
  ttlSeconds: number,
  options?: { swrSeconds?: number; jitter?: boolean }
): Promise<boolean> {
  const client = getRedisClient();
  if (!client) return false;

  const baseTtl = options?.jitter === false ? ttlSeconds : applyJitter(ttlSeconds);
  const swr = Math.max(0, options?.swrSeconds ?? 0);
  const envelope: CacheEnvelope<T> = {
    v: 1,
    freshUntil: Date.now() + baseTtl * 1000,
    data: value,
  };

  try {
    return await client.set(key, JSON.stringify(envelope), baseTtl + swr);
  } catch (err) {
    incrementTelemetry("cacheErrors");
    logEvent("warn", "redis.cache_set_failed", {
      key,
      message: err instanceof Error ? err.message : "unknown",
    });
    return false;
  }
}

export async function cacheDelete(...keys: string[]): Promise<number> {
  const client = getRedisClient();
  if (!client || keys.length === 0) return 0;

  try {
    return await client.del(...keys);
  } catch (err) {
    incrementTelemetry("cacheErrors");
    logEvent("warn", "redis.cache_delete_failed", {
      count: keys.length,
      message: err instanceof Error ? err.message : "unknown",
    });
    return 0;
  }
}

export async function cacheDeleteByPattern(prefix: string): Promise<number> {
  const client = getRedisClient();
  if (!client) return 0;

  try {
    return await client.scanDeleteByPrefix(prefix);
  } catch (err) {
    incrementTelemetry("cacheErrors");
    logEvent("warn", "redis.cache_pattern_delete_failed", {
      prefix,
      message: err instanceof Error ? err.message : "unknown",
    });
    return 0;
  }
}

export interface CacheGetOrSetOptions {
  ttlSeconds: number;
  swrSeconds?: number;
  lockTtlMs?: number;
  stampedeProtection?: boolean;
}

/**
 * Cache-aside with in-process single-flight deduplication, optional Redis distributed
 * stampede lock, +/-10% TTL jitter, and optional stale-while-revalidate refresh.
 */
export async function cacheGetOrSet<T>(
  key: string,
  ttlOrOptions: number | CacheGetOrSetOptions,
  fetcher: () => Promise<T>
): Promise<T> {
  const opts: CacheGetOrSetOptions =
    typeof ttlOrOptions === "number" ? { ttlSeconds: ttlOrOptions } : ttlOrOptions;

  const client = getRedisClient();
  const inFlight = getInFlightMap();

  if (client) {
    try {
      const raw = await client.get(key);
      if (raw) {
        const parsed = JSON.parse(raw) as CacheEnvelope<T>;
        if (parsed && parsed.v === 1 && "data" in parsed) {
          incrementTelemetry("cacheHits");
          const isStale = Date.now() > parsed.freshUntil;
          if (isStale && !inFlight.has(key)) {
            // Stale-while-revalidate background refresh (non-blocking)
            const refresh = (async () => {
              const lock = await acquireLock(`refresh:${key}`, opts.lockTtlMs ?? 4000);
              if (!lock) return;
              try {
                const fresh = await fetcher();
                await cacheSet(key, fresh, opts.ttlSeconds, { swrSeconds: opts.swrSeconds });
              } finally {
                await lock.release();
              }
            })()
              .catch(() => {})
              .finally(() => {
                inFlight.delete(key);
              });
            inFlight.set(key, refresh);
          }
          return parsed.data;
        }
      }
      incrementTelemetry("cacheMisses");
    } catch (err) {
      incrementTelemetry("cacheErrors");
      logEvent("warn", "redis.cache_read_error", {
        key,
        message: err instanceof Error ? err.message : "unknown",
      });
    }
  }

  // In-process single-flight coalescing
  const existingPromise = inFlight.get(key) as Promise<T> | undefined;
  if (existingPromise) {
    return await existingPromise;
  }

  const workPromise = (async () => {
    const useLock = client !== null && (opts.stampedeProtection ?? true);
    if (!useLock) {
      const value = await fetcher();
      await cacheSet(key, value, opts.ttlSeconds, { swrSeconds: opts.swrSeconds });
      return value;
    }

    const lock = await acquireLock(`fill:${key}`, opts.lockTtlMs ?? 5000);
    if (!lock) {
      // Another instance is populating the cache; wait briefly and retry cache read once.
      await sleep(120);
      const cachedAfterWait = await cacheGet<T>(key);
      if (cachedAfterWait !== null) {
        return cachedAfterWait;
      }
      const value = await fetcher();
      await cacheSet(key, value, opts.ttlSeconds, { swrSeconds: opts.swrSeconds });
      return value;
    }

    try {
      // Double-check after acquiring lock
      const secondRead = await cacheGet<T>(key);
      if (secondRead !== null) {
        return secondRead;
      }
      const value = await fetcher();
      await cacheSet(key, value, opts.ttlSeconds, { swrSeconds: opts.swrSeconds });
      return value;
    } finally {
      await lock.release();
    }
  })();

  inFlight.set(key, workPromise);
  try {
    return await workPromise;
  } finally {
    inFlight.delete(key);
  }
}

export async function invalidateUserOverviewCaches(
  userId: string,
  includeProgress = true
): Promise<void> {
  const keys = [
    RedisKeys.userHome(userId),
    RedisKeys.userDashboard(userId),
    RedisKeys.userAnalytics(userId),
    RedisKeys.userGrounding(userId),
  ];
  if (includeProgress) {
    keys.push(RedisKeys.userProgress(userId));
  }
  await cacheDelete(...keys);
}

export async function invalidateUserPreferencesCaches(userId: string): Promise<void> {
  await cacheDelete(
    RedisKeys.userPreferences(userId),
    RedisKeys.userProfile(userId),
    RedisKeys.userHome(userId)
  );
}

export async function invalidateCatalogCaches(): Promise<void> {
  await Promise.all([
    cacheDelete(
      RedisKeys.catalogSubjects(),
      RedisKeys.catalogRoadmaps(),
      RedisKeys.catalogExplore(),
      RedisKeys.catalogAchievements()
    ),
    cacheDeleteByPattern("kamish:v1:roadmap:"),
    cacheDeleteByPattern("kamish:v1:search:"),
  ]);
}
