import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { ApiErrorBody } from "@/lib/contracts/api";
import {
  EnvError,
  getSiteUrl,
  getSupabasePublicEnv,
  isDemoMode,
} from "@/lib/env";

function isSameOriginRequest(request: NextRequest): boolean {
  const allowedOrigins = new Set<string>([request.nextUrl.origin]);

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    request.nextUrl.protocol.replace(":", "");
  if (forwardedHost) {
    allowedOrigins.add(`${forwardedProto}://${forwardedHost}`);
  }

  const host = request.headers.get("host")?.trim();
  if (host) {
    allowedOrigins.add(`${forwardedProto}://${host}`);
  }

  try {
    allowedOrigins.add(new URL(getSiteUrl()).origin);
  } catch {
    // Ignore malformed optional site URL.
  }

  const origin = request.headers.get("origin");
  if (origin) {
    return allowedOrigins.has(origin);
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return allowedOrigins.has(new URL(referer).origin);
    } catch {
      return false;
    }
  }

  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "same-origin") {
    return true;
  }

  return false;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  if (!isSameOriginRequest(request)) {
    const body: ApiErrorBody = {
      error: {
        code: "forbidden",
        message: "Cross-origin sign-out requests are not allowed.",
        retryable: false,
      },
    };
    return NextResponse.json(body, { status: 403 });
  }

  const loginUrl = new URL("/login", request.url);

  if (isDemoMode()) {
    return NextResponse.redirect(loginUrl, { status: 303 });
  }

  let supabaseUrl: string;
  let supabaseKey: string;
  try {
    const env = getSupabasePublicEnv();
    supabaseUrl = env.url;
    supabaseKey = env.key;
  } catch (cause) {
    if (cause instanceof EnvError) {
      return NextResponse.redirect(loginUrl, { status: 303 });
    }
    throw cause;
  }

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
          pendingCookies.set(name, { name, value, options });
        }
        for (const [headerName, headerValue] of Object.entries(headers)) {
          pendingHeaders.set(headerName, headerValue);
        }
      },
    },
  });

  // Signing out must work on a shared computer even when Supabase cannot be reached.
  const failed = await supabase.auth.signOut().then(
    ({ error }) => Boolean(error),
    () => true
  );

  const response = NextResponse.redirect(loginUrl, { status: 303 });
  for (const { name, value, options } of pendingCookies.values()) {
    response.cookies.set(name, value, options);
  }
  if (failed) {
    for (const { name } of request.cookies.getAll()) {
      if (name.startsWith("sb-")) response.cookies.set(name, "", { path: "/", maxAge: 0 });
    }
  }
  for (const [headerName, headerValue] of pendingHeaders.entries()) {
    response.headers.set(headerName, headerValue);
  }
  if (!response.headers.has("cache-control")) {
    response.headers.set(
      "cache-control",
      "private, no-cache, no-store, must-revalidate, max-age=0"
    );
  }
  return response;
}
