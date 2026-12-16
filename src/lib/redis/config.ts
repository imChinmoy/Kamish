export type RedisProvider = "upstash" | "ioredis" | "disabled";

export interface RedisConfig {
  enabled: boolean;
  provider: RedisProvider;
  url: string;
  token: string;
  connectTimeoutMs: number;
  commandTimeoutMs: number;
  failClosedStrict: boolean;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export function getRedisConfig(): RedisConfig {
  if (typeof window !== "undefined") {
    throw new Error("Redis configuration is server-only and cannot be accessed in the browser.");
  }

  const enabledFlag = (process.env.REDIS_ENABLED ?? "true").trim().toLowerCase();
  const url = process.env.REDIS_URL?.trim() ?? "";
  const token = process.env.REDIS_TOKEN?.trim() ?? "";

  let provider: RedisProvider = "disabled";
  if (enabledFlag !== "false" && url) {
    if (url.startsWith("https://") || url.startsWith("http://")) {
      if (token) provider = "upstash";
    } else if (url.startsWith("redis://") || url.startsWith("rediss://")) {
      provider = "ioredis";
    }
  }

  return {
    enabled: provider !== "disabled",
    provider,
    url,
    token,
    connectTimeoutMs: parsePositiveInt(process.env.REDIS_CONNECT_TIMEOUT_MS, 2000),
    commandTimeoutMs: parsePositiveInt(process.env.REDIS_COMMAND_TIMEOUT_MS, 1500),
    failClosedStrict: process.env.RATE_LIMIT_FAIL_CLOSED === "true",
  };
}
