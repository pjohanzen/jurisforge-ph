"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useSession } from "@/components/session/SessionProvider";
import { Notice } from "@/components/ui/Notice";
import { PageShell } from "@/components/ui/PageShell";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import { PlanPanel } from "./PlanPanel";
import { UsageMeters } from "./UsageMeters";
import { formatManilaDate, getPlanDisplayName } from "./upgrade-copy";

const POLL_EVERY_MS = 3_000;
const POLL_FOR_MS = 60_000;

export function UpgradeView() {
  const { status, me, isDemo, isPro } = useSession();
  const checkout = useSearchParams().get("status");
  const expires = formatManilaDate(me?.plan.expiresAt);

  return (
    <PageShell
      width="reading"
      eyebrow="Account"
      title="Plan and limits"
      description="Browsing past Bar questions, writing essays and reviewing your work are always free. Limits apply only to AI features."
    >
      <div className="space-y-4">
        {checkout === "success" && status === "ready" && !isDemo && <PaymentStatus />}
        {checkout === "cancelled" && (
          <Notice tone="info">Checkout was cancelled. You have not been charged.</Notice>
        )}

        <section className="apple-card p-5" aria-labelledby="current-plan">
          {status === "loading" ? (
            <SkeletonGroup label="Loading your plan" className="space-y-3">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
            </SkeletonGroup>
          ) : me ? (
            <>
              <h2 id="current-plan" className="text-[15px] font-semibold text-ink">
                {isDemo ? "Demo mode" : `You're on ${getPlanDisplayName(me.plan.tier)}`}
              </h2>
              {isPro && expires && (
                <p className="mt-0.5 text-[13px] text-ink-secondary">Active until {expires}.</p>
              )}
              {isDemo ? (
                <p className="mt-1 text-[13px] text-ink-secondary">
                  Nothing is limited here, and your work stays in this browser.
                </p>
              ) : (
                <UsageMeters usage={me.usage} className="mt-4" />
              )}
            </>
          ) : (
            <p id="current-plan" className="text-[13px] text-ink-secondary">
              Your plan will appear here once your account loads.
            </p>
          )}
        </section>

        <section className="apple-card p-5" aria-labelledby="compare-plans">
          <h2 id="compare-plans" className="mb-2 text-[15px] font-semibold text-ink">
            Free and Pro
          </h2>
          <PlanPanel />
        </section>
      </div>
    </PageShell>
  );
}

/** PayMongo confirms by webhook, usually seconds after sending the student back here. */
function PaymentStatus() {
  const { me, refresh } = useSession();
  // The expiry seen on arrival. A later one means this payment was applied, also for renewals.
  const arrivedWith = useRef(me?.plan.expiresAt ?? null);
  const expiresAt = me?.plan.expiresAt ?? null;
  const [pollStart, setPollStart] = useState(() => Date.now());
  const [gaveUp, setGaveUp] = useState(false);
  const applied = expiresAt !== null && expiresAt !== arrivedWith.current;

  useEffect(() => {
    if (applied || gaveUp) return;
    const id = setInterval(() => {
      if (Date.now() - pollStart > POLL_FOR_MS) setGaveUp(true);
      else void refresh();
    }, POLL_EVERY_MS);
    return () => clearInterval(id);
  }, [applied, gaveUp, pollStart, refresh]);

  if (applied || (gaveUp && me?.plan.tier === "pro")) {
    return (
      <Notice tone="info" title="Pro is active">
        Your new limits apply now{expiresAt ? `, until ${formatManilaDate(expiresAt)}` : ""}.
      </Notice>
    );
  }
  if (gaveUp) {
    return (
      <Notice
        tone="caution"
        title="Your payment is still being confirmed"
        retryLabel="Check again"
        onRetry={() => {
          setPollStart(Date.now());
          setGaveUp(false);
        }}
      >
        PayMongo has not confirmed it yet. Pro turns on by itself when they do, and you can keep
        studying in the meantime. Please do not pay again.
      </Notice>
    );
  }
  return (
    <Notice tone="info" title="Confirming your payment">
      <span className="inline-flex items-center gap-2">
        <Loader2 size={13} className="animate-spin" aria-hidden="true" />
        This usually takes a few seconds.
      </span>
    </Notice>
  );
}
