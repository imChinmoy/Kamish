# Technical Decisions Log

## ADR-001: Database Access & ORM Boundary
- **Decision:** Use **Drizzle ORM** exclusively for all application database queries, transactions, and SQL migrations (`drizzle/`). Use `@supabase/ssr` exclusively for user identity/authentication (`auth.getUser()`, sign up, sign in, password reset, session cookies).
- **Constraint:** Never use Supabase's PostgREST data client (`supabase.from(...)`) for application data, and never introduce Prisma.

## ADR-002: Pure Scheduling & Recovery Engine (`src/engine/`)
- **Decision:** Isolate all scheduling, prioritization, workload balancing, and missed-day recovery logic inside pure TypeScript modules under `src/engine/` with zero React or Drizzle imports.
- **Rationale:** Ensures deterministic, reproducible plan generation, makes edge cases (0-hour rest days, tight deadlines, partial day completions, catch-up shifting) trivial to unit-test with Vitest, and guarantees identical behavior between onboarding preview and actual plan persistence.

## ADR-003: Server-Side Ownership & Input Validation
- **Decision:** All Server Actions and `/api/**` Route Handlers validate inputs via Zod schemas and resolve `userId` strictly from the verified Supabase Auth session (`supabase.auth.getUser()`), never trusting client-supplied `userId`. All mutations spanning multiple tables (plan generation, catch-up rescheduling, plan adjustment, task completion + practice log) execute inside `db.transaction(...)`.

## ADR-004: Workspace Layout Note
- **Observation:** `/home/chinmoy/Desktop/projects/kamish` currently contains `/home/chinmoy/Desktop/projects/kamish/rea` (a clone of the REA repository) and `docs/`.
- **Decision:** Initialize the Next.js application cleanly at the workspace root `/home/chinmoy/Desktop/projects/kamish` (with `src/`, `drizzle/`, `tests/`, `package.json`, `tsconfig.json`, `next.config.ts`) while keeping `rea/` untouched (and excluded from Next.js/TypeScript compilation via `tsconfig.json` `exclude` and `.gitignore` if appropriate, or kept intact alongside). Let's verify `tsconfig.json` excludes `rea/` cleanly.

## ADR-005: Theme & Visual System
- **Decision:** Support both a refined **Light Mode** (warm off-white `#FAFAFA` / `#FFFFFF`, deep charcoal `#111827`, muted slate `#64748B`, cobalt blue `#2563EB` accent) and **Dark Mode** matching Planly's obsidian/charcoal aesthetic (`#0B0D11` / `#13161C`, `#3B82F6` cobalt accent) via `next-themes` / CSS variables.
