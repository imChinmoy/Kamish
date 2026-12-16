import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { hasConfiguredDatabaseUrl } from "@/lib/db";
import { assertSameOrigin } from "@/lib/security";
import {
  checkRateLimit,
  rateLimitExceededResponse,
  type RateLimitScope,
} from "@/lib/redis";
import { createRequestId, logEvent } from "@/lib/observability/logger";
import type { User } from "@supabase/supabase-js";
import type { ZodError } from "zod";

export async function requireApiContext(options?: {
  request?: Request;
  rateLimitScope?: RateLimitScope;
  maxBodyBytes?: number;
}): Promise<
  | { ok: true; user: User; requestId: string }
  | { ok: false; response: NextResponse }
> {
  const requestId = createRequestId();

  if (options?.request) {
    const originCheck = assertSameOrigin(options.request);
    if (!originCheck.ok) {
      logEvent("warn", "security.origin_rejected", {
        requestId,
        reason: originCheck.reason,
      });
      return {
        ok: false,
        response: NextResponse.json(
          { error: "Cross-origin request rejected." },
          { status: 403 }
        ),
      };
    }

    if (options.maxBodyBytes) {
      const contentLength = Number(options.request.headers.get("content-length") ?? 0);
      if (Number.isFinite(contentLength) && contentLength > options.maxBodyBytes) {
        return {
          ok: false,
          response: NextResponse.json(
            { error: "Request payload exceeds maximum allowed size." },
            { status: 413 }
          ),
        };
      }
    }
  }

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
    logEvent("error", "db.unconfigured", { requestId });
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: "Service database is temporarily unavailable.",
        },
        { status: 503 }
      ),
    };
  }

  if (options?.rateLimitScope) {
    const rl = await checkRateLimit(options.rateLimitScope, user.id);
    if (!rl.allowed) {
      return {
        ok: false,
        response: rateLimitExceededResponse(rl),
      };
    }
  }

  return { ok: true, user, requestId };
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

const SAFE_CLIENT_PATTERNS = [
  /not found/i,
  /access denied/i,
  /forbidden/i,
  /unauthorized/i,
  /rate limit/i,
  /too many requests/i,
  /already completed/i,
  /invalid /i,
  /must be/i,
  /exceeds/i,
  /not configured/i,
  /cannot be empty/i,
];

export function serverErrorResponse(
  error: unknown,
  fallback = "Operation failed.",
  requestId?: string
) {
  const rawMessage = error instanceof Error ? error.message : fallback;
  const isSafeMessage = SAFE_CLIENT_PATTERNS.some((p) => p.test(rawMessage));
  const status = /forbidden|unauthorized|access denied/i.test(rawMessage)
    ? 403
    : /not found/i.test(rawMessage)
      ? 404
      : /rate limit|too many/i.test(rawMessage)
        ? 429
        : error instanceof SyntaxError
          ? 400
          : isSafeMessage
            ? 400
            : 500;

  logEvent("error", "api.error", {
    requestId: requestId ?? createRequestId(),
    status,
    errorName: error instanceof Error ? error.name : typeof error,
    message: rawMessage,
  });

  const clientMessage =
    error instanceof SyntaxError
      ? "Malformed JSON payload."
      : isSafeMessage
        ? rawMessage
        : fallback;

  return NextResponse.json(
    requestId ? { error: clientMessage, requestId } : { error: clientMessage },
    { status }
  );
}
