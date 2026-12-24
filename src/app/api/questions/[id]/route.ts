import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/env.server";
import { AppHttpError, handleRoute } from "@/lib/http";
import { requireUser } from "@/lib/http/auth";
import { getQuestionForUser, getQuestionFromDisk } from "@/lib/services/questions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handleRoute(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const live = isDemoMode() ? null : await requireUser();
  const { id } = await params;
  const question = live ? await getQuestionForUser(live.supabase, id) : getQuestionFromDisk(id);
  if (!question) throw new AppHttpError("not_found", "We couldn't find that question.");
  return NextResponse.json({ question });
});
