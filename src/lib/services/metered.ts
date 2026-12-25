import "server-only";
import type { UsageKind } from "@/lib/billing/plans";
import type { UsageSnapshot } from "@/lib/contracts/api";
import { EnvError, getGeminiEnv } from "@/lib/env.server";
import type { LiveContext } from "@/lib/http/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { getProfileWithPlan } from "./profile";
import { consumeQuota, getUsageSnapshot, refundQuota } from "./usage";

type AdminClient = ReturnType<typeof createAdminSupabase>;

/**
 * Charges one unit of quota, runs the work, and gives the unit back if the work fails or turns out
 * to have been done already. A student does not pay for a result they did not get, up to the daily
 * refund cap in refund_usage, which stops repeated failures from buying unlimited AI calls.
 */
export async function runMetered<T>(
  { user, supabase }: LiveContext,
  kind: UsageKind,
  work: (admin: AdminClient) => Promise<{ result: T; charge: boolean }>
): Promise<{ result: T; usage: UsageSnapshot }> {
  if (!getGeminiEnv().apiKey) throw new EnvError("Missing GEMINI_API_KEY.", ["GEMINI_API_KEY"]);

  const admin = createAdminSupabase();
  const { rawPlan } = await getProfileWithPlan(supabase, user.id);
  await consumeQuota(admin, { userId: user.id, kind, ...rawPlan });

  let outcome: { result: T; charge: boolean };
  try {
    outcome = await work(admin);
  } catch (error) {
    await refundQuota(admin, { userId: user.id, kind });
    throw error;
  }
  if (!outcome.charge) await refundQuota(admin, { userId: user.id, kind });
  return { result: outcome.result, usage: await usageFor({ user, supabase }) };
}

export async function usageFor({ user, supabase }: LiveContext): Promise<UsageSnapshot> {
  const { rawPlan } = await getProfileWithPlan(supabase, user.id);
  return getUsageSnapshot(supabase, user.id, rawPlan.planTier, rawPlan.planExpiresAt);
}
