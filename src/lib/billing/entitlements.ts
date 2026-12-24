import { PLAN_LIMITS, type PlanLimits } from "@/lib/billing/plans";
import type { UsageSnapshot } from "@/lib/contracts/api";
import type { PlanTier } from "@/lib/types/domain";

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Effective tier is 'pro' only when stored tier is 'pro' AND plan_expires_at is
 * null (manual grant) or strictly in the future.
 */
export function getEffectivePlanTier(
  planTier: PlanTier | string | null | undefined,
  planExpiresAt: string | null | undefined,
  now: Date = new Date()
): PlanTier {
  if (planTier !== "pro") return "free";
  if (!planExpiresAt) return "pro";
  const expiresMs = Date.parse(planExpiresAt);
  if (!Number.isFinite(expiresMs)) return "free";
  return expiresMs > now.getTime() ? "pro" : "free";
}

export function getPlanLimitsForEntitlement(
  planTier: PlanTier | string | null | undefined,
  planExpiresAt: string | null | undefined,
  now: Date = new Date()
): { tier: PlanTier; limits: PlanLimits } {
  const tier = getEffectivePlanTier(planTier, planExpiresAt, now);
  return { tier, limits: PLAN_LIMITS[tier] };
}

/** Current calendar date in Asia/Manila (UTC+8, no DST) as YYYY-MM-DD. */
export function getManilaDateString(now: Date = new Date()): string {
  const manila = new Date(now.getTime() + MANILA_OFFSET_MS);
  const year = manila.getUTCFullYear();
  const month = String(manila.getUTCMonth() + 1).padStart(2, "0");
  const day = String(manila.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Next midnight in Asia/Manila, returned as an ISO-8601 UTC timestamp. */
export function getNextManilaMidnightIso(now: Date = new Date()): string {
  const manilaMs = now.getTime() + MANILA_OFFSET_MS;
  const startOfManilaDayMs = Math.floor(manilaMs / DAY_MS) * DAY_MS;
  const nextMidnightUtcMs = startOfManilaDayMs + DAY_MS - MANILA_OFFSET_MS;
  return new Date(nextMidnightUtcMs).toISOString();
}

export function buildDemoUsageSnapshot(now: Date = new Date()): UsageSnapshot {
  return {
    meters: {
      grade: { used: 0, limit: PLAN_LIMITS.free.daily.grade },
      question: { used: 0, limit: PLAN_LIMITS.free.daily.question },
      study_pack: { used: 0, limit: PLAN_LIMITS.free.daily.study_pack },
    },
    resetAt: getNextManilaMidnightIso(now),
  };
}
