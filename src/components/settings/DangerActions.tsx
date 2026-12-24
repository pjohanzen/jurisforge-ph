"use client";

import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { useAppFeedback } from "@/components/AppShell";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { TextField } from "@/components/ui/TextField";
import { ApiError, api } from "@/lib/api/client";
import { useStudyStore } from "@/lib/store";

const TRIGGER =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] px-4 text-[13px] font-medium text-status-alert transition hover:bg-[var(--status-alert-bg)] sm:min-h-[36px]";
const CONFIRM =
  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[10px] bg-[var(--status-alert)] px-4 text-[13px] font-semibold text-white transition disabled:opacity-50 dark:text-black sm:h-10 sm:min-h-0";
const CANCEL =
  "apple-btn-secondary min-h-[44px] px-4 text-[13px] font-medium disabled:opacity-60 sm:h-10 sm:min-h-0";
const FOOTER = "mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end";

export function ClearDeviceData() {
  const { notify } = useAppFeedback();
  const clearLocalData = useStudyStore((s) => s.clearLocalData);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={TRIGGER}>
        <Trash2 size={14} aria-hidden="true" />
        Clear data on this device
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        icon={<Trash2 size={18} aria-hidden="true" />}
        title="Clear all data on this device?"
        description="There is no copy anywhere else, so this cannot be undone."
      >
        <p className="text-[13.5px] leading-relaxed text-ink-secondary">
          This removes your essays, scores, drafts, study packs, generated questions and settings
          from this browser.
        </p>
        <div className={FOOTER}>
          <button type="button" onClick={() => setOpen(false)} className={CANCEL}>
            Keep my data
          </button>
          <button
            type="button"
            onClick={() => {
              clearLocalData();
              setOpen(false);
              notify("Data on this device cleared");
            }}
            className={CONFIRM}
          >
            Clear data
          </button>
        </div>
      </Dialog>
    </>
  );
}

export function DeleteAccount() {
  const clearLocalData = useStudyStore((s) => s.clearLocalData);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  function close() {
    setOpen(false);
    setTyped("");
    setError(null);
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await api.deleteAccount();
      clearLocalData();
      // A full page load drops every trace of the account from memory.
      window.location.assign("/login?deleted=1");
    } catch (cause) {
      setBusy(false);
      setError(
        cause instanceof ApiError
          ? cause
          : new ApiError({
              code: "internal",
              message: "We couldn't delete your account. Please try again.",
              status: 0,
              retryable: true,
            })
      );
    }
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={TRIGGER}>
        <Trash2 size={14} aria-hidden="true" />
        Delete account
      </button>
      <Dialog
        open={open}
        onClose={close}
        busy={busy}
        icon={<Trash2 size={18} aria-hidden="true" />}
        title="Delete your account?"
        description="This happens right away and cannot be undone."
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (typed === "DELETE" && !busy) void remove();
          }}
          className="space-y-4"
        >
          <ul className="list-disc space-y-1 pl-5 text-[13.5px] leading-relaxed text-ink-secondary">
            <li>Your sign-in, profile and settings</li>
            <li>Every essay, score, draft, sprint and report card</li>
            <li>Your study packs and generated questions</li>
            <li>Any days of Pro you have left</li>
          </ul>
          <p className="text-[13px] leading-relaxed text-ink-secondary">
            Payment records are kept for accounting, without your identity.
          </p>
          {error && <Notice>{error.message}</Notice>}
          <TextField
            label="Type DELETE to confirm"
            name="confirm"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            disabled={busy}
          />
          <div className={FOOTER}>
            <button type="button" onClick={close} disabled={busy} className={CANCEL}>
              Keep my account
            </button>
            <button type="submit" disabled={typed !== "DELETE" || busy} className={CONFIRM}>
              {busy ? (
                <>
                  <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                  Deleting…
                </>
              ) : (
                "Delete account"
              )}
            </button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
