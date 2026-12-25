import { AlertCircle, Info, Loader2 } from "lucide-react";

const TONES = {
  error: "border-[var(--status-alert)]/30 bg-[var(--status-alert-bg)] text-status-alert",
  caution: "border-[var(--status-caution)]/30 bg-[var(--status-caution-bg)] text-ink",
  info: "border-border-default bg-subtle text-ink-secondary",
} as const;

/** Inline message for failures, limits and setup states. Pass onRetry when trying again can work. */
export function Notice({
  tone = "error",
  title,
  children,
  onRetry,
  retrying = false,
  retryLabel = "Try again",
  action,
  layout = "inline",
}: {
  tone?: keyof typeof TONES;
  title?: string;
  children: React.ReactNode;
  onRetry?: () => void;
  retrying?: boolean;
  retryLabel?: string;
  action?: React.ReactNode;
  /** "stacked" keeps the action below the text in narrow containers at every width. */
  layout?: "inline" | "stacked";
}) {
  const Icon = tone === "info" ? Info : AlertCircle;
  const stacked = layout === "stacked";
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex flex-col gap-3 rounded-[10px] border px-3 py-2.5 text-[13px] leading-relaxed ${
        stacked ? "" : "sm:flex-row sm:items-center sm:justify-between"
      } ${TONES[tone]}`}
    >
      <div className="flex min-w-0 items-start gap-2">
        <Icon size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          {title && <p className="font-semibold">{title}</p>}
          <div>{children}</div>
        </div>
      </div>
      {(onRetry || action) && (
        <div className="flex shrink-0 gap-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={retrying}
              className="apple-btn-secondary inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 px-3 text-xs font-semibold disabled:opacity-60 sm:min-h-[34px] sm:flex-none"
            >
              {retrying && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
              {retryLabel}
            </button>
          )}
          {action}
        </div>
      )}
    </div>
  );
}
