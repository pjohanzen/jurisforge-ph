import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { ApiErrorBody } from "@/lib/contracts/api";
import { EnvError, getSupabasePublicEnv, isDemoMode } from "@/lib/env";
import { sanitizeNextPath } from "@/lib/supabase/safe-next";

const PUBLIC_EXACT_PATHS = new Set([
  "/login",
  "/signup",
  "/reset-password",
  "/privacy",
  "/terms",
  "/manifest.webmanifest",
  "/api/billing/paymongo/webhook",
  "/api/health",
  "/robots.txt",
  "/sitemap.xml",
]);

const PUBLIC_PREFIXES = ["/auth/", "/.well-known/"];

const AUTH_ENTRY_PATHS = new Set(["/login", "/signup"]);

const AUTH_CACHE_HEADERS = ["cache-control", "expires", "pragma"] as const;

export function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT_PATHS.has(pathname)) {
    return true;
  }
  if (pathname === "/auth" || pathname === "/.well-known") {
    return true;
  }
  return PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function copyAuthResponseState(
  source: NextResponse,
  target: NextResponse
): NextResponse {
  for (const cookie of source.cookies.getAll()) {
    target.cookies.set(cookie);
  }
  for (const header of AUTH_CACHE_HEADERS) {
    const value = source.headers.get(header);
    if (value) {
      target.headers.set(header, value);
    }
  }
  return target;
}

export async function updateSession(
  request: NextRequest
): Promise<NextResponse> {
  if (isDemoMode()) {
    return NextResponse.next({ request });
  }

  let supabaseUrl: string;
  let supabaseKey: string;
  try {
    const env = getSupabasePublicEnv();
    supabaseUrl = env.url;
    supabaseKey = env.key;
  } catch (cause) {
    // Live mode is misconfigured (e.g. URL set, key missing).
    // Allow pages (especially /login setup guidance) to load without crashing every route.
    if (cause instanceof EnvError) {
      return NextResponse.next({ request });
    }
    throw cause;
  }

  let supabaseResponse = NextResponse.next({ request });
  const pendingCookies = new Map<
    string,
    { name: string; value: string; options: CookieOptions }
  >();
  const pendingHeaders = new Map<string, string>();

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value, options } of cookiesToSet) {
          request.cookies.set(name, value);
          pendingCookies.set(name, { name, value, options });
        }
        for (const [headerName, headerValue] of Object.entries(headers)) {
          pendingHeaders.set(headerName, headerValue);
        }

        supabaseResponse = NextResponse.next({ request });
        for (const { name, value, options } of pendingCookies.values()) {
          supabaseResponse.cookies.set(name, value, options);
        }
        for (const [headerName, headerValue] of pendingHeaders.entries()) {
          supabaseResponse.headers.set(headerName, headerValue);
        }
      },
    },
  });

  // Do not run code between createServerClient and getClaims().
  const { data, error } = await supabase.auth.getClaims();
  const isAuthenticated = !error && Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  if (isAuthenticated && AUTH_ENTRY_PATHS.has(pathname)) {
    let targetPath = sanitizeNextPath(
      request.nextUrl.searchParams.get("next"),
      "/"
    );
    const targetPathname = targetPath.split(/[?#]/, 1)[0];
    if (AUTH_ENTRY_PATHS.has(targetPathname)) {
      targetPath = "/";
    }
    const redirectResponse = NextResponse.redirect(
      new URL(targetPath, request.url)
    );
    return copyAuthResponseState(supabaseResponse, redirectResponse);
  }

  if (!isAuthenticated && !isPublicPath(pathname)) {
    if (pathname === "/api" || pathname.startsWith("/api/")) {
      const body: ApiErrorBody = {
        error: {
          code: "unauthenticated",
          message: "Sign in to continue.",
          retryable: false,
        },
      };
      const unauthorizedResponse = NextResponse.json(body, { status: 401 });
      return copyAuthResponseState(supabaseResponse, unauthorizedResponse);
    }

    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    const nextPath = sanitizeNextPath(`${pathname}${search}`, "/");
    loginUrl.searchParams.set("next", nextPath);

    const redirectResponse = NextResponse.redirect(loginUrl);
    return copyAuthResponseState(supabaseResponse, redirectResponse);
  }

  return supabaseResponse;
}
