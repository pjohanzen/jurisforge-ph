import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { EnvError, getSupabasePublicEnv, isDemoMode } from "@/lib/env";
import { sanitizeNextPath } from "@/lib/supabase/safe-next";

const ALLOWED_OTP_TYPES = new Set<string>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

function isEmailOtpType(value: string | null): value is EmailOtpType {
  return value !== null && ALLOWED_OTP_TYPES.has(value);
}

function redirectWithCookiesAndHeaders(
  url: URL,
  pendingCookies: Map<
    string,
    { name: string; value: string; options: CookieOptions }
  >,
  pendingHeaders: Map<string, string>
): NextResponse {
  const response = NextResponse.redirect(url);
  for (const { name, value, options } of pendingCookies.values()) {
    response.cookies.set(name, value, options);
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

function loginErrorRedirect(request: NextRequest, errorCode: string): URL {
  const url = new URL("/login", request.url);
  url.searchParams.set("error", errorCode);
  return url;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  if (isDemoMode()) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const providerError = searchParams.get("error");
  const flowId = searchParams.get("sb_flow_id");
  const safeNext = sanitizeNextPath(searchParams.get("next"), "/");

  if (!code && !tokenHash) {
    const errorCode =
      providerError === "access_denied"
        ? "auth_denied"
        : providerError
          ? "auth_failed"
          : "missing_code";
    return NextResponse.redirect(loginErrorRedirect(request, errorCode));
  }

  let supabaseUrl: string;
  let supabaseKey: string;
  try {
    const env = getSupabasePublicEnv();
    supabaseUrl = env.url;
    supabaseKey = env.key;
  } catch (cause) {
    if (cause instanceof EnvError) {
      return NextResponse.redirect(loginErrorRedirect(request, "not_configured"));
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

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(
      code,
      flowId ? { flowId } : undefined
    );
    if (error) {
      const errorCode =
        type === "recovery" ? "recovery_failed" : "auth_callback_failed";
      return redirectWithCookiesAndHeaders(
        loginErrorRedirect(request, errorCode),
        pendingCookies,
        pendingHeaders
      );
    }

    const destination = type === "recovery" ? "/reset-password" : safeNext;
    return redirectWithCookiesAndHeaders(
      new URL(destination, request.url),
      pendingCookies,
      pendingHeaders
    );
  }

  if (tokenHash && isEmailOtpType(type)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (error) {
      const errorCode =
        type === "recovery" ? "recovery_failed" : "verification_failed";
      return redirectWithCookiesAndHeaders(
        loginErrorRedirect(request, errorCode),
        pendingCookies,
        pendingHeaders
      );
    }

    const destination = type === "recovery" ? "/reset-password" : safeNext;
    return redirectWithCookiesAndHeaders(
      new URL(destination, request.url),
      pendingCookies,
      pendingHeaders
    );
  }

  return NextResponse.redirect(
    loginErrorRedirect(request, "invalid_callback")
  );
}
