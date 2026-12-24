"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useSession } from "@/components/session/SessionProvider";
import { Notice } from "@/components/ui/Notice";
import { ApiError, api } from "@/lib/api/client";
import { PLAN_OFFERS, formatPeso, type PlanKey } from "@/lib/billing/plans";
import { useIsPlayStoreApp } from "@/lib/platform";
import {
  PLAY_STORE_LIMITS_NOTE,
  UPGRADE_BILLING_NOTE,
  UPGRADE_NOT_OPEN_NOTE,
  getPlanComparisonRows,
} from "./upgrade-copy";

/** Free and Pro limits side by side, plus checkout where payments are allowed. */
export function PlanPanel({ onBusyChange }: { onBusyChange?: (busy: boolean) => void }) {
  const { me, isDemo, isPro } = useSession();
  const isPlayStore = useIsPlayStoreApp();
  const [busyPlan, setBusyPlan] = useState<PlanKey | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  useEffect(() => onBusyChange?.(busyPlan !== null), [busyPlan, onBusyChange]);

  // Coming back from PayMongo with the Back button restores this page mid-"Opening checkout".
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setBusyPlan(null);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  async function checkout(planKey: PlanKey) {
    if (busyPlan) return;
    setBusyPlan(planKey);
    setError(null);
    try {
      const { checkoutUrl } = await api.checkout({ planKey });
      window.location.assign(checkoutUrl);
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause
          : new ApiError({
              code: "internal",
              message: "We couldn't open the payment page. You have not been charged.",
              status: 0,
              retryable: true,
            })
      );
      setBusyPlan(null);
    }
  }

  return (
    <div className="space-y-4">
      <table className="w-full border-collapse text-left text-[13px]">
        <caption className="sr-only">Daily limits on Free and Pro</caption>
        <thead>
          <tr className="border-b border-border-default text-xs text-ink-secondary">
            <th scope="col" className="py-2 pr-3 font-medium">
              Every day
            </th>
            <th scope="col" className="w-16 py-2 text-right font-medium">
              Free
            </th>
            <th scope="col" className="w-16 py-2 text-right font-semibold text-accent-primary">
              Pro
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-default">
          {getPlanComparisonRows().map((row) => (
            <tr key={row.kind}>
              <th scope="row" className="py-2.5 pr-3 font-normal text-ink">
                {row.label}
              </th>
              <td className="font-mono-tabular py-2.5 text-right text-ink-secondary">
                {row.freeValue}
              </td>
              <td className="font-mono-tabular py-2.5 text-right font-semibold text-ink">
                {row.proValue}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {isPlayStore ? (
        // Google Play does not allow other payment methods for digital features inside the app.
        <p className="text-xs leading-relaxed text-ink-secondary">{PLAY_STORE_LIMITS_NOTE}</p>
      ) : isDemo ? (
        <Notice tone="info">Demo mode has no accounts or payments.</Notice>
      ) : !me?.features.billing ? (
        <Notice tone="info">{UPGRADE_NOT_OPEN_NOTE}</Notice>
      ) : (
        <>
          {error && <Notice>{error.message}</Notice>}
          <ul className="divide-y divide-border-default border-y border-border-default">
            {PLAN_OFFERS.map((offer) => (
              <li
                key={offer.key}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-ink">
                    {offer.name}
                    <span className="font-mono-tabular ml-2">{formatPeso(offer.priceCentavos)}</span>
                  </p>
                  <p className="mt-0.5 text-xs text-ink-secondary">{offer.blurb}</p>
                </div>
                <button
                  type="button"
                  disabled={busyPlan !== null}
                  onClick={() => void checkout(offer.key)}
                  className="apple-btn-primary inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-1.5 px-4 text-[13px] font-semibold disabled:opacity-60 sm:h-9 sm:min-h-0 sm:w-auto"
                >
                  {busyPlan === offer.key ? (
                    <>
                      <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                      Opening checkout…
                    </>
                  ) : isPro ? (
                    `Add ${offer.accessDays} days`
                  ) : (
                    `Get ${offer.accessDays} days`
                  )}
                </button>
              </li>
            ))}
          </ul>
          <p className="text-xs leading-relaxed text-ink-secondary">{UPGRADE_BILLING_NOTE}</p>
        </>
      )}
    </div>
  );
}
