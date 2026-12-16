# KAMISH — Observability, Telemetry & Error Handling

## 1. Structured JSON Logging ([logger.ts](file:///home/chinmoy/Desktop/projects/kamish/src/lib/observability/logger.ts))
- Emits single-line JSON records (`ts`, `level`, `event`, metadata) with automatic key redaction (`password`, `token`, `secret`, `apiKey`, `cookie`, `DATABASE_URL`, `GROQ_API_KEY`, `REDIS_TOKEN`, etc.) and string truncation (`260` chars max).
- Generates `requestId` correlation IDs (`12`-char UUID slice) across API requests via `requireApiContext()`.
- Tracks in-process operational counters: `cacheHits`, `cacheMisses`, `cacheHitRatio`, `cacheErrors`, `rateLimitAllowed`, `rateLimitBlocked`, `aiRequests`, `aiFailures`, and `dbSlowQueries`.

## 2. Health Endpoint (`GET /api/health`)
- Checks live PostgreSQL (`SELECT 1` latency), Redis (`ping()` latency & active provider), and exposes sanitized telemetry counters.
- Returns HTTP `200` when PostgreSQL is healthy (`"ok"` or `"degraded"` if Redis is configured but failing ping) and HTTP `503` (`"unhealthy"`) if PostgreSQL is unreachable.

## 3. Core Web Vitals Beacon (`WebVitalsReporter` + `POST /api/vitals`)
- Uses `next/web-vitals` (`useReportWebVitals`) in `src/app/layout.tsx` to stream `LCP`, `INP`, `CLS`, `FCP`, and `TTFB` via `navigator.sendBeacon` without blocking main-thread rendering.
- Rate-limited (`60/min` per IP) and origin-checked (`assertSameOrigin`) at `POST /api/vitals`.

## 4. Resilience & Error Boundaries
- Workspace route-level error boundary ([error.tsx](file:///home/chinmoy/Desktop/projects/kamish/src/app/(workspace)/error.tsx)) displays a safe recovery screen with `reset()` retry and Home fallback.
- API error formatter (`serverErrorResponse`) hides PostgreSQL/Drizzle/Groq internal messages while logging full context on the server with `requestId`.
