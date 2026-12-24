import { NextResponse } from "next/server";
import { updateStudyPackRequestSchema } from "@/lib/contracts/api";
import { AppHttpError, assertSameOrigin, handleRoute, readJson } from "@/lib/http";
import { requireUser } from "@/lib/http/auth";
import { parseUuidParam } from "@/lib/http/params";
import { deleteStudyPack, updateStudyPackProgress } from "@/lib/services/study-packs";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };
const missing = () => new AppHttpError("not_found", "We couldn't find that study pack.");

export const PATCH = handleRoute(async (request: Request, context: Context) => {
  assertSameOrigin(request);
  const { user, supabase } = await requireUser();
  const id = await parseUuidParam(context);
  const { progress } = await readJson(request, updateStudyPackRequestSchema);
  if (!(await updateStudyPackProgress(supabase, user.id, id, progress))) throw missing();
  return NextResponse.json({ ok: true });
});

export const DELETE = handleRoute(async (request: Request, context: Context) => {
  assertSameOrigin(request);
  const { user, supabase } = await requireUser();
  if (!(await deleteStudyPack(supabase, user.id, await parseUuidParam(context)))) throw missing();
  return NextResponse.json({ ok: true });
});
