"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "@/components/session/SessionProvider";
import { Notice } from "@/components/ui/Notice";

/** Shown wherever saved work is needed but the account could not be loaded. */
export function AccountUnavailableNotice({ className }: { className?: string }) {
  const { status, error, refresh } = useSession();
  const [retrying, setRetrying] = useState(false);
  if (status !== "error" || !error) return null;

  async function retry() {
    setRetrying(true);
    await refresh();
    setRetrying(false);
  }

  // The page stays as it was, so the student can still read and copy what they wrote.
  if (error.code === "unauthenticated") {
    const here = `${window.location.pathname}${window.location.search}`;
    return (
      <div className={className}>
        <Notice
          tone="caution"
          title="You are signed out"
          action={
            <Link
              href={`/login?next=${encodeURIComponent(here)}`}
              className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-semibold sm:min-h-[34px]"
            >
              Sign in
            </Link>
          }
        >
          What you write here is still saved on this device. Sign in again to save it to your
          account.
        </Notice>
      </div>
    );
  }

  return (
    <div className={className}>
      <Notice
        title="Your account could not be loaded"
        onRetry={() => void retry()}
        retrying={retrying}
      >
        {error.message}
      </Notice>
    </div>
  );
}
