# KAMISH — Redis Caching & Invalidation Strategy (`Phase 1`)

**Date:** 2026-12-16  
**Cache Version Prefix:** `v1` (`CACHE_VERSION = "v1"`)  
**Principle:** PostgreSQL (Supabase via Drizzle) is always the source of truth. Redis caches read-heavy public catalogs, expensive user summaries, and rate-limit/stampede locks, with explicit invalidation on every write mutation and graceful fallback when Redis is unavailable.

---

## 1. Key Namespaces (`src/lib/redis/keys.ts`)

| Namespace / Key Pattern | Owner | Contents | TTL (with +/-10% jitter) | Stampede Protection |
| :--- | :--- | :--- | :--- | :--- |
| `kamish:v1:catalog:subjects` | Public Catalog | All `subjects` + `topics` tree | `1 hour` (`3600s`) | Single-flight lock (`5s`) |
| `kamish:v1:catalog:roadmaps` | Public Catalog | Static `roadmaps` list + topic counts | `30 min` (`1800s`) | Single-flight lock (`5s`) |
| `kamish:v1:roadmap:{slug}` | Public Catalog | Full roadmap detail (`stages`, `modules`, `topics`, `dependencies`) | `30 min` (`1800s`) | Single-flight lock (`5s`) |
| `kamish:v1:catalog:explore` | Public Catalog | Explore summary (`resources`, `projects`, `placement_tracks`) | `30 min` (`1800s`) | Single-flight lock (`5s`) |
| `kamish:v1:catalog:challenges:{date}` | Public Daily | Today's `daily_challenges` definitions | `6 hours` (`21600s`) | Atomic `SET NX EX` lock |
| `kamish:v1:catalog:achievements` | Public Static | Static `achievements` rules table | `1 hour` (`3600s`) | — |
| `kamish:v1:search:{queryHash}` | Public Catalog | Non-user catalog hits (`Roadmap`, `Topic`, `Resource`, `Project`, `Placement`) | `5 min` (`300s`) | — |
| `kamish:v1:user:{userId}:profile` | User Private | Profile metadata (`id`, `fullName`, `avatarUrl`, `bannerUrl`, `onboardingCompleted`) | `10 min` (`600s`) | — |
| `kamish:v1:user:{userId}:preferences` | User Private | `user_preferences` (theme, density, fontScale, motion, study prefs) | `15 min` (`900s`) | — |
| `kamish:v1:user:{userId}:home` | User Private | Personalized Home snapshot (`gamification`, active roadmap, today tasks, weak areas, counts) | `90 sec` (`90s`) | Single-flight lock (`3s`) |
| `kamish:v1:user:{userId}:dashboard` | User Private | Planly dashboard overview (active plan, today tasks, streak, missed count, milestones) | `90 sec` (`90s`) | Single-flight lock (`3s`) |
| `kamish:v1:user:{userId}:progress` | User Private | Gamification snapshot (`level`, `totalXp`, `streak`, `achievements`, `dailyChallenges`) | `90 sec` (`90s`) | — |
| `kamish:v1:user:{userId}:analytics` | User Private | Aggregated analytics metrics & weekly chart series | `2 min` (`120s`) | Single-flight lock (`3s`) |
| `kamish:v1:user:{userId}:grounding` | User AI Context | Compact user grounding string passed into Groq prompts | `2 min` (`120s`) | — |
| `kamish:v1:ratelimit:{scope}:{id}` | Rate Limit | Atomic sliding-window ZSET / counter for API protection | Window (`60s`–`600s`) | Atomic Lua / pipeline |
| `kamish:v1:lock:{resource}` | Distributed Lock | Tokenized `SET NX PX` lock to avoid cache stampedes & duplicate generation | `3s`–`15s` | Ownership token release |

**Strict Privacy Rules:**
- User emails, passwords, search queries in raw form, or Groq API keys are **never** embedded in Redis keys. Search queries are SHA-256 hashed (`queryHash`) and private `savedStudySheets` search matches are queried per-user directly in PostgreSQL, never shared via public search keys.

---

## 2. Explicit Mutation Invalidation Matrix

| Mutation Action | Cache Keys Invalidated (Scoped Strictly to `userId`) |
| :--- | :--- |
| **Update Task Status / Details / Create Task / Reorder / Catch-up / Availability Change / Complete Sprint / Delete Plan / Generate Plan** | `user:{userId}:home`, `user:{userId}:dashboard`, `user:{userId}:analytics`, `user:{userId}:grounding` (+ `user:{userId}:progress` if XP changed) |
| **Start / Pause / Resume / Stop Timer Session** | `user:{userId}:dashboard`, `user:{userId}:analytics`, `user:{userId}:home`, `user:{userId}:progress` |
| **Create Practice Record** | `user:{userId}:home`, `user:{userId}:dashboard`, `user:{userId}:analytics`, `user:{userId}:progress`, `user:{userId}:grounding` |
| **Complete / Update Roadmap Topic** | `user:{userId}:home`, `user:{userId}:progress`, `user:{userId}:grounding` |
| **AI Study Sheet / Question Attempt / Mock Interview / Project Milestone** | `user:{userId}:home`, `user:{userId}:progress`, `user:{userId}:analytics`, `user:{userId}:grounding` |
| **Flashcard Review (`POST /api/revision`)** | `user:{userId}:home`, `user:{userId}:progress` |
| **Update Theme / Settings (`PATCH /api/theme`, `PATCH /api/settings`)** | `user:{userId}:preferences`, `user:{userId}:profile` |
| **Upload / Delete Profile Photo or Banner (`POST`/`DELETE /api/profile/media`)** | `user:{userId}:profile`, `user:{userId}:home` |
| **Bookmark Saved Item (`POST /api/saved`)** | `user:{userId}:home` (if reflected) |
| **Seed Script Run (`db:seed`, `seed-kamish.ts`)** | All `catalog:*` & `roadmap:*` keys |
