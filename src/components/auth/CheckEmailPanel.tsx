"use client";

import { useEffect, useState } from "react";
import { Loader2, Mail } from "lucide-react";
import { Notice } from "@/components/ui/Notice";

const RESEND_COOLDOWN_SECONDS = 60;

export function CheckEmailPanel({
  title,
  message,
  email,
  onResend,
  onUseAnotherEmail,
}: {
  title: string;
  message: string;
  email: string;
  onResend: () => Promise<string | null>;
  onUseAnotherEmail?: () => void;
}) {
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const [resending, setResending] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  async function handleResend() {
    if (resending || cooldown > 0) return;
    setResending(true);
    setError(null);
    setStatusNote(null);
    try {
      const err = await onResend();
      if (err) {
        setError(err);
      } else {
        setStatusNote("Another email has been sent. Check your inbox and spam folder.");
        setCooldown(RESEND_COOLDOWN_SECONDS);
      }
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-[10px] border border-border-default bg-subtle p-4">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[9px] bg-accent-soft text-accent-primary">
          <Mail size={17} />
        </span>
        <div className="min-w-0">
          <h2 className="text-[14.5px] font-semibold text-ink">{title}</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-secondary">
            {message}
          </p>
          <p className="mt-1.5 break-all font-mono text-xs text-ink">{email}</p>
        </div>
      </div>

      {statusNote && <Notice tone="info">{statusNote}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          disabled={resending || cooldown > 0}
          onClick={() => void handleResend()}
          className="apple-btn-secondary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-4 text-[13px] font-semibold text-ink disabled:opacity-60 sm:h-10 sm:min-h-0"
        >
          {resending ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              Sending email…
            </>
          ) : cooldown > 0 ? (
            `Resend email in ${cooldown}s`
          ) : (
            "Resend email"
          )}
        </button>

        {onUseAnotherEmail && (
          <button
            type="button"
            onClick={onUseAnotherEmail}
            className="min-h-[44px] w-full text-center text-xs font-medium text-ink-secondary hover:text-ink hover:underline sm:min-h-[34px]"
          >
            Use a different email address
          </button>
        )}
      </div>
    </div>
  );
}
