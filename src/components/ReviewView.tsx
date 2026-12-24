"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpenCheck,
  BookText,
  Check,
  CheckCircle2,
  CircleAlert,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  RotateCcw,
  Scale,
  TrendingUp,
} from "lucide-react";
import { useAppFeedback } from "@/components/AppShell";
import { useUpgrade } from "@/components/billing/UpgradeProvider";
import { CodalDrawer } from "@/components/CodalDrawer";
import {
  deleteRewriteDraft,
  generateAttemptId,
  loadRewriteDraft,
  saveRewriteDraft,
} from "@/components/exam/draft-storage";
import {
  buildClientQuestionPayload,
  countWords,
  formatResetTime,
} from "@/components/exam/exam-helpers";
import { GradingLoadingPanel } from "@/components/exam/GradingLoadingPanel";
import { CodalCat } from "@/components/mascot/CodalCat";
import { useMascot } from "@/components/mascot/MascotProvider";
import { useSession } from "@/components/session/SessionProvider";
import { ThemeToggle } from "@/components/ThemeProvider";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import { ApiError, api } from "@/lib/api/client";
import { useStudyStore } from "@/lib/store";
import { sampleQuestions } from "@/lib/syllabus/ph-subjects";
import type { AlacEvaluation, ExamQuestion } from "@/lib/types/domain";

function isValidAlacEvaluation(value: unknown): value is AlacEvaluation {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  if ("error" in obj) return false;
  if (typeof obj.total_score !== "number" || !Number.isFinite(obj.total_score)) {
    return false;
  }
  const hasPillar = (key: string) => {
    const p = obj[key];
    return (
      Boolean(p) &&
      typeof p === "object" &&
      typeof (p as Record<string, unknown>).score === "number" &&
      typeof (p as Record<string, unknown>).status === "string" &&
      typeof (p as Record<string, unknown>).feedback === "string"
    );
  };
  return (
    hasPillar("categorical_answer") &&
    hasPillar("legal_basis") &&
    hasPillar("application") &&
    hasPillar("conclusion")
  );
}

