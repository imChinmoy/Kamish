# KAMISH — Environment Variables Specification

Keep all secrets strictly in `.env.local` (excluded via `.gitignore`). Never prefix server credentials with `NEXT_PUBLIC_`.

| Variable | Visibility | Required | Purpose |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public (Client & Server) | Yes | Supabase project base URL for Auth & CSP allowlist |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public (Client & Server) | Yes | Supabase anonymous publishable key for SSR/browser Auth |
| `NEXT_PUBLIC_APP_URL` | Public (Optional) | Recommended | Trusted canonical origin (`https://...`) for strict host/CSRF checks |
| `DATABASE_URL` | Server-only | Yes | Supabase PgBouncer transaction pooler URI (port `6543`, `prepare: false`) |
| `DIRECT_URL` | Server-only | Migrations | Direct Postgres session URI (port `5432`) for `drizzle-kit` DDL |
| `SUPABASE_SECRET_KEY` | Server-only | Optional | Administrative Supabase key (never exposed to browser) |
| `GROQ_API_KEY` | Server-only | For AI features | Groq Chat Completions API bearer key |
| `GROQ_MODEL` | Server-only | Optional | Model override (default `openai/gpt-oss-120b`) |
| `CLOUDINARY_CLOUD_NAME` | Server-only | For uploads | Cloudinary cloud identifier for signed media uploads |
| `CLOUDINARY_API_KEY` | Server-only | For uploads | Cloudinary API key for SHA-1 signed uploads |
| `CLOUDINARY_API_SECRET` | Server-only | For uploads | Cloudinary signing secret (never sent to browser) |
| `REDIS_URL` | Server-only | Optional (Prod) | Upstash REST URL (`https://...`) or Redis URI (`redis://` / `rediss://`) |
| `REDIS_TOKEN` | Server-only | Upstash REST | Upstash bearer token (not needed for `redis://` URIs) |
| `REDIS_ENABLED` | Server-only | Optional | `"true"` (default) or `"false"` to disable Redis without removing URL |
| `RATE_LIMIT_FAIL_CLOSED` | Server-only | Optional | Set `"true"` in multi-instance production to fail-closed (`503`) on AI/uploads when Redis is down |
