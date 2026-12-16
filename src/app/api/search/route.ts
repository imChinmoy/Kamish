import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { hasConfiguredDatabaseUrl } from "@/lib/db";
import { searchPlatformCatalog } from "@/server/services/ecosystem";

export async function GET(request: Request) {
  if (!hasConfiguredDatabaseUrl()) {
    return NextResponse.json({ results: [] });
  }
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";
  const user = await getAuthenticatedUser();
  const results = await searchPlatformCatalog(user?.id ?? null, query);
  return NextResponse.json({ results });
}
