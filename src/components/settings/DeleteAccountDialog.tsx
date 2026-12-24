"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";
import { ApiError, api } from "@/lib/api/client";
import { useStudyStore } from "@/lib/store";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { TextField } from "@/components/ui/TextField";
import { useSession } from "@/components/session/SessionProvider";

function clearAllDraftKeys() {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith("jurisforge-draft:")) {
        keys.push(key);
      }
    }
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Ignore storage restrictions
  }
}

export function DeleteAccountDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { refresh } = useSession();
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const canDelete = confirmText.trim() === "DELETE";

  function handleClose() {
    if (deleting) return;
    setConfirmText("");
    setError(null);
    onClose();
  }

  async function handleConfirmDelete(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canDelete || deleting) return;

    setDeleting(true);
    setError(null);
    try {
      await api.deleteAccount();
      useStudyStore.getState().clearLocalData();
      clearAllDraftKeys();
      await useStudyStore.getState().switchUser(null);
      await refresh();
      setConfirmText("");
      onClose();
      router.replace("/login?deleted=1");
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause
          : new ApiError({
              code: "internal",
              message: "Could not delete your account. Please try again.",
              status: 0,
              retryable: true,
            })
      );
      setDeleting(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      busy={deleting}
      title="Delete account"
      description="This permanently removes your account and study records. This action cannot be undone."
      icon={<Trash2 size={18} className="text-status-alert" />}
    >
      <form onSubmit={(e) => void handleConfirmDelete(e)} className="space-y-4">
        <div className="space-y-2 rounded-[10px] border border-border-default bg-subtle p-3.5 text-xs leading-relaxed text-ink-secondary">
          <p className="font-semibold text-ink">What will be permanently deleted:</p>
          <ul className="list-disc space-y-1 pl-4">
            <li>Your login credentials, email address, and profile settings</li>
            <li>All graded essays, scores, highlights, and scratchpads</li>
            <li>All Practice Lab study packs and flashcard progress</li>
            <li>All sprint sessions, Mini Mock Bar reports, and generated problems</li>
            <li>Your daily usage history and local drafts on this device</li>
          </ul>
          <p className="pt-1 text-ink-muted">
            Payment transaction records are kept without your identity or email address for accounting and legal compliance.
          </p>
        </div>

        {error && (
          <Notice
            tone="error"
            onRetry={error.retryable ? () => setError(null) : undefined}
            retryLabel="Dismiss"
          >
            {error.message}
          </Notice>
        )}

        <TextField
          label="Type DELETE to confirm"
          name="deleteConfirm"
          autoComplete="off"
          spellCheck={false}
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          disabled={deleting}
          placeholder="DELETE"
          data-autofocus
        />

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <button
            type="button"
            disabled={deleting}
            onClick={handleClose}
            className="apple-btn-secondary min-h-[44px] w-full px-4 text-[13px] font-medium disabled:opacity-60 sm:h-10 sm:min-h-0 sm:w-auto"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canDelete || deleting}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-status-alert px-4 text-[13px] font-semibold text-white transition hover:opacity-90 active:scale-[0.98] disabled:opacity-45 sm:h-10 sm:min-h-0 sm:w-auto"
          >
            {deleting ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Deleting account…
              </>
            ) : (
              "Delete account"
            )}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
