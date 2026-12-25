"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { AccountUnavailableNotice } from "@/components/session/AccountUnavailableNotice";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import type { ApiError } from "@/lib/api/client";
import { sensitiveContentNote } from "@/lib/corpus/content-flags";
import type { ExamQuestion } from "@/lib/types/domain";

/** Full-page loading state for the exam and review screens. */
export function ExamSkeleton({ label }: { label: string }) {
  return (
    <main className="min-h-[100dvh] bg-canvas px-4 py-4 sm:px-8">
      <AccountUnavailableNotice className="mx-auto mb-4 max-w-[1260px]" />
      <SkeletonGroup label={label} className="mx-auto max-w-[1260px] space-y-4">
        <Skeleton className="h-12 w-full" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-[60dvh] w-full" />
          <Skeleton className="hidden h-[60dvh] w-full lg:block" />
        </div>
      </SkeletonGroup>
    </main>
  );
}

export function ExamNotFound({
  title,
  children,
  href,
  action,
}: {
  title: string;
  children: React.ReactNode;
  href: string;
  action: string;
}) {
  return (
    <main className="grid min-h-[100dvh] place-items-center bg-canvas px-4 text-ink">
      <EmptyState
        title={title}
        action={
          <Link
            href={href}
            className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center px-4 text-xs font-semibold sm:w-auto"
          >
            {action}
          </Link>
        }
      >
        {children}
      </EmptyState>
    </main>
  );
}

export function ExamLoadError({
  error,
  onRetry,
  path,
}: {
  error: ApiError;
  onRetry: () => void;
  /** This page, so signing in brings the student back to it. */
  path: string;
}) {
  return (
    <main className="grid min-h-[100dvh] place-items-center bg-canvas px-4 text-ink">
      <div className="w-full max-w-md">
        <Notice
          title="This page could not be loaded"
          onRetry={error.retryable ? onRetry : undefined}
          action={
            error.code === "unauthenticated" ? (
              <Link
                href={`/login?next=${encodeURIComponent(path)}`}
                className="apple-btn-secondary inline-flex min-h-[44px] items-center px-3 text-xs font-semibold sm:min-h-[34px]"
              >
                Sign in
              </Link>
            ) : undefined
          }
        >
          {error.message}
        </Notice>
      </div>
    </main>
  );
}

/** Where the question came from. SC Bar items link the paper and claim no official answer. */
export function ExamSourceLine({ question }: { question: ExamQuestion }) {
  const contentNote = sensitiveContentNote(question.id);
  return (
    <>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-muted">
        <span className="font-mono font-medium text-ink-secondary">{question.sourceLabel}</span>
        {question.sourceType === "SC_BAR" && (
          <>
            {question.sourceUrl && (
              <a
                href={question.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1 font-medium text-accent-primary hover:underline sm:min-h-0"
              >
                Official questionnaire (PDF) <ExternalLink size={10} aria-hidden="true" />
              </a>
            )}
            <span>The Court publishes no official answer.</span>
          </>
        )}
      </p>
      {contentNote && (
        <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">{contentNote}</p>
      )}
    </>
  );
}
