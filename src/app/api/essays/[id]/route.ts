import { NextResponse } from "next/server";
import { updateEssayRequestSchema } from "@/lib/contracts/api";
import { AppHttpError, assertSameOrigin, handleRoute, readJson } from "@/lib/http";
import { requireUser } from "@/lib/http/auth";
import { parseUuidParam } from "@/lib/http/params";
import { deleteEssay, updateEssayBookmark } from "@/lib/services/essays";

export const runtime = "nodejs";
type Context = { params: Promise<{ id: string }> };
const missing = () => new AppHttpError("not_found", "We couldn't find that essay.");

export const PATCH = handleRoute(async (request: Request, context: Context) => {
  assertSameOrigin(request);
  const { user, supabase } = await requireUser();
  const id = await parseUuidParam(context);
  const { bookmarked } = await readJson(request, updateEssayRequestSchema);
  if (!(await updateEssayBookmark(supabase, user.id, id, bookmarked))) throw missing();
  return NextResponse.json({ ok: true });
});

export const DELETE = handleRoute(async (request: Request, context: Context) => {
  assertSameOrigin(request);
  const { user, supabase } = await requireUser();
  if (!(await deleteEssay(supabase, user.id, await parseUuidParam(context)))) throw missing();
  return NextResponse.json({ ok: true });
});
