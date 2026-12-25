import { vi } from "vitest";
import type { ApiErrorBody } from "@/lib/contracts/api";

export const ORIGIN = "http://localhost:3000";
export const USER = { id: "11111111-1111-4111-8111-111111111111", email: "student@example.com" };
export const ATTEMPT_ID = "22222222-2222-4222-8222-222222222222";
export const ROW_ID = "33333333-3333-4333-8333-333333333333";

export function call(
  path: string,
  { method = "POST", body, headers = {} }: { method?: string; body?: unknown; headers?: Record<string, string> } = {}
) {
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers: {
      origin: ORIGIN,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...headers,
    },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

export const params = (id: string) => ({ params: Promise.resolve({ id }) });

export const readError = async (res: Response) => ((await res.json()) as ApiErrorBody).error;

export function liveEnv() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_test");
  vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
  vi.stubEnv("PAYMONGO_SECRET_KEY", "sk_test_123");
  vi.stubEnv("PAYMONGO_WEBHOOK_SECRET", "whsk_test");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
}

export function demoEnv() {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("GEMINI_API_KEY", "");
}
