# KAMISH — Redis Setup & Architecture Guide

KAMISH integrates Redis cleanly through a centralized adapter layer (`src/lib/redis/`) while preserving PostgreSQL (Supabase via Drizzle ORM) as the single source of truth.

## Supported Providers
`src/lib/redis/config.ts` automatically selects the client based on `REDIS_URL`:
1. **Upstash Redis REST (Recommended for Serverless / Vercel):**
   - `REDIS_URL=https://<your-endpoint>.upstash.io`
   - `REDIS_TOKEN=<upstash-rest-token>`
   - Uses `@upstash/redis` over HTTPS REST with `commandTimeoutMs` guards (`1500ms` default).
2. **Standard Managed / Self-Hosted Redis (`ioredis`):**
   - `REDIS_URL=redis://:<password>@<host>:6379` (or `rediss://` for TLS)
   - `REDIS_TOKEN` optional/ignored when credentials are in the URL.
3. **Graceful Degraded Mode (`REDIS_ENABLED=false` or unconfigured):**
   - Public & private reads transparently fall through to PostgreSQL.
   - Rate limiting falls back to a strictly bounded in-memory sliding-window store (10,000-key LRU eviction cap).
   - Set `RATE_LIMIT_FAIL_CLOSED=true` in multi-instance production environments to block high-cost AI/upload mutations (`503`) if Redis is unreachable.

## Modules
- [config.ts](file:///home/chinmoy/Desktop/projects/kamish/src/lib/redis/config.ts) — Environment parsing & provider detection.
- [client.ts](file:///home/chinmoy/Desktop/projects/kamish/src/lib/redis/client.ts) — Single global singleton with timeouts & test mock hook (`__setRedisClientForTests`).
- [keys.ts](file:///home/chinmoy/Desktop/projects/kamish/src/lib/redis/keys.ts) — Versioned key builders (`kamish:v1:...`) with SHA-256 hashing for search queries.
- [locks.ts](file:///home/chinmoy/Desktop/projects/kamish/src/lib/redis/locks.ts) — Atomic `SET NX PX` locks + Lua token-checked release.
- [cache.ts](file:///home/chinmoy/Desktop/projects/kamish/src/lib/redis/cache.ts) — `cacheGet`, `cacheSet` (+/-10% jitter), `cacheDelete`, `cacheDeleteByPattern` (cursor `SCAN`), `cacheGetOrSet` (in-process single-flight + distributed stampede lock + SWR), and mutation invalidators.
- [rate-limit.ts](file:///home/chinmoy/Desktop/projects/kamish/src/lib/redis/rate-limit.ts) — Atomic Lua ZSET sliding-window rate limiter returning standard `429` + `Retry-After` / `X-RateLimit-*` headers.
- [health.ts](file:///home/chinmoy/Desktop/projects/kamish/src/lib/redis/health.ts) — Ping latency & health probe wired into `GET /api/health`.
