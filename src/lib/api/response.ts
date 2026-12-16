import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { hasConfiguredDatabaseUrl } from "@/lib/db";
import type { User } from "@supabase/supabase-js";
import type { ZodError } from "zod";

export async function requireApiContext(): Promise<
  | { ok: true; user: User }
  | { ok: false; response: NextResponse }
> {
  const user = await getAuthenticatedUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  if (!hasConfiguredDatabaseUrl()) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Database password not configured yet. Update DATABASE_URL and DIRECT_URL in .env.local.",
        },
        { status: 503 }
      ),
    };
  }

  return { ok: true, user };
}

export function validationErrorResponse(error: ZodError) {
  return NextResponse.json(
    {
      error: error.issues[0]?.message ?? "Invalid request payload.",
      issues: error.issues,
    },
    { status: 400 }
  );
}

export function serverErrorResponse(error: unknown, fallback = "Operation failed.") {
  const message = error instanceof Error ? error.message : fallback;
  const status = /forbidden|unauthorized|access denied/i.test(message)
    ? 403
    : /not found/i.test(message)
      ? 404
      : 400;
  return NextResponse.json({ error: message }, { status });
}
