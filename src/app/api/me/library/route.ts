import { NextResponse } from "next/server";
import { handleRoute } from "@/lib/http";
import { requireUser } from "@/lib/http/auth";
import { getUserLibrary } from "@/lib/services/library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handleRoute(async () => {
  const { user, supabase } = await requireUser();
  return NextResponse.json(await getUserLibrary(supabase, user.id));
});
