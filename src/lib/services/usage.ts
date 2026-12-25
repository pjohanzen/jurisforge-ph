import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getManilaDateString,
  getNextManilaMidnightIso,
  getPlanLimitsForEntitlement,
} from "@/lib/billing/entitlements";
import { BURST_PER_MINUTE, type UsageKind } from "@/lib/billing/plans";
import type { UsageSnapshot } from "@/lib/contracts/api";
import { AppHttpError } from "@/lib/http/errors";
import type { PlanTier } from "@/lib/types/domain";

interface UsageLedgerRow {
  kind: string;
  used: number;
}

interface ConsumeUsageRpcRow {
  allowed: boolean;
  reason: string | null;
  used: number;
  reset_at: string;
}

export async function getUsageSnapshot(
  supabase: SupabaseClient,
  userId: string,
  planTier: PlanTier | string | null | undefined,
  planExpiresAt: string | null | undefined,
  now: Date = new Date()
): Promise<UsageSnapshot> {
  const { limits } = getPlanLimitsForEntitlement(planTier, planExpiresAt, now);
  const usageDate = getManilaDateString(now);

  const { data, error } = await supabase
    .from("usage_ledger")
    .select("kind, used")
    .eq("user_id", userId)
    .eq("usage_date", usageDate);

  if (error) {
    throw new AppHttpError("internal", "Could not load usage limits.");
  }

  const usedByKind: Record<UsageKind, number> = {
    grade: 0,
    question: 0,
    study_pack: 0,
  };

  for (const row of (data ?? []) as UsageLedgerRow[]) {
    if (
      row.kind === "grade" ||
      row.kind === "question" ||
      row.kind === "study_pack"
    ) {
      usedByKind[row.kind] = Number(row.used) || 0;
    }
  }

  return {
    meters: {
      grade: { used: usedByKind.grade, limit: limits.daily.grade },
      question: { used: usedByKind.question, limit: limits.daily.question },
      study_pack: {
        used: usedByKind.study_pack,
        limit: limits.daily.study_pack,
      },
    },
    resetAt: getNextManilaMidnightIso(now),
  };
}

export async function consumeQuota(
  adminSupabase: SupabaseClient,
  options: {
    userId: string;
    kind: UsageKind;
    planTier: PlanTier | string | null | undefined;
    planExpiresAt: string | null | undefined;
  }
): Promise<{ used: number; limit: number; resetAt: string }> {
  const { limits } = getPlanLimitsForEntitlement(
    options.planTier,
    options.planExpiresAt
  );
  const dailyLimit = limits.daily[options.kind];
  const minuteLimit = BURST_PER_MINUTE[options.kind];

  const { data, error } = await adminSupabase.rpc("consume_usage", {
    p_user_id: options.userId,
    p_kind: options.kind,
    p_daily_limit: dailyLimit,
    p_minute_limit: minuteLimit,
  });

  if (error) {
    throw new AppHttpError("internal", "Could not check your usage limit.");
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | ConsumeUsageRpcRow
    | undefined;
  if (!row) {
    throw new AppHttpError("internal", "Could not check your usage limit.");
  }

  const resetAt = row.reset_at
    ? new Date(row.reset_at).toISOString()
    : getNextManilaMidnightIso();

  if (!row.allowed) {
    if (row.reason === "burst") {
      throw new AppHttpError(
        "rate_limited",
        "Too many requests in a short time. Wait a moment and try again.",
        {
          resetAt,
          kind: options.kind,
          used: row.used,
          limit: minuteLimit,
          retryable: true,
        }
      );
    }

    throw new AppHttpError(
      "quota_exceeded",
      "You have reached your daily limit for this feature. Your work is saved; try again after the reset time.",
      {
        resetAt,
        kind: options.kind,
        used: row.used,
        limit: dailyLimit,
        retryable: false,
      }
    );
  }

  return { used: row.used, limit: dailyLimit, resetAt };
}

/**
 * Limits for writes that call no AI and use no quota. They exist so one account cannot fill the
 * database, and sit far above real use: a Mini Mock saves at most 6 blank essays, and 30 sessions
 * in a day is 18 hours of exams or more. Autosave (PATCH) adds no rows and is not counted.
 */
const WRITE_LIMITS = {
  blank_essay: { perMinute: 30, perDay: 120 },
  session: { perMinute: 10, perDay: 30 },
} as const;

export async function enforceWriteLimit(
  adminSupabase: SupabaseClient,
  userId: string,
  kind: keyof typeof WRITE_LIMITS
): Promise<void> {
  const { data, error } = await adminSupabase.rpc("consume_usage", {
    p_user_id: userId,
    p_kind: kind,
    p_daily_limit: WRITE_LIMITS[kind].perDay,
    p_minute_limit: WRITE_LIMITS[kind].perMinute,
  });
  const row = (Array.isArray(data) ? data[0] : data) as ConsumeUsageRpcRow | undefined;
  if (error || !row) throw new AppHttpError("internal");
  // Never quota_exceeded: that offers an upgrade, and paying would not lift this limit.
  if (!row.allowed) {
    throw new AppHttpError("rate_limited", undefined, { resetAt: new Date(row.reset_at).toISOString() });
  }
}

/** The database gives back at most 12 units a day per user, and never lowers the per-minute count. */
export async function refundQuota(
  adminSupabase: SupabaseClient,
  options: { userId: string; kind: UsageKind }
): Promise<void> {
  try {
    await adminSupabase.rpc("refund_usage", {
      p_user_id: options.userId,
      p_kind: options.kind,
    });
  } catch {
    // Best-effort refund; never mask the underlying AI error.
  }
}
