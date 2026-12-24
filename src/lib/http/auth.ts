import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isDemoMode } from "@/lib/env";
import { createServerSupabase, getAuthUser, type AuthUser } from "@/lib/supabase/server";
import { AppHttpError } from "./errors";

export interface LiveContext {
  user: AuthUser;
  /** Bound to the caller's cookies, so row-level security applies to every query. */
  supabase: SupabaseClient;
}

/** For live-only routes. Middleware also blocks signed-out calls, but every route checks for itself. */
export async function requireUser(): Promise<LiveContext> {
  if (isDemoMode()) {
    throw new AppHttpError("not_configured", "Accounts are turned off in demo mode.");
  }
  const user = await getAuthUser();
  if (!user) throw new AppHttpError("unauthenticated");
  return { user, supabase: await createServerSupabase() };
}
