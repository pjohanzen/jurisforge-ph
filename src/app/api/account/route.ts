import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { deleteAccountRequestSchema } from "@/lib/contracts/api";
import { AppHttpError, assertSameOrigin, handleRoute, readJson } from "@/lib/http";
import { requireUser } from "@/lib/http/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/**
 * Permanently deletes the signed-in user. Every user table cascades from auth.users. Payment rows
 * stay for accounting with the user id removed.
 */
export const DELETE = handleRoute(async (request: Request) => {
  assertSameOrigin(request);
  const { user } = await requireUser();
  await readJson(request, deleteAccountRequestSchema);

  const { error } = await createAdminSupabase().auth.admin.deleteUser(user.id);
  if (error) {
    throw new AppHttpError("internal", "We couldn't delete your account. Nothing was removed. Please try again.");
  }

  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    if (name.startsWith("sb-")) jar.delete(name);
  }
  return NextResponse.json({ ok: true });
});
