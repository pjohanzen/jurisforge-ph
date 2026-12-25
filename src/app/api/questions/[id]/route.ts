import { NextResponse } from "next/server";
import { questionIdSchema } from "@/lib/contracts/api";
import { isHiddenSensitiveQuestion } from "@/lib/corpus/content-flags";
import { isDemoMode } from "@/lib/env.server";
import { AppHttpError, handleRoute } from "@/lib/http";
import { requireUser } from "@/lib/http/auth";
import { getQuestionForUser, getQuestionFromDisk } from "@/lib/services/questions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const missing = () => new AppHttpError("not_found", "We couldn't find that question.");

export const GET = handleRoute(async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!questionIdSchema.safeParse(id).success || isHiddenSensitiveQuestion(id)) throw missing();
  const live = isDemoMode() ? null : await requireUser();
  const question = live ? await getQuestionForUser(live.supabase, id) : getQuestionFromDisk(id);
  if (!question) throw missing();
  return NextResponse.json({ question });
});
