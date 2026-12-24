import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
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
