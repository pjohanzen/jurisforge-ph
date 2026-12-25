"use client";

import Link from "next/link";
import { Scale } from "lucide-react";
import { Notice } from "@/components/ui/Notice";
import { getAuthEnvState } from "./auth-helpers";

export function AuthShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const envState = getAuthEnvState();

  return (
    <main className="flex min-h-[100dvh] w-full max-w-full flex-col justify-between overflow-x-clip bg-canvas px-4 py-8 text-ink sm:px-6 sm:py-12">
      <div className="mx-auto w-full max-w-[420px]">
        <div className="mb-7 flex justify-center">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[10px] px-2"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-accent-primary text-white shadow-sm">
              <Scale size={16} strokeWidth={2} />
            </span>
            <span className="whitespace-nowrap text-[16px] font-semibold tracking-[-0.02em] text-ink">
              JurisForge{" "}
              <span className="font-mono text-xs font-medium text-ink-muted">
                PH
              </span>
            </span>
          </Link>
        </div>

        <section className="apple-card p-5 sm:p-7">
          <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.02em] text-ink">
            {title}
          </h1>
          <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-secondary">
            {description}
          </p>

          <div className="mt-5">
            {envState.status === "demo" ? (
              <Notice
                tone="info"
                layout="stacked"
                title="Accounts are not set up on this copy"
                action={
                  <Link
                    href="/"
                    className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center px-3.5 text-xs font-semibold sm:min-h-[34px]"
                  >
                    Continue without an account
                  </Link>
                }
              >
                This copy runs in demo mode and stores study progress in this browser only.
              </Notice>
            ) : envState.status === "misconfigured" ? (
              <Notice tone="caution" title="Authentication setup incomplete">
                Live mode is enabled, but required public Supabase settings are missing (
                {envState.missing.join(", ")}). Add them in your environment configuration and reload.
              </Notice>
            ) : (
              children
            )}
          </div>
        </section>

        {envState.status === "ready" && footer && (
          <div className="mt-5 text-center text-[13px] text-ink-secondary">
            {footer}
          </div>
        )}
      </div>

      <footer className="mx-auto mt-10 flex w-full max-w-[420px] flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-ink-muted">
        <Link href="/privacy" className="inline-flex items-center py-1 hover:text-ink hover:underline">
          Privacy policy
        </Link>
        <span aria-hidden="true">&middot;</span>
        <Link href="/terms" className="inline-flex items-center py-1 hover:text-ink hover:underline">
          Terms of service
        </Link>
      </footer>
    </main>
  );
}
