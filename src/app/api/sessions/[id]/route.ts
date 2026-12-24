import { NextResponse } from "next/server";
import { updateSessionRequestSchema } from "@/lib/contracts/api";
import { AppHttpError, assertSameOrigin, handleRoute, readJson } from "@/lib/http";
import { requireUser } from "@/lib/http/auth";
import { parseUuidParam } from "@/lib/http/params";
import { submitLiveSession, updateSessionDrafts } from "@/lib/services/sessions";
import { createAdminSupabase } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export const PATCH = handleRoute(async (request: Request, context: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(request);
  const { user, supabase } = await requireUser();
  const id = await parseUuidParam(context);
  const { status, ...patch } = await readJson(request, updateSessionRequestSchema);
  const session =
    status === "SUBMITTED"
      ? await submitLiveSession(createAdminSupabase(), supabase, user.id, id, patch)
      : await updateSessionDrafts(supabase, user.id, id, patch);
  if (!session) throw new AppHttpError("not_found", "We couldn't find that session.");
  return NextResponse.json({ session });
});
