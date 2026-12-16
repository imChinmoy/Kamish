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

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;

  const buildOriginUrl = (targetPath: string, query?: URLSearchParams) => {
    const host =
      request.headers.get("x-forwarded-host") ?? request.headers.get("host");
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

  if (isProtectedPath(pathname) && !user) {
    const params = new URLSearchParams();
    params.set("next", `${pathname}${search}`);
    return NextResponse.redirect(buildOriginUrl("/login", params));
  }

  if ((pathname === "/login" || pathname === "/signup") && user) {
    return NextResponse.redirect(buildOriginUrl("/dashboard"));
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
