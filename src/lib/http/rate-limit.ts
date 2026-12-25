import "server-only";
import { BURST_PER_MINUTE, type UsageKind } from "@/lib/billing/plans";
import { AppHttpError } from "./errors";
import { getClientIp } from "./request";

interface Bucket {
  count: number;
  windowStartMs: number;
}

const WINDOW_MS = 60_000;
const MAX_BUCKETS = 2_000;
const buckets = new Map<string, Bucket>();

function pruneBuckets(nowMs: number): void {
  if (buckets.size < MAX_BUCKETS) return;
  for (const [key, bucket] of buckets) {
    if (nowMs - bucket.windowStartMs >= WINDOW_MS) {
      buckets.delete(key);
    }
  }
  // Still full: the caller controls part of the key, so drop the oldest instead of growing.
  for (const key of buckets.keys()) {
    if (buckets.size < MAX_BUCKETS) break;
    buckets.delete(key);
  }
}

export function enforceDemoBurstLimit(
  request: Request,
  kind: UsageKind,
  nowMs: number = Date.now()
): void {
  pruneBuckets(nowMs);
  const ip = getClientIp(request);
  const key = `${kind}:${ip}`;
  const limit = BURST_PER_MINUTE[kind];
  const existing = buckets.get(key);

  if (!existing || nowMs - existing.windowStartMs >= WINDOW_MS) {
    buckets.set(key, { count: 1, windowStartMs: nowMs });
    return;
  }

  if (existing.count >= limit) {
    const resetAt = new Date(existing.windowStartMs + WINDOW_MS).toISOString();
    throw new AppHttpError(
      "rate_limited",
      "Too many requests in a short time. Wait a moment and try again.",
      {
        resetAt,
        kind,
        used: existing.count,
        limit,
        retryable: true,
      }
    );
  }

  existing.count += 1;
}

export function resetDemoRateLimit(): void {
  buckets.clear();
}
