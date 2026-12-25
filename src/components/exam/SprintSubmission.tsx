"use client";

import Link from "next/link";
import { Flag, Loader2, Send } from "lucide-react";
import { formatResetTime } from "@/components/exam/exam-helpers";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import type { ApiError } from "@/lib/api/client";

export interface SprintItemSummary {
  questionId: string;
  subject: string;
  words: number;
  flagged: boolean;
  graded: boolean;
}

/** Why the last attempt to grade or close the booklet did not finish. */
export interface SprintFailure {
  error?: ApiError;
  /** Questions whose earlier text the server had already graded. */
  earlier: { label: string; attemptId: string }[];
}

const secondary =
  "apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-3.5 text-xs font-semibold disabled:opacity-60 sm:min-h-[34px]";
const primary =
  "apple-btn-primary inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-60 sm:min-h-[34px]";

const labels = (items: SprintItemSummary[], match: (item: SprintItemSummary) => boolean) =>
  items.flatMap((item, index) => (match(item) ? [`Q${index + 1}`] : [])).join(", ");

export function SprintSubmitDialog({
  open,
  items,
  timeLeft,
  timeUp,
  overLimit,
  onClose,
  onJump,
  onSubmit,
}: {
  open: boolean;
  items: SprintItemSummary[];
  timeLeft: string;
  timeUp: boolean;
  /** Labels of answers too long to be graded. */
  overLimit: string;
  onClose: () => void;
  onJump: (index: number) => void;
  onSubmit: () => void;
}) {
  const unanswered = labels(items, (i) => i.words === 0);
  const flagged = labels(items, (i) => i.flagged);
  const toGrade = items.filter((i) => !i.graded).length;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={timeUp ? "Time is up" : "Submit entire exam booklet?"}
      description={
        timeUp
          ? "Your text is kept. Submit it when you are ready."
          : "Each answer is graded on the four ALAC pillars."
      }
    >
      <p className="font-mono-tabular text-xs text-ink-secondary">{timeLeft} remaining</p>

      {(unanswered || flagged) && (
        <div className="mt-3">
          <Notice tone="caution">
            {unanswered && <span className="block">Unanswered: {unanswered}. A blank answer scores 0.</span>}
            {flagged && <span className="block">Flagged: {flagged}.</span>}
          </Notice>
        </div>
      )}
      {overLimit && (
        <div className="mt-3">
          <Notice>{overLimit} is too long to be graded. Shorten it before you submit.</Notice>
        </div>
      )}

      <ul className="mt-4 max-h-52 space-y-1.5 overflow-y-auto">
        {items.map((item, index) => (
          <li key={item.questionId}>
            <button
              type="button"
              onClick={() => onJump(index)}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[6px] border border-border-default bg-canvas px-3 py-2 text-left text-xs hover:border-border-strong hover:bg-subtle sm:min-h-0"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="font-mono-tabular font-semibold text-accent-legal">Q{index + 1}</span>
                <span className="truncate font-medium text-ink">{item.subject}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2 font-mono-tabular text-[11px]">
                {item.flagged && (
                  <span className="inline-flex items-center gap-1 text-status-caution">
                    <Flag size={9} fill="currentColor" aria-hidden="true" /> Flagged
                  </span>
                )}
                <span className={item.words ? "text-ink-secondary" : "text-status-alert"}>
                  {item.graded ? "Graded" : item.words ? `${item.words}w` : "Unanswered"}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" data-autofocus onClick={onClose} className={secondary}>
          Return to booklet
        </button>
        <button type="button" disabled={Boolean(overLimit)} onClick={onSubmit} className={primary}>
          <Send size={12} aria-hidden="true" />
          {toGrade === 0 ? "Finish booklet" : `Grade ${toGrade} ${toGrade === 1 ? "answer" : "answers"}`}
        </button>
      </div>
    </Dialog>
  );
}

/** Shown once some essays are graded or a submission failed, until the booklet is closed. */
export function SprintGradeStatus({
  items,
  failure,
  finishing,
  signInHref,
  onRetry,
  onFinish,
  onUpgrade,
}: {
  items: SprintItemSummary[];
  failure: SprintFailure | null;
  finishing: boolean;
  signInHref: string;
  onRetry: () => void;
  onFinish: () => void;
  onUpgrade: (error: ApiError) => void;
}) {
  const ungraded = labels(items, (i) => !i.graded);
  const error = failure?.error;
  const quota = error?.code === "quota_exceeded";
  const resets = formatResetTime(error?.resetAt);

  return (
    <Notice
      tone={!error || quota ? "caution" : "error"}
      title={ungraded ? `Not graded yet: ${ungraded}` : "All answers are graded"}
      action={
        <div className="flex flex-wrap gap-2">
          {error?.code === "unauthenticated" && (
            <Link href={signInHref} className={secondary}>
              Sign in
            </Link>
          )}
          {quota && error && (
            <button type="button" onClick={() => onUpgrade(error)} className={secondary}>
              See upgrade options
            </button>
          )}
          <button type="button" onClick={onRetry} disabled={finishing} className={primary}>
            {finishing && <Loader2 size={13} className="animate-spin" aria-hidden="true" />}
            {finishing ? "Finishing…" : ungraded ? `Grade ${ungraded}` : "Open report card"}
          </button>
          {ungraded && (
            <button type="button" onClick={onFinish} disabled={finishing} className={secondary}>
              Finish without grading
            </button>
          )}
        </div>
      }
    >
      {error && <span className="block">{error.message}</span>}
      {resets && <span className="block">Your limit resets {resets}.</span>}
      {ungraded && <span className="block">Your answers are safe here.</span>}
      {failure?.earlier.map((item) => (
        <span key={item.attemptId} className="block">
          An earlier version of {item.label} was already graded.{" "}
          <Link href={`/review/${item.attemptId}`} className="font-semibold underline">
            View that review
          </Link>
          . Grade again to include your later edits.
        </span>
      ))}
    </Notice>
  );
}

export function SprintFinishDialog({
  open,
  items,
  tooLong,
  onClose,
  onConfirm,
}: {
  open: boolean;
  items: SprintItemSummary[];
  /** Labels of answers the account cannot hold. Their text stays on this device only. */
  tooLong: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onClose={onClose} title="Finish with ungraded answers?">
      <p className="text-[13.5px] leading-relaxed text-ink-secondary">
        {labels(items, (i) => !i.graded)} will be left out of your report card and marked Not graded.
        You cannot grade a finished booklet. Your text is kept with it.
        {tooLong && ` The text of ${tooLong} is too long for your account and stays on this device only.`}
      </p>
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" data-autofocus onClick={onClose} className={secondary}>
          Keep booklet open
        </button>
        <button type="button" onClick={onConfirm} className={primary}>
          Finish booklet
        </button>
      </div>
    </Dialog>
  );
}
