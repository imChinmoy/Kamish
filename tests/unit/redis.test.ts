import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  __setRedisClientForTests,
  acquireLock,
  cacheDelete,
  cacheDeleteByPattern,
  cacheGet,
  cacheGetOrSet,
  cacheSet,
  checkRateLimit,
  invalidateUserOverviewCaches,
  rateLimitExceededResponse,
  RedisKeys,
  withDistributedLock,
  type RedisClientAdapter,
} from "@/lib/redis";

function createInMemoryRedisMock(): RedisClientAdapter & {
  store: Map<string, string>;
  evalLog: string[];
} {
  const store = new Map<string, string>();
  const zsets = new Map<string, Array<{ score: number; member: string }>>();
  const evalLog: string[] = [];

  return {
    provider: "upstash",
    store,
    evalLog,
    async get(key) {
      return store.get(key) ?? null;
    },
    async set(key, value) {
      store.set(key, value);
      return true;
    },
    async del(...keys) {
      let n = 0;
      for (const k of keys) {
        if (store.delete(k)) n++;
        if (zsets.delete(k)) n++;
      }
      return n;
    },
    async setNxPx(key, value) {
      if (store.has(key)) return false;
      store.set(key, value);
      return true;
    },
    async eval(script, keys, args) {
      evalLog.push(keys[0]);
      if (script.includes("ZREMRANGEBYSCORE")) {
        const key = keys[0];
        const now = Number(args[0]);
        const windowMs = Number(args[1]);
        const limit = Number(args[2]);
        const member = String(args[3]);
        const list = (zsets.get(key) ?? []).filter((e) => e.score > now - windowMs);
        if (list.length >= limit) {
          zsets.set(key, list);
          return [0, list.length, list[0]?.score ?? now];
        }
        list.push({ score: now, member });
        zsets.set(key, list);
        return [1, list.length, now];
      }
      if (script.includes('redis.call("GET"')) {
        if (store.get(keys[0]) === String(args[0])) {
          store.delete(keys[0]);
          return 1;
        }
        return 0;
      }
      return 0;
    },
    async scanDeleteByPrefix(prefix) {
      let n = 0;
      for (const k of Array.from(store.keys())) {
        if (k.startsWith(prefix)) {
          store.delete(k);
          n++;
        }
      }
      return n;
    },
    async ping() {
      return true;
    },
  };
}

describe("Redis cache, stampede protection, locks & rate limiting", () => {
  let mockRedis: ReturnType<typeof createInMemoryRedisMock>;

  beforeEach(() => {
    mockRedis = createInMemoryRedisMock();
    __setRedisClientForTests(mockRedis);
    delete process.env.RATE_LIMIT_FAIL_CLOSED;
  });

  afterEach(() => {
    __setRedisClientForTests(undefined);
    delete process.env.RATE_LIMIT_FAIL_CLOSED;
  });

  it("hashes search identifiers instead of storing raw query strings in keys", () => {
    const key = RedisKeys.searchCatalog("  Dynamic Programming  ");
    expect(key).toMatch(/^kamish:v1:search:[a-f0-9]{20}$/);
    expect(key).not.toContain("Dynamic");
  });

  it("reads, writes, and invalidates user-scoped keys without affecting other users", async () => {
    await cacheSet(RedisKeys.userHome("user-a"), { xp: 120 }, 90, { jitter: false });
    await cacheSet(RedisKeys.userHome("user-b"), { xp: 450 }, 90, { jitter: false });
    expect(await cacheGet<{ xp: number }>(RedisKeys.userHome("user-a"))).toEqual({ xp: 120 });

    await invalidateUserOverviewCaches("user-a");
    expect(await cacheGet(RedisKeys.userHome("user-a"))).toBeNull();
    expect(await cacheGet<{ xp: number }>(RedisKeys.userHome("user-b"))).toEqual({ xp: 450 });

    await cacheSet(RedisKeys.roadmapDetail("frontend"), { nodes: 4 }, 60);
    await cacheSet(RedisKeys.roadmapDetail("backend"), { nodes: 5 }, 60);
    const deleted = await cacheDeleteByPattern("kamish:v1:roadmap:");
    expect(deleted).toBe(2);
    await cacheDelete(RedisKeys.userHome("user-b"));
  });

  it("coalesces concurrent cache misses (stampede protection)", async () => {
    const fetcher = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 25));
      return { computed: 42 };
    });

    const results = await Promise.all([
      cacheGetOrSet("kamish:v1:test:stampede", 60, fetcher),
      cacheGetOrSet("kamish:v1:test:stampede", 60, fetcher),
      cacheGetOrSet("kamish:v1:test:stampede", 60, fetcher),
    ]);

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(results).toEqual([{ computed: 42 }, { computed: 42 }, { computed: 42 }]);
  });

  it("enforces sliding-window rate limit and returns HTTP 429 with Retry-After", async () => {
    const r1 = await checkRateLimit("search", "test-user-rl", { limit: 2, windowSeconds: 60 });
    const r2 = await checkRateLimit("search", "test-user-rl", { limit: 2, windowSeconds: 60 });
    const r3 = await checkRateLimit("search", "test-user-rl", { limit: 2, windowSeconds: 60 });

    expect(r1.allowed).toBe(true);
    expect(r1.mode).toBe("redis");
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    const resp = rateLimitExceededResponse(r3);
    expect(resp.status).toBe(429);
    expect(resp.headers.get("Retry-After")).toBeTruthy();
  });

  it("acquires and atomically releases distributed locks", async () => {
    const lock = await acquireLock("job:123", 3000);
    expect(lock).not.toBeNull();
    const blocked = await acquireLock("job:123", 3000);
    expect(blocked).toBeNull();
    await lock!.release();

    const out = await withDistributedLock("job:123", 3000, async () => "ok");
    expect(out).toBe("ok");
  });

  it("degrades gracefully when Redis is unavailable and respects strict fail-closed flag", async () => {
    __setRedisClientForTests(null);

    const val = await cacheGetOrSet("kamish:v1:fallback", 60, async () => "postgres-truth");
    expect(val).toBe("postgres-truth");

    const rlFallback = await checkRateLimit("search", "guest-fallback", {
      limit: 5,
      windowSeconds: 60,
    });
    expect(rlFallback.allowed).toBe(true);
    expect(rlFallback.mode).toBe("memory-fallback");

    process.env.RATE_LIMIT_FAIL_CLOSED = "true";
    const rlStrict = await checkRateLimit("ai_workspace", "strict-user");
    expect(rlStrict.allowed).toBe(false);
    expect(rlStrict.mode).toBe("fail-closed");
    expect(rateLimitExceededResponse(rlStrict).status).toBe(503);
  });
});