export default function ReviewView({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const { notify } = useAppFeedback();
  const { setUsage } = useSession();
  const { openUpgrade } = useUpgrade();
  const {
    setMascotState,
    setInlineVisible,
    addEnergy,
    showCompanion,
    hydrated: mascotHydrated,
  } = useMascot();
  const showCat = !mascotHydrated || showCompanion;

  useEffect(() => {
    setInlineVisible("review-inline", showCat);
    return () => setInlineVisible("review-inline", false);
  }, [showCat, setInlineVisible]);

  const hasHydrated = useStudyStore((s) => s.hasHydrated);
  const activeUserId = useStudyStore((s) => s.activeUserId);
  const attempts = useStudyStore((s) => s.attempts);
  const saveAttempt = useStudyStore((s) => s.saveAttempt);
  const toggleBookmark = useStudyStore((s) => s.toggleBookmark);
  const resolveQuestion = useStudyStore((s) => s.resolveQuestion);

  const attempt = useMemo(
    () => attempts.find((a) => a.id === attemptId),
    [attempts, attemptId]
  );

  const localQuestion = attempt ? resolveQuestion(attempt.questionId) : undefined;
  const [fetchedQuestion, setFetchedQuestion] = useState<ExamQuestion | null>(
    null
  );
  const [questionLoading, setQuestionLoading] = useState(false);

  useEffect(() => {
    if (!attempt || localQuestion) {
      setFetchedQuestion(null);
      setQuestionLoading(false);
      return;
    }

    let cancelled = false;
    setQuestionLoading(true);
    api
      .question(attempt.questionId)
      .then((res) => {
        if (!cancelled) {
          setFetchedQuestion(res.question);
          setQuestionLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFetchedQuestion(null);
          setQuestionLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [attempt, localQuestion]);

  const question = localQuestion ?? fetchedQuestion;

  const evaluation = useMemo(
    () =>
      attempt && isValidAlacEvaluation(attempt.evaluation)
        ? attempt.evaluation
        : null,
    [attempt]
  );

  const parentAttempt = useMemo(() => {
    if (!attempt?.parentAttemptId) return undefined;
    return attempts.find((a) => a.id === attempt.parentAttemptId);
  }, [attempt, attempts]);

  const previousScore = useMemo(() => {
    if (
      parentAttempt &&
      isValidAlacEvaluation(parentAttempt.evaluation)
    ) {
      return parentAttempt.evaluation.total_score;
    }
    return typeof attempt?.previousScore === "number"
      ? attempt.previousScore
      : null;
  }, [parentAttempt, attempt?.previousScore]);

  const [rewrite, setRewrite] = useState("");
  const [regrading, setRegrading] = useState(false);
  const [regradeError, setRegradeError] = useState<ApiError | null>(null);
  const [activeTab, setActiveTab] = useState<"rewrite" | "reference" | "yours">(
    "rewrite"
  );
  const [copied, setCopied] = useState(false);
  const [codalsOpen, setCodalsOpen] = useState(false);

  const pendingRewriteIdRef = useRef<string | undefined>(undefined);
  const hydratedRewriteRef = useRef(false);

  // Restore saved rewrite draft (survives refreshes and failed re-grade attempts).
  useEffect(() => {
    if (!attempt) return;
    hydratedRewriteRef.current = false;
    setRegradeError(null);
    const saved = loadRewriteDraft(activeUserId, attempt.id);
    if (saved) {
      setRewrite(saved.text);
      pendingRewriteIdRef.current = saved.attemptId;
    } else {
      setRewrite(attempt.answer);
      pendingRewriteIdRef.current = undefined;
    }
    hydratedRewriteRef.current = true;
  }, [attempt, activeUserId]);

  // Persist rewrite text as the user edits.
  useEffect(() => {
    if (!attempt || !hydratedRewriteRef.current) return;
    if (rewrite === attempt.answer && !pendingRewriteIdRef.current) return;
    const id = setTimeout(() => {
      saveRewriteDraft(activeUserId, attempt.id, {
        text: rewrite,
        attemptId: pendingRewriteIdRef.current,
      });
    }, 400);
    return () => clearTimeout(id);
  }, [rewrite, attempt, activeUserId]);

  useEffect(() => {
    if (regrading) {
      setMascotState("analyzing", {
        message: "Checking Categorical Answer, Legal Basis, and Application...",
      });
      return () => setMascotState(null);
    }
  }, [regrading, setMascotState]);

  useEffect(() => {
    if (!regrading && evaluation && evaluation.total_score >= 7.5) {
      addEnergy(3, false);
      setMascotState("passed", {
        message: `Passing score: ${evaluation.total_score.toFixed(1)} / 10.`,
        durationMs: 4500,
      });
    }
  }, [regrading, evaluation, setMascotState, addEnergy]);

  const rewriteWordCount = useMemo(() => countWords(rewrite), [rewrite]);

  const handleRegrade = useCallback(async () => {
    if (!attempt || !evaluation || regrading) return;
    if (!rewrite.trim()) {
      notify("Write a revised answer before re-grading", { tone: "info" });
      return;
    }

    const prior = evaluation.total_score;
    const newAttemptId = pendingRewriteIdRef.current ?? generateAttemptId();
    pendingRewriteIdRef.current = newAttemptId;

    // Persist rewrite text and UUID before the request so failures/refreshes keep both.
    saveRewriteDraft(activeUserId, attempt.id, {
      text: rewrite,
      attemptId: newAttemptId,
    });

    setRegradeError(null);
    setRegrading(true);

    try {
      const response = await api.grade({
        attemptId: newAttemptId,
        questionId: attempt.questionId,
        question: question ? buildClientQuestionPayload(question) : undefined,
        answer: rewrite,
        scratchpad: attempt.scratchpad,
        highlights: attempt.highlights,
        timeSpentSeconds: attempt.timeSpentSeconds,
        mode: attempt.mode ?? "SC_BAR",
        parentAttemptId: attempt.id,
      });

      if (!isValidAlacEvaluation(response.attempt?.evaluation)) {
        throw new ApiError({
          code: "internal",
          message:
            "Received an incomplete grade response. Please try again. Your rewrite is saved.",
          status: 500,
          retryable: true,
        });
      }

      const newAttempt = {
        ...response.attempt,
        parentAttemptId: response.attempt.parentAttemptId ?? attempt.id,
        previousScore: response.attempt.previousScore ?? prior,
      };

      // Original attempt remains untouched; save the newly created rewrite attempt.
      saveAttempt(newAttempt);
      setUsage(response.usage);
      pendingRewriteIdRef.current = undefined;
      deleteRewriteDraft(activeUserId, attempt.id);

      const diff = Number(
        (response.attempt.evaluation.total_score - prior).toFixed(1)
      );
      notify(
        diff > 0
          ? `Score improved by +${diff.toFixed(1)} points`
          : diff === 0
            ? "Rewrite graded at the same score"
            : `Rewrite graded at ${response.attempt.evaluation.total_score.toFixed(1)} / 10`
      );

      router.push(`/review/${newAttempt.id}`);
    } catch (cause) {
      const apiErr =
        cause instanceof ApiError
          ? cause
          : new ApiError({
              code: "internal",
              message:
                "Could not grade your rewrite. Your text is saved on this device.",
              status: 0,
              retryable: true,
            });
      setRegradeError(apiErr);
      if (apiErr.code === "quota_exceeded") {
        openUpgrade(apiErr);
      }
    } finally {
      setRegrading(false);
    }
  }, [
    attempt,
    evaluation,
    regrading,
    rewrite,
    activeUserId,
    question,
    saveAttempt,
    setUsage,
    notify,
    router,
    openUpgrade,
  ]);

  // Waiting for store hydration
  if (!hasHydrated) {
    return (
      <main className="min-h-screen bg-canvas px-4 py-10 text-ink sm:px-8">
        <SkeletonGroup
          label="Loading review report"
          className="mx-auto max-w-[1260px] space-y-6"
        >
          <Skeleton className="h-28 w-full" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        </SkeletonGroup>
      </main>
    );
  }

  // Unknown attempt id -> clear not-found state (never invent a grade)
  if (!attempt) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-4 py-12 text-ink">
        <div className="apple-card w-full max-w-lg p-6 sm:p-8">
          <EmptyState
            title="Review not found"
            mascot="idle"
            action={
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
                <Link
                  href="/history"
                  className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center px-4 text-xs font-semibold sm:min-h-[36px]"
                >
                  View attempt history
                </Link>
                <Link
                  href="/subjects"
                  className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-4 text-xs font-semibold sm:min-h-[36px]"
                >
                  Browse subjects
                </Link>
              </div>
            }
          >
            This graded attempt is not in your current workspace. It may have
            been deleted or belong to another account.
          </EmptyState>
        </div>
      </main>
    );
  }

  // Attempt exists but has no valid ALAC evaluation (never render an error body as a grade)
  if (!evaluation) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-4 py-12 text-ink">
        <div className="apple-card w-full max-w-lg space-y-4 p-6 sm:p-8">
          <h1 className="text-lg font-semibold text-ink">
            Grade unavailable
          </h1>
          <Notice tone="error">
            This attempt does not have a valid ALAC evaluation yet. Return to
            the exam room to submit and grade your answer.
          </Notice>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/exam/${encodeURIComponent(attempt.questionId)}`}
              className="apple-btn-primary inline-flex min-h-[44px] items-center gap-1.5 px-4 text-xs font-semibold sm:min-h-[36px]"
            >
              Open in exam room <ArrowRight size={13} />
            </Link>
            <Link
              href="/history"
              className="apple-btn-secondary inline-flex min-h-[44px] items-center px-4 text-xs font-semibold sm:min-h-[36px]"
            >
              Back to history
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const nextQuestion = question
    ? sampleQuestions[
        (sampleQuestions.findIndex((q) => q.id === question.id) + 1) %
          sampleQuestions.length
      ]
    : sampleQuestions[0];

  const isBookmarked = Boolean(attempt.bookmarked);
  const scoreDelta =
    previousScore !== null
      ? Number((evaluation.total_score - previousScore).toFixed(1))
      : null;

  const hasSuggestedAnswer = Boolean(question?.suggestedAnswer?.trim());
  const hasModelAnswer = Boolean(evaluation.model_answer?.trim());
  const hasReferenceTab = hasSuggestedAnswer || hasModelAnswer;

  const effectiveTab =
    activeTab === "reference" && !hasReferenceTab ? "rewrite" : activeTab;

  const referenceLabel = hasSuggestedAnswer
    ? "Reference answer"
    : "AI study answer";
  const referenceText = hasSuggestedAnswer
    ? (question?.suggestedAnswer ?? "")
    : (evaluation.model_answer ?? "");

  const comparisonText =
    effectiveTab === "rewrite"
      ? evaluation.improved_version_preserving_voice
      : effectiveTab === "reference"
        ? referenceText
        : attempt.answer;

  const pillars = [
    { label: "Categorical Answer", key: "categorical_answer" as const, max: 2 },
    { label: "Legal Basis", key: "legal_basis" as const, max: 3 },
    { label: "Application", key: "application" as const, max: 4 },
    { label: "Conclusion", key: "conclusion" as const, max: 1 },
  ];

  function copyComparison() {
    navigator.clipboard?.writeText(comparisonText);
    setCopied(true);
    notify("Copied answer to clipboard");
    setTimeout(() => setCopied(false), 1800);
  }

  const regradeResetLabel = formatResetTime(regradeError?.resetAt);
  const loginNextHref = `/login?next=${encodeURIComponent(`/review/${attempt.id}`)}`;

  return (
    <main className="min-h-screen w-full max-w-full overflow-x-clip bg-canvas text-ink">
      {/* FROSTED APPLE STICKY HEADER */}
      <header className="apple-chrome sticky top-0 z-30 border-b border-border-default">
        <div className="mx-auto flex h-14 max-w-[1260px] items-center justify-between gap-3 px-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2 text-sm font-semibold text-ink"
          >
            <Scale size={16} className="text-accent-legal" />
            <span>
              JurisForge{" "}
              <span className="font-mono text-xs font-normal text-ink-muted">
                PH
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <ThemeToggle compact />

            <button
              type="button"
              onClick={() => setCodalsOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-2.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:text-ink"
            >
              <BookText size={13} /> Codals
            </button>

            <button
              type="button"
              onClick={() => {
                toggleBookmark(attempt.id);
                notify(
                  isBookmarked
                    ? "Removed bookmark"
                    : "Bookmarked review to history"
                );
              }}
              className={`inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium transition ${
                isBookmarked
                  ? "border-accent-legal bg-subtle text-accent-legal"
                  : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
              }`}
            >
              <Bookmark
                size={12}
                fill={isBookmarked ? "currentColor" : "none"}
              />
              <span className="hidden sm:inline">
                {isBookmarked ? "Saved" : "Bookmark"}
              </span>
            </button>

            <Link
              href={`/exam/${encodeURIComponent(attempt.questionId)}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-2.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:text-ink"
            >
              <ArrowLeft size={12} /> Retake
            </Link>

            <Link
              href={`/exam/${encodeURIComponent(nextQuestion.id)}`}
              className="hidden h-8 items-center gap-1.5 rounded-[6px] bg-accent-primary px-3 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover md:inline-flex"
            >
              Next: {nextQuestion.subject} <ArrowRight size={12} />
            </Link>
          </div>
        </div>
      </header>

      {/* SCORE HEADER STRIP */}
      <section className="border-b border-border-default bg-surface">
        <div className="mx-auto flex max-w-[1260px] flex-col justify-between gap-4 px-5 py-6 sm:flex-row sm:items-end sm:px-8">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                ALAC X-Ray · {question?.subject ?? attempt.questionId}
              </p>
              {question?.sourceLabel && (
                <span className="rounded-[5px] border border-border-default bg-canvas px-2 py-0.5 text-[10.5px] font-medium text-ink-secondary">
                  {question.sourceLabel}
                </span>
              )}
              {question?.sourceType === "SC_BAR" && question.sourceUrl && (
                <a
                  href={question.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-accent-primary hover:underline"
                >
                  Official SC PDF <ExternalLink size={10} />
                </a>
              )}
            </div>
            <h1 className="serif mt-1 text-2xl font-medium tracking-[-0.02em] text-ink sm:text-[28px]">
              Examiner&apos;s Diagnostic Report
            </h1>
            <p className="mt-1 text-xs text-ink-secondary">
              {questionLoading
                ? "Loading question details..."
                : (question?.topic ?? `Question ${attempt.questionId}`)}{" "}
              · Submitted {new Date(attempt.createdAt).toLocaleDateString()}
              {parentAttempt && (
                <>
                  {" · "}
                  <Link
                    href={`/review/${encodeURIComponent(parentAttempt.id)}`}
                    className="font-medium text-accent-primary hover:underline"
                  >
                    Compare with previous attempt
                  </Link>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-4">
            {showCat && (
              <CodalCat
                state={evaluation.total_score >= 7.5 ? "passed" : "analyzing"}
                size={96}
                sizeClassName="h-[72px] w-[72px] sm:h-[88px] sm:w-[88px] lg:h-[96px] lg:w-[96px]"
                autoLateNight={false}
                ariaLabel={
                  evaluation.total_score >= 7.5
                    ? "Codal Cat celebrating a passing Bar score"
                    : "Codal Cat coaching you to lift your ALAC score"
                }
              />
            )}
            <div className="text-left sm:text-right">
              <div className="flex items-center gap-2 sm:justify-end">
                <span className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  Total Score
                </span>
                {scoreDelta !== null && (
                  <span
                    data-testid="score-delta-badge"
                    className={`inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                      scoreDelta > 0
                        ? "bg-[var(--status-pass-bg)] text-status-pass"
                        : scoreDelta < 0
                          ? "bg-[var(--status-alert-bg)] text-status-alert"
                          : "bg-subtle text-ink-secondary"
                    }`}
                  >
                    <TrendingUp size={10} />
                    {scoreDelta > 0
                      ? `+${scoreDelta.toFixed(1)}`
                      : scoreDelta.toFixed(1)}{" "}
                    vs {previousScore?.toFixed(1)}
                  </span>
                )}
              </div>
              <p className="font-mono-tabular mt-0.5 text-4xl font-semibold tracking-[-0.04em] text-ink">
                {evaluation.total_score.toFixed(1)}
                <span className="text-base font-normal text-ink-muted">
                  {" "}
                  / 10
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1260px] space-y-6 px-4 pb-24 pt-6 sm:px-6 md:pb-10 md:pt-7 lg:px-8">
        {/* DEMO STRUCTURAL CHECK BANNER */}
        {evaluation.source === "local_check" && (
          <Notice tone="caution">
            Demo check only. This looks at structure, not legal correctness.
          </Notice>
        )}

        {/* 4-PILLAR ALAC DIAGNOSTIC CARDS */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((pillar) => {
            const item = evaluation[pillar.key];
            const pct = Math.min(100, Math.round((item.score / pillar.max) * 100));
            const isAlert = item.status === "MISSING";
            const isCaution = item.status === "NEEDS_WORK";
            return (
              <div key={pillar.key} className="apple-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    {pillar.label}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      item.status === "PASS"
                        ? "bg-[var(--status-pass-bg)] text-status-pass"
                        : isCaution
                          ? "bg-[var(--status-caution-bg)] text-status-caution"
                          : "bg-[var(--status-alert-bg)] text-status-alert"
                    }`}
                  >
                    {item.status === "PASS" ? (
                      <CheckCircle2 size={10} />
                    ) : (
                      <CircleAlert size={10} />
                    )}
                    {item.status.replace("_", " ")}
                  </span>
                </div>

                <p className="font-mono-tabular mt-3 text-2xl font-semibold text-ink">
                  {item.score}
                  <span className="text-sm font-normal text-ink-muted">
                    {" "}
                    / {pillar.max}
                  </span>
                </p>

                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-track">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ease-apple ${
                      isAlert
                        ? "bg-status-alert"
                        : isCaution
                          ? "bg-status-caution"
                          : "bg-accent-primary"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <p className="mt-3 text-xs leading-relaxed text-ink-secondary">
                  {item.feedback}
                </p>

                {pillar.key === "legal_basis" &&
                  evaluation.legal_basis.cited_correctly.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {evaluation.legal_basis.cited_correctly.map((cite) => (
                        <span
                          key={cite}
                          className="rounded-[4px] border border-border-default bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary"
                        >
                          {cite}
                        </span>
                      ))}
                    </div>
                  )}
              </div>
            );
          })}
        </section>

        {/* MATERIAL FACTS + COMPARISON PANEL */}
        <section className="grid gap-6 lg:grid-cols-2">
          {/* Material Facts X-Ray */}
          <div className="apple-card p-6">
            <div className="flex items-center gap-2 border-b border-border-default pb-3">
              <FileText size={15} className="text-ink-secondary" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">
                Material Facts X-Ray
              </h2>
            </div>

            <div className="mt-4 space-y-2">
              {evaluation.application.missed_material_facts.length > 0 ? (
                evaluation.application.missed_material_facts.map((fact) => (
                  <div
                    key={fact}
                    className="flex items-start gap-2.5 rounded-[4px] border border-status-alert/30 bg-[var(--status-alert-bg)] p-3 text-xs text-status-alert"
                  >
                    <CircleAlert size={14} className="mt-0.5 shrink-0" />
                    <div>
                      <span className="font-mono text-[10px] font-semibold uppercase">
                        Missed Fact
                      </span>
                      <p className="mt-0.5 text-sm font-medium text-ink">
                        {fact}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex items-center gap-2 rounded-[4px] bg-[var(--status-pass-bg)] p-3 text-xs font-medium text-status-pass">
                  <CheckCircle2 size={14} /> Every flagged material fact was
                  addressed.
                </div>
              )}

              {evaluation.application.spotted_facts.map((fact) => (
                <div
                  key={fact}
                  className="flex items-start gap-2 rounded-[4px] border border-border-default bg-canvas p-2.5 text-xs text-ink-secondary"
                >
                  <Check
                    size={13}
                    className="mt-0.5 shrink-0 text-status-pass"
                  />
                  <span>{fact}</span>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-[6px] border border-border-default bg-canvas p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                Bar Examiner&apos;s Note
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">
                {evaluation.bar_examiner_overall_note}
              </p>
            </div>
          </div>

          {/* Comparison Panel */}
          <div className="apple-card flex flex-col justify-between p-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-default pb-3">
                <div className="apple-segmented inline-flex gap-0.5 text-xs">
                  {(
                    [
                      { id: "rewrite", label: "Examiner Rewrite", show: true },
                      {
                        id: "reference",
                        label: referenceLabel,
                        show: hasReferenceTab,
                      },
                      { id: "yours", label: "Your Draft", show: true },
                    ] as const
                  )
                    .filter((tab) => tab.show)
                    .map((tab) => {
                      const active = effectiveTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveTab(tab.id)}
                          className={`px-3 py-1 text-[11px] transition-all duration-200 ease-apple ${
                            active
                              ? "apple-segmented-thumb font-semibold"
                              : "rounded-[7px] font-medium text-ink-muted hover:text-ink"
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                </div>

                <button
                  type="button"
                  onClick={copyComparison}
                  className="inline-flex h-7 items-center gap-1 rounded-[4px] border border-border-default bg-canvas px-2.5 text-[11px] font-medium text-ink-secondary transition hover:border-border-strong hover:text-ink"
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>

              {effectiveTab === "reference" && !hasSuggestedAnswer && (
                <div className="mt-4">
                  <Notice tone="info">
                    AI study answer. Not an official Supreme Court answer.
                  </Notice>
                </div>
              )}

              <p className="serif mt-5 whitespace-pre-wrap text-[16px] leading-[1.85] text-ink">
                {comparisonText}
              </p>
            </div>

            {/* Controlling Doctrines */}
            {question && question.controllingDoctrines.length > 0 && (
              <div className="mt-6 border-t border-border-default pt-4">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  <BookOpenCheck size={13} /> Controlling Doctrines
                </p>
                <div className="mt-2 space-y-1.5">
                  {question.controllingDoctrines.map((doc) => (
                    <div
                      key={doc.citation}
                      className="rounded-[4px] border border-border-default bg-canvas px-3 py-2 text-xs leading-relaxed text-ink-secondary"
                    >
                      <strong className="text-ink">{doc.citation}:</strong>{" "}
                      {doc.summary}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* REWRITE & RE-GRADE STUDIO */}
        <section className="apple-card p-6">
          <div className="flex flex-col justify-between gap-2 border-b border-border-default pb-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="serif text-lg font-medium text-ink">
                Rewrite and re-grade
              </h2>
              <p className="text-xs text-ink-secondary">
                Integrate missed material facts and controlling statutory
                articles. Re-grading saves a new attempt and keeps your original
                score intact for comparison.
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-ink-muted">
              {rewriteWordCount} words
            </span>
          </div>

          {regradeError && (
            <div className="mt-4">
              <Notice
                tone="error"
                onRetry={regradeError.retryable ? handleRegrade : undefined}
                retrying={regrading}
                retryLabel="Retry grading"
                action={
                  regradeError.code === "quota_exceeded" ? (
                    <button
                      type="button"
                      onClick={() => openUpgrade(regradeError)}
                      className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-semibold sm:min-h-[34px]"
                    >
                      Upgrade plan
                    </button>
                  ) : regradeError.code === "unauthenticated" ? (
                    <Link
                      href={loginNextHref}
                      className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-semibold sm:min-h-[34px]"
                    >
                      Sign in
                    </Link>
                  ) : undefined
                }
              >
                <p>{regradeError.message}</p>
                {regradeError.code === "quota_exceeded" && regradeResetLabel && (
                  <p className="mt-1 text-xs text-ink-secondary">
                    Your daily limit resets on {regradeResetLabel}. Your rewrite
                    text is saved on this device.
                  </p>
                )}
              </Notice>
            </div>
          )}

          <textarea
            value={rewrite}
            onChange={(e) => setRewrite(e.target.value)}
            className="serif mt-4 min-h-44 w-full resize-y rounded-[6px] border border-border-default bg-canvas p-4 text-base leading-[1.8] text-ink outline-none focus:border-accent-legal"
            placeholder="Revise your ALAC answer here..."
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setRewrite(attempt.answer);
                pendingRewriteIdRef.current = undefined;
                deleteRewriteDraft(activeUserId, attempt.id);
                notify("Restored graded draft", { tone: "info" });
              }}
              className="text-xs font-medium text-ink-muted hover:text-ink"
            >
              Reset to graded draft
            </button>

            <button
              type="button"
              disabled={regrading}
              onClick={handleRegrade}
              className="apple-btn-primary inline-flex min-h-[44px] items-center gap-2 px-4 text-xs font-semibold disabled:opacity-60 sm:min-h-[36px]"
            >
              {regrading ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <RotateCcw size={13} />
              )}
              {regrading ? "Re-grading..." : "Re-grade rewrite"}
              {!regrading && <ArrowRight size={13} />}
            </button>
          </div>
        </section>
      </div>

      {regrading && <GradingLoadingPanel title="Grading your rewrite" />}

      <CodalDrawer
        open={codalsOpen}
        onClose={() => setCodalsOpen(false)}
        initialSubjectId={question?.spjiSubjectId ?? "all"}
        locked={false}
      />
    </main>
  );
}
