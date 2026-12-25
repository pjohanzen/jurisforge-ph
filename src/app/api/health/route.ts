import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function hasValue(value: string | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

export async function GET() {
  const supabaseConfigured =
    hasValue(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    (hasValue(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ||
      hasValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) &&
    (hasValue(process.env.SUPABASE_SERVICE_ROLE_KEY) ||
      hasValue(process.env.SUPABASE_SECRET_KEY));

  const aiConfigured = hasValue(process.env.GEMINI_API_KEY);

  const paymongoConfigured =
    hasValue(process.env.PAYMONGO_SECRET_KEY) &&
    hasValue(process.env.PAYMONGO_WEBHOOK_SECRET);

  const twaConfigured =
    (hasValue(process.env.ANDROID_TWA_PACKAGE) ||
      hasValue(process.env.ANDROID_TWA_PACKAGE_NAME)) &&
    (hasValue(process.env.ANDROID_TWA_SHA256) ||
      hasValue(process.env.ANDROID_TWA_SHA256_FINGERPRINTS));

  const body = {
    ok: true as const,
    timestamp: new Date().toISOString(),
    checks: {
      env: {
        supabase: supabaseConfigured ? ("configured" as const) : ("missing" as const),
        ai: aiConfigured ? ("configured" as const) : ("missing" as const),
        paymongo: paymongoConfigured ? ("configured" as const) : ("missing" as const),
        twa: twaConfigured ? ("configured" as const) : ("missing" as const),
      },
      mode: isDemoMode() ? ("demo" as const) : ("live" as const),
    },
  };

  return NextResponse.json(body, {
    status: 200,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
