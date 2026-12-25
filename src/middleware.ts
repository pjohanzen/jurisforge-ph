import { NextResponse, type NextRequest } from "next/server";
import type { ApiErrorBody } from "@/lib/contracts/api";
import {
  MUTATING_METHODS,
  PAYMONGO_WEBHOOK_PATH,
  isCrossSiteRequest,
} from "@/lib/http/same-origin";
import { updateSession } from "@/lib/supabase/middleware";

/** Mirrors assertSameOrigin for API mutations before the session middleware can answer 401. */
function isCrossSiteApiMutation(request: NextRequest): boolean {
  if (!MUTATING_METHODS.has(request.method.toUpperCase())) return false;
  const { pathname } = request.nextUrl;
  if (pathname !== "/api" && !pathname.startsWith("/api/")) return false;
  if (pathname === PAYMONGO_WEBHOOK_PATH) return false;
  return isCrossSiteRequest(request);
}

export async function middleware(request: NextRequest) {
  if (isCrossSiteApiMutation(request)) {
    const body: ApiErrorBody = {
      error: {
        code: "forbidden",
        message: "Cross-site requests are not allowed.",
        retryable: false,
      },
    };
    return NextResponse.json(body, { status: 403 });
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static assets, images, and /mascot:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico
     * - /mascot and /icons directories
     * - static image/font/style/script files
     */
    "/((?!_next/static|_next/image|favicon.ico|mascot(?:/|$)|icons(?:/|$)|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|woff|woff2|ttf|otf)$).*)",
  ],
};
