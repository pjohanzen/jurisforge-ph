import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicEnv } from "@/lib/env";

export function createBrowserSupabase() {
  const { url, key } = getSupabasePublicEnv();
  return createBrowserClient(url, key);
}
