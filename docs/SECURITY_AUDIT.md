# KAMISH — Application Security Audit (`Phase 1`)

**Date:** 2026-12-16  
**Scope:** Auth, RLS, input validation, API authorization, rate limits, CSRF, HTTP headers/CSP, XSS/URL handling, uploads, secrets, and Groq AI safety.

---

## Executive Summary of Findings

| Severity | Area | Verified Issue & Location | Planned Remediation |
| :--- | :--- | :--- | :--- |
| **Critical** | **AI Rate Limit Bypass** | `src/server/services/ai.ts:10-27` counts `ai_messages` rows inserted *only* by `POST /api/ai/chat`. All 6 actions in `POST /api/ai/workspace` call `enforceAiRateLimit(userId)` without inserting rows into `ai_messages`, allowing unlimited Groq calls. | Move all AI endpoints onto atomic Redis sliding-window rate limiter (`kamish:ratelimit:{userId}:{bucket}`) keyed by action weight + IP fallback, independent of `ai_messages`. |
| **High** | **RLS Privilege Escalation** | `drizzle/rls-policies.sql:54-96` grants `FOR ALL` to `authenticated` on `xp_transactions`, `user_levels`, `user_achievements`, `user_daily_challenges`, and `task_history`. Any Supabase client JWT could forge XP/levels/achievements directly via Data API. | Restrict progression/audit tables to `FOR SELECT` only for `authenticated` (`service_role`/Drizzle server writes only) + add parent-ownership FK checks in new RLS migration. |
| **High** | **Missing Security Headers & CSP** | `next.config.ts` & `src/middleware.ts` emit zero security headers (`CSP`, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `HSTS`, `Permissions-Policy`). | Configure strict response headers in `next.config.ts` & `middleware.ts` allowing only `'self'`, Supabase HTTPS/WSS, Cloudinary (`res.cloudinary.com`), and `'wasm-unsafe-eval'` for `/rive/rive.wasm`. |
| **High** | **Open Redirects & Host Header Trust** | `src/app/auth/callback/route.ts:7`, `login/page.tsx:28`, `signup/page.tsx:29` allow `//evil.com` or `/\evil.com`; `src/middleware.ts:71-84` trusts raw `host`/`x-forwarded-host` without allowlist. | Add shared `sanitizeRedirectPath()` rejecting `//` & `/\`; validate forwarded hosts against allowed origin list (`NEXT_PUBLIC_APP_URL` / `VERCEL_URL` / loopback dev). |
| **High** | **Stored `javascript:` / External URL Risk** | `src/lib/validations/kamish.ts:62` (`SavedItemToggleSchema.href`) & `ProjectProgressPatchSchema.repoUrl` (`:81`) allow `javascript:` / arbitrary URIs stored in DB and rendered as `<Link href={item.href}>` in `saved/page.tsx:50`. | Enforce internal path rules (`/^\/(?!\/)/`) for saved links, `https?://` strict URL validation for `repoUrl`, and `sanitizeInternalHref()` in UI renderers (`assistant-client`, `saved`, `SearchExpand`). |
| **High** | **Groq Prompt Injection & Unbounded Transcript** | `src/server/services/ai.ts:112-554` interpolates raw `targetRole`, `contextSlug`, `submittedAnswer`, and unbounded mock interview transcripts directly into prompts (`evaluateQuestionAttempt`, `runMockInterviewStep` affect XP). | Wrap untrusted inputs in XML boundary delimiters (`<user_input>...</user_input>`) with system anti-override rules, cap total prompt/transcript window tokens, and validate output links cleanly. |
| **Medium** | **Missing Parent Ownership Checks in FKs** | `createPracticeRecord` (`productivity.ts:224`), `startOrResumeTimerSession` (`:335`), and `upsertSprintNote` (`plans.ts:641-670`) insert `planId` / `taskId` without verifying ownership on `studyPlans` / `studyTasks`. | Explicitly verify `(id, userId)` (and `planId` for notes/tasks) before inserting/updating child rows inside transactions. |
| **Medium** | **No Origin / CSRF Validation on Mutations** | `POST`/`PATCH`/`DELETE` routes parse JSON/multipart without validating `Origin`/`Referer` vs `Host` or `Content-Type: application/json`. | Enforce trusted same-origin verification middleware (`assertSameOrigin`) on all state-changing `/api/*` requests (`POST`, `PUT`, `PATCH`, `DELETE`). |
| **Medium** | **Upload MIME Spoofing & Storage Orphan Leak** | `src/app/api/profile/media/route.ts:63` checks only client `file.type`; repeated uploads create orphan Cloudinary objects without cleanup. | Inspect binary **magic bytes** (`JPEG`, `PNG`, `WebP`, `GIF` signatures) on the uploaded buffer + enforce per-user Redis rate limit (`5 req / 10 min`). |
| **Medium** | **Unbounded Zod Arrays / Query Params** | `orderedTaskIds` (`days/[dayId]/reorder`), `subjects`/`excludedTopicIds` (`SaveDraftSchema`), `commonPointers` (`SprintNoteUpsertSchema`), and `/api/search?q=` have no `.max()` bounds. | Enforce strict Zod `.max()` caps (`q` max 80 chars, `orderedTaskIds` max 100, draft/notes arrays capped) and reject oversized request bodies (`Content-Length` guard). |
| **Medium** | **Error & Config Disclosure** | `src/lib/api/response.ts:48-56` returns raw `error.message` (SQL/Drizzle/Groq internals) to clients; `api/profile/media` & `response.ts:28` leak env var names (`DATABASE_URL`, `CLOUDINARY_*`). | Return safe generic client messages for 500/upstream/DB errors while logging detailed `{ requestId, userId, code, message }` exclusively on the server. |
| **Low** | **XP Review Farming** | `POST /api/revision` inserts `flashcard_reviews` and awards +12 XP on every request without cooldown/rate limit. | Rate limit `/api/revision` via Redis + ensure daily cap / single-award-per-review cooldown window per card. |

---

## Verified Strengths Already Present
- **Zero `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function`** across the entire `src/` tree.
- **No hardcoded credentials or committed `.env*` secrets** (`git grep` confirms clean history; secrets exist only in gitignored `.env.local`).
- **Drizzle ORM parameterized bindings** protect against SQL injection everywhere (except unvalidated long `ILIKE` query strings which will be bounded & escaped cleanly).
