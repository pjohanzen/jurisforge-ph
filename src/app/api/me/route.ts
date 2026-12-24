import { NextResponse } from "next/server";
import { updateProfileRequestSchema } from "@/lib/contracts/api";
import { isDemoMode } from "@/lib/env.server";
import { assertSameOrigin, handleRoute, readJson } from "@/lib/http";
import { requireUser } from "@/lib/http/auth";
import { buildDemoMe, buildMe } from "@/lib/services/me";
import { updateProfile } from "@/lib/services/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handleRoute(async () =>
  NextResponse.json(isDemoMode() ? buildDemoMe() : await buildMe(await requireUser())),
);

export const PATCH = handleRoute(async (request: Request) => {
  assertSameOrigin(request);
  const live = await requireUser();
  const patch = await readJson(request, updateProfileRequestSchema);
  await updateProfile(live.supabase, live.user.id, patch);
  return NextResponse.json(await buildMe(live));
});
