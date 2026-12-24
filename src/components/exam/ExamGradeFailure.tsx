"use client";

import Link from "next/link";
import { formatResetTime } from "@/components/exam/exam-helpers";
import { Notice } from "@/components/ui/Notice";
import { ApiError } from "@/lib/api/client";
import type { GradeResponse } from "@/lib/contracts/api";

export type ExamFailure =
  | { kind: "api"; error: ApiError }
  /** The server had already graded an earlier version of this text. */
  | { kind: "earlier"; attemptId: string };

/** A reply counts only when it carries a real grade. Anything else is a failure. */
export function isGradeResponse(value: unknown): value is GradeResponse {
  const attempt = (value as Partial<GradeResponse> | null)?.attempt;
  return (
    typeof attempt?.id === "string" &&
    typeof attempt.answer === "string" &&
    typeof attempt.evaluation?.total_score === "number" &&
    typeof attempt.evaluation.legal_basis?.score === "number" &&
    typeof attempt.evaluation.application?.score === "number"
  );
}

export function gradeFailureFrom(cause: unknown): ExamFailure {
  return {
    kind: "api",
    error:
      cause instanceof ApiError
        ? cause
        : new ApiError({
            code: "internal",
            message: "We did not get a grade back. Please try again.",
            status: 0,
            retryable: true,
          }),
  };
}

const actionClass =
  "apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-semibold sm:min-h-[34px]";

export function ExamGradeFailure({
  failure,
  onRetry,
  onUpgrade,
  onSignIn,
  signInHref,
}: {
  failure: ExamFailure;
  onRetry: () => void;
  onUpgrade: (error: ApiError) => void;
  onSignIn: () => void;
  signInHref: string;
}) {
  if (failure.kind === "earlier") {
    return (
      <Notice
        tone="caution"
        title="An earlier version was already graded"
        action={
          <Link href={`/review/${failure.attemptId}`} className={actionClass}>
            View that review
          </Link>
        }
      >
        Your later edits are still here. Submit again to grade them.
      </Notice>
    );
  }

  const { error } = failure;
  const quota = error.code === "quota_exceeded";
  const resets = formatResetTime(error.resetAt);
  return (
    <Notice
      tone={quota ? "caution" : "error"}
      title="Not graded. Your answer is safe here."
      onRetry={error.retryable && !quota ? onRetry : undefined}
      action={
        error.code === "unauthenticated" ? (
          <Link href={signInHref} onClick={onSignIn} className={actionClass}>
            Sign in
          </Link>
        ) : quota ? (
          <button type="button" onClick={() => onUpgrade(error)} className={actionClass}>
            See upgrade options
          </button>
        ) : undefined
      }
    >
      <span>{error.message}</span>
      {resets && <span className="block">Your limit resets {resets}.</span>}
    </Notice>
  );
}
