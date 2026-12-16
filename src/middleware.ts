import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { assertSameOrigin, getTrustedHost } from "@/lib/security";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/planner",
  "/practice",
  "/analytics",
  "/settings",
  "/assistant",
  "/progress",
  "/revision",
  "/saved",
];

function isProtectedPath(pathname: string): boolean {
  if (PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return true;
  }
  if (pathname.startsWith("/planly/") && !pathname.startsWith("/planly/draft")) {
    return true;
  }
  return false;
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Enforce CSRF / Origin checks centrally on state-changing API routes
  if (pathname.startsWith("/api/")) {
    const originCheck = assertSameOrigin(request);
    if (!originCheck.ok) {
      return NextResponse.json(
        { error: "Cross-origin mutation rejected." },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const protectedRoute = isProtectedPath(pathname);
  const authEntryRoute = pathname === "/login" || pathname === "/signup";
  const hasAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));

  if (!protectedRoute && !authEntryRoute && !hasAuthCookie) {
    return response;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: CookieOptions }>) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  let user: { id: string } | null = null;
  try {
    const {
      data: { user: authUser },
    } = await supabase.auth.getUser();
    user = authUser;
  } catch {
    user = null;
  }

  const buildOriginUrl = (targetPath: string, query?: URLSearchParams) => {
    const trustedHost = getTrustedHost(request);
    const proto =
      request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https"
        ? "https"
        : request.nextUrl.protocol.replace(/:$/, "");

    if (trustedHost) {
      const targetUrl = new URL(targetPath, `${proto}://${trustedHost}`);
      if (query) {
        targetUrl.search = query.toString();
      }
      return targetUrl;
    }

    const fallbackUrl = request.nextUrl.clone();
    fallbackUrl.pathname = targetPath;
    fallbackUrl.search = query ? query.toString() : "";
    return fallbackUrl;
  };

  if (protectedRoute && !user) {
    const params = new URLSearchParams();
    params.set("next", `${pathname}${search}`);
    return NextResponse.redirect(buildOriginUrl("/login", params));
  }

  if (authEntryRoute && user) {
    return NextResponse.redirect(buildOriginUrl("/home"));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|riv|wasm)$).*)",
  ],
};
