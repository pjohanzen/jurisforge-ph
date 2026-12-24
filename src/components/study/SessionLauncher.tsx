"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Gavel, Loader2 } from "lucide-react";
import { useAppFeedback } from "@/components/AppShell";
import { useUpgrade } from "@/components/billing/UpgradeProvider";
import { useSession } from "@/components/session/SessionProvider";
import { Dialog } from "@/components/ui/Dialog";
import { ApiError, api } from "@/lib/api/client";
import { useStudyStore } from "@/lib/store";
import type { ExamMode, SpjiSubjectId } from "@/lib/types/domain";
import { getRemainingUsage } from "./study-helpers";

export type SessionKind = "SPRINT_3" | "MOCK_BAR_6";

export interface LaunchSessionOptions {
  mode?: ExamMode;
  focusSubjectId?: SpjiSubjectId;
  buttonKey?: string;
  bypassQuotaPrompt?: boolean;
}

interface PendingMiniMock {
  options: LaunchSessionOptions;
  remaining: number;
}

export function useSessionLauncher() {
  const router = useRouter();
  const { notify } = useAppFeedback();
  const { me, isDemo, isPro } = useSession();
  const { openUpgrade } = useUpgrade();
  const profile = useStudyStore((s) => s.profile);
  const addSession = useStudyStore((s) => s.addSession);

  const launchingRef = useRef(false);
  const lastArgsRef = useRef<{
    kind: SessionKind;
    options: LaunchSessionOptions;
  } | null>(null);

  const [launchingKey, setLaunchingKey] = useState<string | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [pendingMiniMock, setPendingMiniMock] =
    useState<PendingMiniMock | null>(null);

  const launchSession = useCallback(
    async (kind: SessionKind, options: LaunchSessionOptions = {}) => {
      if (launchingRef.current) return;

      const key =
        options.buttonKey ??
        (options.focusSubjectId ? `${kind}:${options.focusSubjectId}` : kind);

      // On Free in live mode, a Mini Mock needs 6 AI essays. Warn before starting if fewer remain.
      if (
        kind === "MOCK_BAR_6" &&
        !options.bypassQuotaPrompt &&
        !isDemo &&
        !isPro
      ) {
        const remaining = getRemainingUsage(me?.usage, "grade");
        if (remaining !== null && remaining < 6) {
          setPendingMiniMock({ options: { ...options, buttonKey: key }, remaining });
          return;
        }
      }

      launchingRef.current = true;
      lastArgsRef.current = { kind, options: { ...options, buttonKey: key } };
      setLaunchingKey(key);
      setError(null);
      setPendingMiniMock(null);

      try {
        const res = await api.createSession({
          kind,
          mode: options.mode ?? profile.defaultMode,
          focusSubjectId: options.focusSubjectId,
        });
        addSession(res.session);
        notify(
          kind === "MOCK_BAR_6"
            ? "6-Subject Mini Mock ready."
            : "3-Question Bar Sprint ready."
        );
        router.push(`/sprint/${res.session.id}`);
      } catch (cause) {
        const apiErr =
          cause instanceof ApiError
            ? cause
            : new ApiError({
                code: "internal",
                message: "Could not start the timed session. Please try again.",
                status: 0,
                retryable: true,
              });
        setError(apiErr);
        if (apiErr.code === "quota_exceeded") {
          openUpgrade(apiErr);
        }
      } finally {
        launchingRef.current = false;
        setLaunchingKey(null);
      }
    },
    [
      isDemo,
      isPro,
      me?.usage,
      profile.defaultMode,
      addSession,
      notify,
      router,
      openUpgrade,
    ]
  );

  const retryLaunch = useCallback(() => {
    const last = lastArgsRef.current;
    if (!last) return;
    void launchSession(last.kind, {
      ...last.options,
      bypassQuotaPrompt: true,
    });
  }, [launchSession]);

  const confirmMiniMock = useCallback(() => {
    if (!pendingMiniMock) return;
    void launchSession("MOCK_BAR_6", {
      ...pendingMiniMock.options,
      bypassQuotaPrompt: true,
    });
  }, [pendingMiniMock, launchSession]);

  const cancelMiniMock = useCallback(() => {
    setPendingMiniMock(null);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    launchSession,
    retryLaunch,
    launchingKey,
    isLaunching: launchingKey !== null,
    error,
    clearError,
    pendingMiniMock,
    confirmMiniMock,
    cancelMiniMock,
    openUpgrade,
  };
}

export function MiniMockQuotaDialog({
  pending,
  busy,
  onConfirm,
  onCancel,
  onUpgrade,
}: {
  pending: PendingMiniMock | null;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  onUpgrade: () => void;
}) {
  const remaining = pending?.remaining ?? 0;
  const essayWord = remaining === 1 ? "AI essay" : "AI essays";

  return (
    <Dialog
      open={pending !== null}
      onClose={onCancel}
      busy={busy}
      icon={<Gavel size={18} aria-hidden="true" />}
      title="Fewer than 6 AI essays left today"
      description="A 6-Subject Mini Mock uses 6 AI essay grades on the Free plan."
    >
      <p className="text-[13.5px] leading-relaxed text-ink-secondary">
        {remaining === 0
          ? "You have 0 AI essays left today on the Free plan. You can still start the Mini Mock to draft your answers, or upgrade to Pro to grade all 6 essays today."
          : `You have ${remaining} ${essayWord} left today on the Free plan. You can still start the Mini Mock and grade up to ${remaining} ${essayWord} today, or upgrade to Pro to grade all 6.`}
      </p>

      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
        <button
          type="button"
          disabled={busy}
          onClick={onCancel}
          className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-4 text-[13px] font-medium disabled:opacity-60 sm:h-10 sm:min-h-0"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            onCancel();
            onUpgrade();
          }}
          className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-4 text-[13px] font-semibold text-accent-primary disabled:opacity-60 sm:h-10 sm:min-h-0"
        >
          View Pro plans
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 px-4 text-[13px] font-semibold disabled:opacity-60 sm:h-10 sm:min-h-0"
        >
          {busy ? (
            <>
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
              Starting…
            </>
          ) : (
            "Start Mini Mock anyway"
          )}
        </button>
      </div>
    </Dialog>
  );
}
