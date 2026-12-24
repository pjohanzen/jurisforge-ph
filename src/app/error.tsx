"use client";

import { useEffect } from "react";
import Link from "next/link";

/** Uses no app providers on purpose: they may be what failed. */
export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="grid min-h-[100dvh] place-items-center bg-canvas px-5 text-ink">
      <div className="max-w-md text-center">
        <h1 className="text-[20px] font-semibold tracking-[-0.02em]">This page hit a problem</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-ink-secondary">
          Your drafts and saved essays are not affected. Try the page again, or go back to Overview.
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={reset}
            className="apple-btn-primary min-h-[44px] px-5 text-[13px] font-semibold"
          >
            Try again
          </button>
          <Link
            href="/"
            className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-5 text-[13px] font-medium"
          >
            Go to Overview
          </Link>
        </div>
      </div>
    </main>
  );
}
