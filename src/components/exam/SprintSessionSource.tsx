"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ExamSkeleton } from "@/components/exam/ExamStatus";
import { AccountUnavailableNotice } from "@/components/session/AccountUnavailableNotice";
import { useSession } from "@/components/session/SessionProvider";
import { Notice } from "@/components/ui/Notice";
import { ApiError, api } from "@/lib/api/client";
import { useStudyStore } from "@/lib/store";
import type { ExamQuestion, ExamSprintSession } from "@/lib/types/domain";

const loadError = (cause: unknown) =>
  cause instanceof ApiError
    ? cause
    : new ApiError({
        code: "internal",
        message: "We couldn't load this booklet.",
        status: 0,
        retryable: true,
      });

/**
 * The booklet with exactly this id and its pinned questions. In live mode it can be missing
 * only because the library has not arrived, so ask the server before saying it does not exist.
 */
export function useSprintSession(sprintId: string) {
  const hasHydrated = useStudyStore((s) => s.hasHydrated);
  const sprint = useStudyStore((s) => s.sprints.find((item) => item.id === sprintId));
  const resolveQuestion = useStudyStore((s) => s.resolveQuestion);
  const { status, isDemo } = useSession();
  const [result, setResult] = useState<{ id: string; error?: ApiError } | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const ready = hasHydrated && status !== "loading";
  const wanted = ready && !sprint && !isDemo;

  useEffect(() => {
    if (!wanted) return;
    let cancelled = false;
    const userId = useStudyStore.getState().activeUserId;
    setResult(null);
    api.library().then(
      (library) => {
        const store = useStudyStore.getState();
        if (cancelled || store.activeUserId !== userId) return;
        const found = library.sessions.find((s) => s.id === sprintId);
        if (found) {
          store.addSession(found);
          library.attempts.filter((a) => a.sprintId === sprintId).forEach(store.saveAttempt);
        }
        setResult({ id: sprintId });
      },
      (cause: unknown) => {
        if (!cancelled) setResult({ id: sprintId, error: loadError(cause) });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [sprintId, wanted, retryCount]);

  const questions = useMemo(() => {
    if (!sprint) return [];
    const found = sprint.questionIds.map(
      (id) => sprint.questions?.find((q) => q.id === id) ?? resolveQuestion(id)
    );
    // All or nothing: a booklet never shows a substitute or a shortened paper.
    return found.every(Boolean) ? (found as ExamQuestion[]) : [];
  }, [sprint, resolveQuestion]);

  const retry = () => setRetryCount((n) => n + 1);

  if (!ready) return { state: "loading" as const, retry };
  if (sprint && questions.length > 0) return { state: "ready" as const, sprint, questions, retry };
  if (wanted) {
    if (result?.id !== sprintId) return { state: "loading" as const, retry };
    if (result.error) return { state: "error" as const, error: result.error, retry };
  }
  return { state: "not_found" as const, retry };
}

/** A booklet screen with no booklet to show still has one heading and one way forward. */
function SprintMessage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-[100dvh] place-items-center bg-canvas px-4 py-12 text-ink">
      <div className="w-full max-w-md text-center">
        <h1 className="serif text-2xl font-semibold text-ink">{title}</h1>
        <div className="mt-4 text-left">{children}</div>
      </div>
    </main>
  );
}

/** Everything a booklet screen shows while it has no booklet to show. */
export function SprintUnavailable({
  source,
  path,
}: {
  source:
    | { state: "loading" }
    | { state: "not_found" }
    | { state: "error"; error: ApiError; retry: () => void };
  path: string;
}) {
  if (source.state === "loading") return <ExamSkeleton label="Loading your booklet" />;
  if (source.state === "not_found") {
    return (
      <main className="grid min-h-[100dvh] place-items-center bg-canvas px-4 py-12 text-center text-ink">
        <div className="w-full max-w-md">
          <AccountUnavailableNotice className="mb-4 text-left" />
          <h1 className="serif text-2xl font-semibold text-ink">We could not find that booklet</h1>
          <p className="mt-2 text-sm leading-6 text-ink-secondary">
            The link may be old or mistyped. Nothing you wrote has been removed.
          </p>
          <Link
            href="/subjects"
            className="apple-btn-primary mt-6 inline-flex min-h-[44px] w-full items-center justify-center px-4 text-xs font-semibold sm:w-auto"
          >
            Start a new session
          </Link>
        </div>
      </main>
    );
  }
  if (source.error.code === "unauthenticated") {
    return (
      <SprintMessage title="Sign in to open this booklet">
        <Notice
          action={
            <Link
              href={`/login?next=${encodeURIComponent(path)}`}
              className="apple-btn-secondary inline-flex min-h-[44px] items-center px-3 text-xs font-semibold sm:min-h-[34px]"
            >
              Sign in
            </Link>
          }
        >
          {source.error.message}
        </Notice>
      </SprintMessage>
    );
  }
  return (
    <SprintMessage title="This booklet could not be loaded">
      <Notice onRetry={source.error.retryable ? source.retry : undefined}>{source.error.message}</Notice>
    </SprintMessage>
  );
}

export type ReadySprint = { sprint: ExamSprintSession; questions: ExamQuestion[] };
