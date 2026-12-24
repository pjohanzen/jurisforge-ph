"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, RotateCcw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log minimal error summary without leaking student essay content.
    console.error("Unhandled route error", {
      name: error.name,
      digest: error.digest,
    });
  }, [error]);

  return (
    <main className="flex min-h-[100dvh] w-full max-w-full flex-col items-center justify-center overflow-x-clip bg-canvas px-4 py-12 text-ink">
      <div className="apple-card w-full max-w-[440px] p-6 text-center sm:p-8">
        <div className="mx-auto grid h-11 w-11 place-items-center rounded-[12px] bg-[var(--status-alert-bg)] text-status-alert">
          <AlertCircle size={20} strokeWidth={2} />
        </div>
        <h1 className="mt-4 text-[22px] font-semibold tracking-[-0.02em] text-ink">
          Something went wrong
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-secondary">
          This page ran into an unexpected error. Any drafts you were typing
          remain saved on this device.
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={reset}
            className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 px-4 text-[13px] font-semibold sm:h-10 sm:min-h-0"
          >
            <RotateCcw size={14} />
            Try again
          </button>
          <Link
            href="/"
            className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 text-[13px] font-medium text-ink sm:h-10 sm:min-h-0"
          >
            <ArrowLeft size={14} />
            Back to overview
          </Link>
        </div>
      </div>
    </main>
  );
}
