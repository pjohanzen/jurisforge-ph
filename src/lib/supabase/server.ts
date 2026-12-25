import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabasePublicEnv, isDemoMode } from "@/lib/env";

export interface AuthUser {
  id: string;
  email: string | null;
}

export async function createServerSupabase() {
  const { url, key } = getSupabasePublicEnv();
  const cookieStore = await cookies();

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet, _headers) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component where mutating cookies is not allowed.
          // Middleware refreshes sessions and writes cache headers on every request.
        }
      },
    },
  });
}

export async function getAuthUser(): Promise<AuthUser | null> {
  if (isDemoMode()) {
    return null;
  }

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) {
    return null;
  }

  const email =
    typeof data.claims.email === "string" && data.claims.email.length > 0
      ? data.claims.email
      : null;

  return {
    id: data.claims.sub,
    email,
  };
}
