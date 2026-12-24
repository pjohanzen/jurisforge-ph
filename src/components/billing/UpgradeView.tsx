"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, CheckCircle2, Loader2 } from "lucide-react";
import { ApiError, api } from "@/lib/api/client";
import {
  PLAN_LIMITS,
  PLAN_OFFERS,
  type PlanKey,
  type UsageKind,
} from "@/lib/billing/plans";
import { useIsPlayStoreApp } from "@/lib/platform";
import { useSession } from "@/components/session/SessionProvider";
import { Notice } from "@/components/ui/Notice";
import { PageShell } from "@/components/ui/PageShell";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import {
  PLAY_STORE_LIMITS_NOTE,
  UPGRADE_BILLING_NOTE,
  UPGRADE_NOT_OPEN_NOTE,
  USAGE_KIND_LABELS,
  formatManilaDate,
  formatManilaDateTime,
  formatOfferSummary,
  getPlanComparisonRows,
  getPlanDisplayName,
} from "./upgrade-copy";

const POLL_INTERVAL_MS = 2500;
const POLL_MAX_MS = 30_000;

export function UpgradeView() {
  const searchParams = useSearchParams();
  const checkoutParam = searchParams.get("checkout");

  const { status, me, isDemo, isPro, error: sessionError, refresh } =
    useSession();
  const isPlayStore = useIsPlayStoreApp();

  const [busyPlan, setBusyPlan] = useState<PlanKey | null>(null);
  const [checkoutError, setCheckoutError] = useState<ApiError | null>(null);
  const [pollState, setPollState] = useState<"idle" | "polling" | "pending">(
    checkoutParam === "success" ? "polling" : "idle"
  );
  const [pollAttempt, setPollAttempt] = useState(0);

  const startSuccessPoll = useCallback(() => {
    setPollState("polling");
    setPollAttempt((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (checkoutParam !== "success") {
      setPollState("idle");
      return;
    }
    if (isPro) {
      setPollState("idle");
      return;
    }
    if (pollState !== "polling") return;

    let cancelled = false;
    const startedAt = Date.now();

    const tick = async () => {
      if (cancelled) return;
      await refresh();
      if (cancelled) return;
      if (Date.now() - startedAt >= POLL_MAX_MS) {
        setPollState("pending");
      }
    };

    void tick();
    const intervalId = window.setInterval(() => {
      if (Date.now() - startedAt >= POLL_MAX_MS) {
        window.clearInterval(intervalId);
        if (!cancelled) setPollState("pending");
        return;
      }
      void refresh();
    }, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [checkoutParam, isPro, pollState, pollAttempt, refresh]);

  async function handleCheckout(planKey: PlanKey) {
    if (busyPlan) return;
    setBusyPlan(planKey);
    setCheckoutError(null);
    try {
      const { checkoutUrl } = await api.checkout({ planKey });
      window.location.assign(checkoutUrl);
    } catch (cause) {
      setCheckoutError(
        cause instanceof ApiError
          ? cause
          : new ApiError({
              code: "internal",
              message: "Could not start checkout. Please try again.",
              status: 0,
              retryable: true,
            })
      );
      setBusyPlan(null);
    }
  }

  const tier = me?.plan.tier ?? "free";
  const expiresLabel = formatManilaDate(me?.plan.expiresAt);
  const resetAtLabel = formatManilaDateTime(me?.usage.resetAt);
  const comparisonRows = getPlanComparisonRows();
  const billingEnabled = Boolean(me?.features.billing);

  return (
    <PageShell
      width="reading"
      eyebrow="Plan"
      title={isPlayStore ? "Plan and limits" : "Upgrade to Pro"}
      description={
        isPlayStore
          ? PLAY_STORE_LIMITS_NOTE
          : "One-time Pro passes with higher daily limits. Nothing renews automatically."
      }
    >
      {status === "loading" ? (
        <SkeletonGroup label="Loading plan details" className="space-y-6">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-36 w-full" />
          <Skeleton className="h-28 w-full" />
        </SkeletonGroup>
      ) : sessionError ? (
        <Notice
          tone="error"
          title="Could not load plan status"
          onRetry={() => void refresh()}
        >
          {sessionError.message}
        </Notice>
      ) : (
        <div className="space-y-7">
          {/* Checkout return notices (hidden in Play Store app) */}
          {!isPlayStore && checkoutParam === "cancelled" && (
            <Notice tone="info" title="Checkout cancelled">
              No payment was charged. You can pick a pass again whenever you are ready.
            </Notice>
          )}

          {!isPlayStore && checkoutParam === "success" && isPro && (
            <Notice tone="info" title="Pro access is active">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} className="shrink-0 text-status-pass" />
                Your account is now on Pro
                {expiresLabel ? ` until ${expiresLabel}.` : "."}
              </span>
            </Notice>
          )}

          {!isPlayStore &&
            checkoutParam === "success" &&
            !isPro &&
            pollState === "polling" && (
              <Notice tone="info" title="Confirming your payment">
                <span className="inline-flex items-center gap-2">
                  <Loader2 size={14} className="shrink-0 animate-spin" />
                  Waiting for payment confirmation from PayMongo. This usually takes a few seconds.
                </span>
              </Notice>
            )}

          {!isPlayStore &&
            checkoutParam === "success" &&
            !isPro &&
            pollState === "pending" && (
              <Notice
                tone="caution"
                title="Payment is still being confirmed"
                onRetry={startSuccessPoll}
                retryLabel="Check again"
              >
                Your payment has not finished settling yet. Once PayMongo confirms it, your Pro access will activate automatically.
              </Notice>
            )}

          {/* Current plan & usage meters */}
          <section aria-labelledby="current-plan-heading">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="current-plan-heading"
                className="text-[16px] font-semibold tracking-[-0.015em] text-ink"
              >
                Current plan
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                  isPro
                    ? "bg-accent-soft text-accent-primary"
                    : "bg-subtle text-ink-secondary"
                }`}
              >
                {getPlanDisplayName(tier)}
              </span>
            </div>
            {isPro && expiresLabel && (
              <p className="mt-1 text-xs text-ink-secondary">
                Active until {expiresLabel}. Pro passes do not renew automatically.
              </p>
            )}

            <div className="mt-4 space-y-3">
              {(["grade", "question", "study_pack"] as UsageKind[]).map((kind) => {
                const meter = me?.usage.meters[kind];
                const limit = meter?.limit ?? PLAN_LIMITS[tier].daily[kind];
                const used = meter?.used ?? 0;
                const pct =
                  limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
                const atLimit = limit > 0 && used >= limit;

                return (
                  <div key={kind}>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-medium text-ink">
                        {USAGE_KIND_LABELS[kind]}
                      </span>
                      <span className="font-mono-tabular font-semibold text-ink-secondary">
                        {used} / {limit} today
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-track">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          atLimit ? "bg-status-alert" : "bg-accent-primary"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              <p className="text-xs text-ink-muted">
                Daily limits reset at {resetAtLabel}.
              </p>
            </div>
          </section>

          {/* Non-Play-Store comparison and checkout */}
          {!isPlayStore && (
            <>
              <section
                aria-labelledby="plan-comparison-heading"
                className="border-t border-border-default pt-7"
              >
                <h2
                  id="plan-comparison-heading"
                  className="text-[16px] font-semibold tracking-[-0.015em] text-ink"
                >
                  Free and Pro daily limits
                </h2>
                <p className="mt-1 text-xs text-ink-secondary">
                  Both tiers use the same Bar syllabus, official past Bar questions, and ALAC grading rubric.
                </p>

                <div className="mt-4 overflow-hidden rounded-[12px] border border-border-default bg-surface">
                  <table className="w-full border-collapse text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-border-default bg-subtle text-xs font-semibold text-ink-secondary">
                        <th className="px-4 py-2.5">Daily allowance</th>
                        <th className="px-4 py-2.5 text-right">Free</th>
                        <th className="px-4 py-2.5 text-right text-accent-primary">
                          Pro
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-default">
                      {comparisonRows.map((row) => (
                        <tr key={row.kind}>
                          <td className="px-4 py-3 font-medium text-ink">
                            {row.label}
                          </td>
                          <td className="font-mono-tabular px-4 py-3 text-right text-ink-secondary">
                            {row.freeLabel}
                          </td>
                          <td className="font-mono-tabular px-4 py-3 text-right font-semibold text-ink">
                            {row.proLabel}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section
                aria-labelledby="passes-heading"
                className="border-t border-border-default pt-7"
              >
                <h2
                  id="passes-heading"
                  className="text-[16px] font-semibold tracking-[-0.015em] text-ink"
                >
                  One-time Pro passes
                </h2>
                <p className="mt-1 text-xs text-ink-secondary">
                  {UPGRADE_BILLING_NOTE}
                </p>

                <div className="mt-4 space-y-3">
                  {isDemo ? (
                    <Notice tone="info" title="Demo mode">
                      This copy is running in demo mode without accounts or payments.
                    </Notice>
                  ) : !me ? (
                    <Notice
                      tone="info"
                      title="Sign in required"
                      action={
                        <Link
                          href="/login?next=/upgrade"
                          className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center px-3.5 text-xs font-semibold sm:min-h-[34px]"
                        >
                          Sign in
                        </Link>
                      }
                    >
                      Sign in to your account to purchase a Pro pass.
                    </Notice>
                  ) : !billingEnabled ? (
                    <Notice tone="info" title="Upgrades are not open yet">
                      {UPGRADE_NOT_OPEN_NOTE}
                    </Notice>
                  ) : (
                    <>
                      {checkoutError && (
                        <Notice
                          tone="error"
                          onRetry={
                            checkoutError.retryable
                              ? () => setCheckoutError(null)
                              : undefined
                          }
                          retryLabel="Dismiss"
                        >
                          {checkoutError.message}
                        </Notice>
                      )}

                      <div className="divide-y divide-border-default overflow-hidden rounded-[12px] border border-border-default bg-surface">
                        {PLAN_OFFERS.map((offer) => {
                          const summary = formatOfferSummary(offer);
                          const isBusy = busyPlan === offer.key;
                          return (
                            <div
                              key={offer.key}
                              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                                  <h3 className="text-[15px] font-semibold text-ink">
                                    {offer.name}
                                  </h3>
                                  <span className="font-mono-tabular text-[15px] font-semibold text-accent-primary">
                                    {summary.price}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-xs text-ink-secondary">
                                  {summary.duration}. {summary.blurb}
                                </p>
                              </div>

                              <button
                                type="button"
                                disabled={busyPlan !== null}
                                onClick={() => void handleCheckout(offer.key)}
                                className="apple-btn-primary inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 px-4 text-[13px] font-semibold disabled:opacity-60 sm:h-10 sm:min-h-0 sm:w-auto"
                              >
                                {isBusy ? (
                                  <>
                                    <Loader2 size={14} className="animate-spin" />
                                    Opening checkout…
                                  </>
                                ) : (
                                  <>
                                    <Check size={14} />
                                    {isPro ? "Extend pass" : "Buy pass"}
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      )}
    </PageShell>
  );
}
