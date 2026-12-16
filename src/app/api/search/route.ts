import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { hasConfiguredDatabaseUrl } from "@/lib/db";
import { SearchQuerySchema } from "@/lib/validations/kamish";
import { validationErrorResponse } from "@/lib/api/response";
import { getClientIp } from "@/lib/security";
import {
  applyRateLimitHeaders,
  checkRateLimit,
  rateLimitExceededResponse,
} from "@/lib/redis";
import { searchPlatformCatalog } from "@/server/services/ecosystem";

export async function GET(request: Request) {
  if (!hasConfiguredDatabaseUrl()) {
    return NextResponse.json({ results: [] });
  }

  const { searchParams } = new URL(request.url);
  const parsed = SearchQuerySchema.safeParse({
    q: searchParams.get("q") ?? "",
  });
  if (!parsed.success) {
    return validationErrorResponse(parsed.error);
  }

  const user = await getAuthenticatedUser();
  const rlKey = user ? `u:${user.id}` : `ip:${getClientIp(request)}`;
  const rl = await checkRateLimit("search", rlKey);
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl);
  }

  const results = await searchPlatformCatalog(user?.id ?? null, parsed.data.q);
  return applyRateLimitHeaders(NextResponse.json({ results }), rl);
}
