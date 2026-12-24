import { NextResponse } from "next/server";
import { questionListQuerySchema } from "@/lib/contracts/api";
import { isDemoMode } from "@/lib/env.server";
import { AppHttpError, handleRoute } from "@/lib/http";
import { requireUser } from "@/lib/http/auth";
import { listQuestionsForUser, listQuestionsFromDisk } from "@/lib/services/questions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  const live = isDemoMode() ? null : await requireUser();
  const query = questionListQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success) throw new AppHttpError("invalid_request", "Those filters are not valid.");
  return NextResponse.json(
    live ? await listQuestionsForUser(live.supabase, live.user.id, query.data) : listQuestionsFromDisk(query.data),
  );
});
