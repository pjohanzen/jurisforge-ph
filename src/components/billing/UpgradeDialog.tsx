"use client";

import { useState } from "react";
import { CreditCard } from "lucide-react";
import { useSession } from "@/components/session/SessionProvider";
import { Dialog } from "@/components/ui/Dialog";
import type { ApiError } from "@/lib/api/client";
import { useIsPlayStoreApp } from "@/lib/platform";
import { PlanPanel } from "./PlanPanel";
import { formatManilaDateTime } from "./upgrade-copy";

export function UpgradeDialog({
  open,
  reason,
  onClose,
}: {
  open: boolean;
  /** The quota error that opened the dialog, if any. */
  reason?: ApiError | null;
  onClose: () => void;
}) {
  const { me } = useSession();
  const isPlayStore = useIsPlayStoreApp();
  const [busy, setBusy] = useState(false);

  const limitReached = reason?.code === "quota_exceeded";
  const resetsAt = formatManilaDateTime(reason?.resetAt ?? me?.usage.resetAt);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      busy={busy}
      icon={<CreditCard size={18} aria-hidden="true" />}
      title={
        limitReached
          ? "You've reached today's limit"
          : isPlayStore
            ? "Your daily limits"
            : "Upgrade to Pro"
      }
      description={
        limitReached
          ? `Your work is saved. The limit resets ${resetsAt}.`
          : "Higher daily limits for essays, practice problems and study packs."
      }
    >
      <PlanPanel onBusyChange={setBusy} />
    </Dialog>
  );
}
