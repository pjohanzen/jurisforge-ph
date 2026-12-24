"use client";

import { useState } from "react";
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
