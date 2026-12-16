import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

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
  // /planly and /planly/draft are accessible to guests; /planly/:slug requires auth
  if (pathname.startsWith("/planly/") && !pathname.startsWith("/planly/draft")) {
    return true;
  }
  return false;
}

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const { pathname, search } = request.nextUrl;
  const protectedRoute = isProtectedPath(pathname);
  const authEntryRoute = pathname === "/login" || pathname === "/signup";
  const hasAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-"));

  // Skip remote Supabase Auth lookup for unauthenticated guests browsing public routes.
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
    const host =
      request.headers.get("host") ?? request.headers.get("x-forwarded-host");
    const proto =
      request.headers.get("x-forwarded-proto") ??
      request.nextUrl.protocol.replace(/:$/, "");

    if (host) {
      const targetUrl = new URL(targetPath, `${proto}://${host}`);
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
