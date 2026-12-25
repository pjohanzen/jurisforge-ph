import { NextResponse } from "next/server";
import { handleRoute } from "@/lib/http";
import { requireUser } from "@/lib/http/auth";
import { getUserLibrary } from "@/lib/services/library";
import { decodeCursor } from "@/lib/services/paging";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handleRoute(async (request: Request) => {
  const { user, supabase } = await requireUser();
  const cursor = new URL(request.url).searchParams.get("cursor");
  return NextResponse.json(await getUserLibrary(supabase, user.id, cursor === null ? null : decodeCursor(cursor)));
});
