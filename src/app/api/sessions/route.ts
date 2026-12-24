import { NextResponse } from "next/server";
import { createSessionRequestSchema } from "@/lib/contracts/api";
import { isDemoMode } from "@/lib/env.server";
import { assertSameOrigin, handleRoute, readJson } from "@/lib/http";
import { requireUser } from "@/lib/http/auth";
import { buildDemoSession, createLiveSession } from "@/lib/services/sessions";
import { createAdminSupabase } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export const POST = handleRoute(async (request: Request) => {
  assertSameOrigin(request);
  const live = isDemoMode() ? null : await requireUser();
  const body = await readJson(request, createSessionRequestSchema);
  const session = live
    ? await createLiveSession(createAdminSupabase(), live.supabase, live.user.id, body)
    : buildDemoSession(body);
  return NextResponse.json({ session }, { status: 201 });
});
