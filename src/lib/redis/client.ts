import { Redis as UpstashRedis } from "@upstash/redis";
import IORedis from "ioredis";
import { getRedisConfig, type RedisProvider } from "./config";
import { incrementTelemetry, logEvent } from "@/lib/observability/logger";

export interface RedisClientAdapter {
  readonly provider: RedisProvider;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<boolean>;
  del(...keys: string[]): Promise<number>;
  setNxPx(key: string, value: string, ttlMs: number): Promise<boolean>;
  eval(script: string, keys: string[], args: Array<string | number>): Promise<unknown>;
  scanDeleteByPrefix(prefix: string): Promise<number>;
  ping(): Promise<boolean>;
}

const globalForRedis = globalThis as unknown as {
  kamishRedisAdapter?: RedisClientAdapter;
  kamishRedisTestAdapter?: RedisClientAdapter | null;
};

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`Redis ${label} timeout after ${ms}ms`)), ms);
    }),
  ]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function createUpstashAdapter(url: string, token: string, timeoutMs: number): RedisClientAdapter {
  const client = new UpstashRedis({ url, token });

  return {
    provider: "upstash",
    async get(key) {
      const val = await withTimeout(client.get<unknown>(key), timeoutMs, "get");
      if (val === null || val === undefined) return null;
      return typeof val === "string" ? val : JSON.stringify(val);
    },
    async set(key, value, ttlSeconds) {
      if (ttlSeconds && ttlSeconds > 0) {
        await withTimeout(client.set(key, value, { ex: Math.ceil(ttlSeconds) }), timeoutMs, "set");
      } else {
        await withTimeout(client.set(key, value), timeoutMs, "set");
      }
      return true;
    },
    async del(...keys) {
      if (keys.length === 0) return 0;
      return await withTimeout(client.del(...keys), timeoutMs, "del");
    },
    async setNxPx(key, value, ttlMs) {
      const res = await withTimeout(
        client.set(key, value, { nx: true, px: Math.max(50, Math.ceil(ttlMs)) }),
        timeoutMs,
        "setNxPx"
      );
      return res === "OK";
    },
    async eval(script, keys, args) {
      return await withTimeout(client.eval(script, keys, args), timeoutMs, "eval");
    },
    async scanDeleteByPrefix(prefix) {
      let cursor = "0";
      let deleted = 0;
      let iterations = 0;
      do {
        const [nextCursor, keys] = (await withTimeout(
          client.scan(cursor, { match: `${prefix}*`, count: 100 }),
          timeoutMs,
          "scan"
        )) as [string | number, string[]];
        cursor = String(nextCursor);
        if (keys.length > 0) {
          deleted += await this.del(...keys);
        }
        iterations++;
      } while (cursor !== "0" && iterations < 50);
      return deleted;
    },
    async ping() {
      const pong = await withTimeout(client.ping(), timeoutMs, "ping");
      return pong === "PONG";
    },
  };
}

function createIORedisAdapter(
  url: string,
  connectTimeoutMs: number,
  commandTimeoutMs: number
): RedisClientAdapter {
  const client = new IORedis(url, {
    lazyConnect: true,
    connectTimeout: connectTimeoutMs,
    commandTimeout: commandTimeoutMs,
    maxRetriesPerRequest: 1,
    enableReadyCheck: true,
  });

  client.on("error", (err) => {
    incrementTelemetry("cacheErrors");
    logEvent("warn", "redis.connection_error", { message: err.message });
  });

  async function ensureConnected() {
    if (client.status === "wait" || client.status === "close" || client.status === "end") {
      await withTimeout(client.connect(), connectTimeoutMs, "connect");
    }
  }

  return {
    provider: "ioredis",
    async get(key) {
      await ensureConnected();
      return await client.get(key);
    },
    async set(key, value, ttlSeconds) {
      await ensureConnected();
      if (ttlSeconds && ttlSeconds > 0) {
        await client.set(key, value, "EX", Math.ceil(ttlSeconds));
      } else {
        await client.set(key, value);
      }
      return true;
    },
    async del(...keys) {
      if (keys.length === 0) return 0;
      await ensureConnected();
      return await client.del(...keys);
    },
    async setNxPx(key, value, ttlMs) {
      await ensureConnected();
      const res = await client.set(key, value, "PX", Math.max(50, Math.ceil(ttlMs)), "NX");
      return res === "OK";
    },
    async eval(script, keys, args) {
      await ensureConnected();
      return await client.eval(script, keys.length, ...keys, ...args);
    },
    async scanDeleteByPrefix(prefix) {
      await ensureConnected();
      let cursor = "0";
      let deleted = 0;
      let iterations = 0;
      do {
        const [nextCursor, keys] = await client.scan(cursor, "MATCH", `${prefix}*`, "COUNT", 100);
        cursor = nextCursor;
        if (keys.length > 0) {
          deleted += await client.del(...keys);
        }
        iterations++;
      } while (cursor !== "0" && iterations < 50);
      return deleted;
    },
    async ping() {
      await ensureConnected();
      const res = await withTimeout(client.ping(), commandTimeoutMs, "ping");
      return res === "PONG";
    },
  };
}

export function getRedisClient(): RedisClientAdapter | null {
  if (typeof window !== "undefined") {
    return null;
  }

  if (globalForRedis.kamishRedisTestAdapter !== undefined) {
    return globalForRedis.kamishRedisTestAdapter;
  }

  if (globalForRedis.kamishRedisAdapter) {
    return globalForRedis.kamishRedisAdapter;
  }

  const cfg = getRedisConfig();
  if (!cfg.enabled) {
    return null;
  }

  const adapter =
    cfg.provider === "upstash"
      ? createUpstashAdapter(cfg.url, cfg.token, cfg.commandTimeoutMs)
      : createIORedisAdapter(cfg.url, cfg.connectTimeoutMs, cfg.commandTimeoutMs);

  globalForRedis.kamishRedisAdapter = adapter;
  return adapter;
}

/** Test-only hook for injecting mock or in-memory Redis adapters in unit tests. */
export function __setRedisClientForTests(adapter: RedisClientAdapter | null | undefined): void {
  if (adapter === undefined) {
    delete globalForRedis.kamishRedisTestAdapter;
  } else {
    globalForRedis.kamishRedisTestAdapter = adapter;
  }
}
