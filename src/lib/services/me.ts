import "server-only";
import { buildDemoUsageSnapshot } from "@/lib/billing/entitlements";
import type { MeResponse } from "@/lib/contracts/api";
import { getGeminiEnv, getPayMongoEnv } from "@/lib/env.server";
import type { LiveContext } from "@/lib/http/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { ensureProfile, getProfileWithPlan } from "./profile";
import { getUsageSnapshot } from "./usage";

const features = (live: boolean): MeResponse["features"] => ({
  ai: Boolean(getGeminiEnv().apiKey),
  billing: live && getPayMongoEnv() !== null,
});

export function buildDemoMe(): MeResponse {
  return {
    mode: "demo",
    user: null,
    profile: null,
    plan: { tier: "free", expiresAt: null },
    usage: buildDemoUsageSnapshot(),
    features: features(false),
  };
}

export async function buildMe({ user, supabase }: LiveContext): Promise<MeResponse> {
  let record = await getProfileWithPlan(supabase, user.id);
  if (!record.exists) {
    await ensureProfile(createAdminSupabase(), user.id);
    record = await getProfileWithPlan(supabase, user.id);
  }
  const { profile, rawPlan } = record;
  return {
    mode: "live",
    user,
    profile,
    plan: { tier: profile.planTier, expiresAt: profile.planExpiresAt },
    usage: await getUsageSnapshot(supabase, user.id, rawPlan.planTier, rawPlan.planExpiresAt),
    features: features(true),
  };
}
