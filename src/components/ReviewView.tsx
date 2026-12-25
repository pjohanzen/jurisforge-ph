"use client";

import { useEffect, useRef, useState } from "react";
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
  FileText,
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
  formatManilaDate,
} from "@/components/exam/exam-helpers";
import {
  ExamGradeFailure,
  gradeFailureFrom,
  isGradeResponse,
  type ExamFailure,
} from "@/components/exam/ExamGradeFailure";
import {
  rememberQuestion,
  useExamQuestion,
  useExamSiblings,
} from "@/components/exam/ExamQuestionSource";
import {
  ExamLoadError,
  ExamNotFound,
  ExamSkeleton,
  ExamSourceLine,
} from "@/components/exam/ExamStatus";
import { GradingLoadingPanel } from "@/components/exam/GradingLoadingPanel";
import { CodalCat } from "@/components/mascot/CodalCat";
import { useMascot } from "@/components/mascot/MascotProvider";
import { useSession } from "@/components/session/SessionProvider";
import { ThemeCycleButton, ThemeToggle } from "@/components/ThemeProvider";
import { Notice } from "@/components/ui/Notice";
import { ApiError, api } from "@/lib/api/client";
import { LIMITS } from "@/lib/contracts/api";
import { useStudyStore } from "@/lib/store";
import type { ExamAttempt } from "@/lib/types/domain";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * In live mode an attempt can be missing only because the library has not arrived yet,
 * so ask the server before saying it does not exist.
 */
function useServerAttempt(attemptId: string, wanted: boolean) {
  const [result, setResult] = useState<{ id: string; error?: ApiError } | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!wanted) return;
    let cancelled = false;
    const userId = useStudyStore.getState().activeUserId;
    setResult(null);
    api.library().then(
      (library) => {
        const store = useStudyStore.getState();
        if (cancelled || store.activeUserId !== userId) return;
        const found = library.attempts.find((a) => a.id === attemptId);
        if (found) {
          const question = library.questions.find((q) => q.id === found.questionId);
          if (question) rememberQuestion(question);
          store.saveAttempt(found);
        }
        setResult({ id: attemptId });
      },
      (cause: unknown) => {
        if (cancelled) return;
        setResult({ id: attemptId, error: libraryLoadError(cause) });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [attemptId, wanted, retryCount]);

  return {
    checked: result?.id === attemptId,
    error: result?.id === attemptId ? result.error : undefined,
    retry: () => setRetryCount((n) => n + 1),
  };
}

const libraryLoadError = (cause: unknown) =>
  cause instanceof ApiError
    ? cause
    : new ApiError({
        code: "internal",
        message: "We couldn't load your reviews.",
        status: 0,
        retryable: true,
      });

export default function ReviewView({ attemptId }: { attemptId: string }) {
  const hasHydrated = useStudyStore((s) => s.hasHydrated);
  const userId = useStudyStore((s) => s.activeUserId);
  const attempt = useStudyStore((s) => s.attempts.find((a) => a.id === attemptId));
  const { status, me } = useSession();
  const isLive = me?.mode === "live" && Boolean(me.user);
  const lookup = useServerAttempt(attemptId, hasHydrated && !attempt && isLive);

  if (!hasHydrated) return <ExamSkeleton label="Loading your review" />;
  if (!attempt) {
    if (lookup.error) {
      return (
        <ExamLoadError
          error={lookup.error}
          onRetry={lookup.retry}
          path={`/review/${attemptId}`}
        />
      );
    }
    if (status === "loading" || (isLive && !lookup.checked)) {
      return <ExamSkeleton label="Loading your review" />;
    }
    return (
      <ExamNotFound title="We could not find that review" href="/history" action="Go to history">
        It may have been deleted, or it belongs to another account or device.
      </ExamNotFound>
    );
  }
  return <ReviewReport key={`${userId ?? "local"}:${attempt.id}`} userId={userId} attempt={attempt} />;
}

function ReviewReport({ userId, attempt }: { userId: string | null; attempt: ExamAttempt }) {
  const router = useRouter();
  const { notify } = useAppFeedback();
  const { openUpgrade } = useUpgrade();
  const { setUsage } = useSession();
  const {
    setMascotState,
    setInlineVisible,
    addEnergy,
    showCompanion,
    hydrated: mascotHydrated,
  } = useMascot();
  const showCat = !mascotHydrated || showCompanion;
  const saveAttempt = useStudyStore((s) => s.saveAttempt);
  const toggleBookmark = useStudyStore((s) => s.toggleBookmark);
  const parent = useStudyStore((s) =>
    attempt.parentAttemptId
      ? s.attempts.find((a) => a.id === attempt.parentAttemptId)
      : undefined
  );

  const questionState = useExamQuestion(attempt.questionId);
  const question = questionState.question;
  const siblings = useExamSiblings(question);

  const evaluation = attempt.evaluation;
  const isDemoCheck = evaluation?.source === "local_check";
  const passed = Boolean(evaluation && !isDemoCheck && evaluation.total_score >= 7.5);

  const [draft] = useState(() => loadRewriteDraft(userId, attempt.id));
  const [rewrite, setRewrite] = useState(draft?.text ?? attempt.answer);
  const [saveFailed, setSaveFailed] = useState(false);
  const [regrading, setRegrading] = useState(false);
  const [failure, setFailure] = useState<ExamFailure | null>(null);
  const [activeTab, setActiveTab] = useState<"rewrite" | "suggested" | "yours">("rewrite");
  const [copied, setCopied] = useState(false);
  const [codalsOpen, setCodalsOpen] = useState(false);
  const attemptIdRef = useRef(draft?.attemptId);
  const inFlightRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setInlineVisible("review-inline", showCat);
    return () => setInlineVisible("review-inline", false);
  }, [showCat, setInlineVisible]);

  useEffect(() => {
    if (!regrading) return;
    setMascotState("analyzing", {
      message: "Checking Categorical Answer, Legal Basis, and Application...",
    });
    return () => setMascotState(null);
  }, [regrading, setMascotState]);

  useEffect(() => {
    if (!passed || !evaluation) return;
    addEnergy(3, false);
    setMascotState("passed", {
      message: `Bar-ready answer. ${evaluation.total_score.toFixed(1)} / 10.`,
      durationMs: 4500,
    });
  }, [passed, evaluation, setMascotState, addEnergy]);

  function keepRewrite(text: string) {
    if (text === attempt.answer && !attemptIdRef.current) {
      deleteRewriteDraft(userId, attempt.id);
      setSaveFailed(false);
      return;
    }
    const saved = saveRewriteDraft(userId, attempt.id, {
      text,
      attemptId: attemptIdRef.current,
    });
    setSaveFailed(!saved);
  }

  function updateRewrite(text: string) {
    setRewrite(text);
    keepRewrite(text);
  }

  const rewriteWordCount = countWords(rewrite);
  const overLimit = rewrite.length > LIMITS.answerChars;

  /** Grades the rewrite as a new attempt. The one on screen is never changed. */
  async function handleRegrade() {
    if (inFlightRef.current) return;
    if (!rewrite.trim()) {
      notify("Write a revised answer before re-grading", { tone: "info" });
      return;
    }
    inFlightRef.current = true;
    setFailure(null);
    setRegrading(true);

    const newId = (attemptIdRef.current ??= generateAttemptId());
    keepRewrite(rewrite);
    const sent = rewrite;

    try {
      const response = await api.grade({
        attemptId: newId,
        questionId: attempt.questionId,
        question: question && buildClientQuestionPayload(question),
        answer: sent,
        scratchpad: attempt.scratchpad.slice(0, LIMITS.scratchpadChars),
        highlights: attempt.highlights.slice(0, LIMITS.highlights),
        timeSpentSeconds: 0,
        mode: attempt.mode ?? question?.mode ?? "SC_BAR",
        parentAttemptId: UUID.test(attempt.id) ? attempt.id : undefined,
      });
      if (!isGradeResponse(response)) throw new Error("The reply carried no grade.");
      if (useStudyStore.getState().activeUserId !== userId) return;

      const child: ExamAttempt = {
        ...response.attempt,
        parentAttemptId: attempt.id,
        previousScore: evaluation?.total_score,
      };
      if (question) rememberQuestion(question);
      saveAttempt(child);
      setUsage(response.usage);

      if (child.answer.trim() !== sent.trim()) {
        attemptIdRef.current = undefined;
        keepRewrite(sent);
        setFailure({ kind: "earlier", attemptId: child.id });
        return;
      }

      attemptIdRef.current = undefined;
      deleteRewriteDraft(userId, attempt.id);
      notify("Rewrite graded");
      if (mountedRef.current) router.push(`/review/${child.id}`);
    } catch (cause) {
      const next = gradeFailureFrom(cause);
      if (next.kind === "api" && next.error.code === "conflict") attemptIdRef.current = undefined;
      keepRewrite(sent);
      setFailure(next);
      if (next.kind === "api" && next.error.code === "quota_exceeded") openUpgrade(next.error);
    } finally {
      inFlightRef.current = false;
      setRegrading(false);
    }
  }

  if (questionState.status === "loading") return <ExamSkeleton label="Loading your review" />;

  const position = siblings.findIndex((q) => q.id === attempt.questionId);
  const nextQuestion = position >= 0 ? siblings[position + 1] : undefined;
  const isBookmarked = attempt.bookmarked ?? false;
  const previousScore = attempt.previousScore ?? parent?.evaluation?.total_score;
  const scoreDelta =
    evaluation && previousScore !== undefined
      ? Number((evaluation.total_score - previousScore).toFixed(1))
      : null;

  const pillars = [
    { label: "Categorical Answer", key: "categorical_answer" as const, max: 2 },
    { label: "Legal Basis", key: "legal_basis" as const, max: 3 },
    { label: "Application", key: "application" as const, max: 4 },
    { label: "Conclusion", key: "conclusion" as const, max: 1 },
  ];

  const modelAnswer = question?.suggestedAnswer || evaluation?.model_answer;
  const isAiModel =
    Boolean(modelAnswer) &&
    (Boolean(question?.isGenerated) || !question?.suggestedAnswer);
  const tabs = [
    {
      id: "rewrite" as const,
      label: "Examiner rewrite",
      text: evaluation?.improved_version_preserving_voice,
    },
    {
      id: "suggested" as const,
      label: isAiModel ? "AI study answer" : "Suggested answer",
      text: modelAnswer,
    },
    { id: "yours" as const, label: "Your draft", text: attempt.answer },
  ].filter((tab) => tab.id === "yours" || tab.text);
  const current = tabs.find((tab) => tab.id === activeTab) ?? tabs[0];
  const comparisonText = current.text ?? "";

  function copyComparison() {
    navigator.clipboard?.writeText(comparisonText).then(
      () => {
        setCopied(true);
        notify("Copied answer to clipboard");
        setTimeout(() => setCopied(false), 1800);
      },
      () => notify("Unable to access clipboard in this browser", { tone: "info" })
    );
  }

  return (
    <main className="min-h-screen w-full max-w-full overflow-x-clip bg-canvas text-ink">
      {/* FROSTED APPLE STICKY HEADER */}
      <header className="apple-chrome sticky top-0 z-30 border-b border-border-default">
        <div className="mx-auto flex h-14 max-w-[1260px] items-center justify-between gap-1 px-2 sm:gap-3 sm:px-8">
          <Link
            href="/"
            aria-label="JurisForge PH, Overview"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-2 text-sm font-semibold text-ink sm:min-h-0 sm:min-w-0"
          >
            <Scale size={16} className="text-accent-legal" aria-hidden="true" />
            <span className="hidden sm:inline">
              JurisForge{" "}
              <span className="font-mono text-xs font-normal text-ink-muted">
                PH
              </span>
            </span>
          </Link>

          <div className="flex items-center gap-1 sm:gap-2">
            <div className="sm:hidden">
              <ThemeCycleButton />
            </div>
            <div className="hidden sm:block">
              <ThemeToggle compact />
            </div>

            <button
              type="button"
              onClick={() => setCodalsOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-2.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:text-ink"
            >
              <BookText size={13} />
              <span className="sr-only sm:not-sr-only">Codals</span>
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
              <span className="sr-only sm:not-sr-only">
                {isBookmarked ? "Saved" : "Bookmark"}
              </span>
            </button>

            <Link
              href={`/exam/${attempt.questionId}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-2.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:text-ink"
            >
              <ArrowLeft size={12} aria-hidden="true" className="hidden sm:block" /> Retake
            </Link>

            {nextQuestion && (
              <Link
                href={`/exam/${nextQuestion.id}`}
                className="hidden h-8 items-center gap-1.5 rounded-[6px] bg-accent-primary px-3 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover md:inline-flex"
              >
                Next question <ArrowRight size={12} />
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* SCORE HEADER STRIP */}
      <section className="border-b border-border-default bg-surface">
        <div className="mx-auto flex max-w-[1260px] flex-col justify-between gap-4 px-5 py-6 sm:flex-row sm:items-end sm:px-8">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              ALAC X-Ray{question ? ` · ${question.subject}` : ""}
            </p>
            <h1 className="serif mt-1 text-2xl font-medium tracking-[-0.02em] text-ink sm:text-[28px]">
              Examiner&apos;s Diagnostic Report
            </h1>
            <p className="mt-1 text-xs text-ink-secondary">
              {question ? `${question.topic} · ` : ""}Submitted{" "}
              {formatManilaDate(attempt.createdAt)}
            </p>
            {question && (
              <div className="mt-2">
                <ExamSourceLine question={question} />
              </div>
            )}
          </div>

          <div className="flex items-center gap-4">
            {showCat && (
              <CodalCat
                state={passed ? "passed" : "analyzing"}
                size={96}
                sizeClassName="h-[72px] w-[72px] sm:h-[88px] sm:w-[88px] lg:h-[96px] lg:w-[96px]"
                autoLateNight={false}
                ariaLabel={
                  passed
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
                {scoreDelta !== null && scoreDelta !== 0 && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-[4px] px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                      scoreDelta > 0
                        ? "bg-[var(--status-pass-bg)] text-status-pass"
                        : "bg-[var(--status-alert-bg)] text-status-alert"
                    }`}
                  >
                    <TrendingUp size={10} />
                    {scoreDelta > 0 ? `+${scoreDelta}` : scoreDelta}
                  </span>
                )}
              </div>
              <p className="font-mono-tabular mt-0.5 text-4xl font-semibold tracking-[-0.04em] text-ink">
                {evaluation ? evaluation.total_score.toFixed(1) : "Not graded"}
                {evaluation && (
                  <span className="text-base font-normal text-ink-muted">
                    {" "}
                    / 10
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1260px] space-y-6 px-4 pb-24 pt-6 sm:px-6 md:pb-10 md:pt-7 lg:px-8">
        {isDemoCheck && (
          <Notice tone="caution">
            Demo check only. This looks at structure, not legal correctness.
          </Notice>
        )}
        {!evaluation && (
          <Notice tone="info">
            This answer has not been graded. Your text is below. Grade it when you are ready.
          </Notice>
        )}
        {questionState.status === "not_found" && (
          <Notice tone="info">The question for this answer is no longer available.</Notice>
        )}
        {questionState.status === "error" && (
          <Notice
            onRetry={questionState.error.retryable ? questionState.retry : undefined}
          >
            {questionState.error.message}
          </Notice>
        )}

        {/* 4-PILLAR ALAC DIAGNOSTIC CARDS */}
        {evaluation && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pillars.map((pillar) => {
            const item = evaluation[pillar.key];
            const pct = Math.min(100, Math.round((item.score / pillar.max) * 100));
            const isAlert = item.status === "MISSING";
            const isCaution = item.status === "NEEDS_WORK";
            return (
              <div
                key={pillar.key}
                className="apple-card p-5"
              >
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
        )}

        {/* MATERIAL FACTS + COMPARISON PANEL */}
        {evaluation && (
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
              ) : evaluation.application.spotted_facts.length > 0 ? (
                <div className="flex items-center gap-2 rounded-[4px] bg-[var(--status-pass-bg)] p-3 text-xs font-medium text-status-pass">
                  <CheckCircle2 size={14} /> Every flagged material fact was
                  addressed.
                </div>
              ) : (
                <p className="text-xs text-ink-secondary">
                  No material facts were listed for this answer.
                </p>
              )}

              {evaluation.application.spotted_facts.map((fact) => (
                <div
                  key={fact}
                  className="flex items-start gap-2 rounded-[4px] border border-border-default bg-canvas p-2.5 text-xs text-ink-secondary"
                >
                  <Check size={13} className="mt-0.5 shrink-0 text-status-pass" />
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
                  {tabs.map((tab) => {
                    const active = current.id === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setActiveTab(tab.id)}
                        className={`min-h-[44px] px-3 py-1 text-[11px] transition-all duration-200 ease-apple sm:min-h-0 ${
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

              {current.id === "suggested" && isAiModel && (
                <p className="mt-4 text-[11px] font-medium text-ink-muted">
                  AI study answer. Not an official Supreme Court answer.
                </p>
              )}
              {current.id === "suggested" &&
                !isAiModel &&
                Boolean(modelAnswer) && (
                  <p className="mt-4 text-[11px] font-medium text-ink-muted">
                    Study answer written for this practice problem. Not an official Supreme Court answer.
                  </p>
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
        )}

        {/* REWRITE & RE-GRADE STUDIO */}
        <section className="apple-card p-6">
          <div className="flex flex-col justify-between gap-2 border-b border-border-default pb-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="serif text-lg font-medium text-ink">
                Rewrite &amp; Re-grade
              </h2>
              <p className="text-xs text-ink-secondary">
                Add the missed facts and controlling articles. The new grade is
                saved separately and this one stays as it is.
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-ink-muted">
              {rewriteWordCount} words
            </span>
          </div>

          <textarea
            value={rewrite}
            aria-label="Revised answer"
            spellCheck={false}
            readOnly={regrading}
            onChange={(e) => updateRewrite(e.target.value)}
            className="serif mt-4 min-h-44 w-full resize-y rounded-[6px] border border-border-default bg-canvas p-4 text-[16px] leading-[1.8] text-ink outline-none focus:border-accent-legal"
            placeholder="Revise your ALAC answer here..."
          />

          <div className="mt-3 space-y-2">
            {overLimit && (
              <Notice tone="caution">
                Your answer is longer than {LIMITS.answerChars.toLocaleString()} characters.
                Shorten it before you submit.
              </Notice>
            )}
            {saveFailed && (
              <Notice>
                This rewrite could not be saved on this device. Copy it somewhere safe.
              </Notice>
            )}
            {failure && (
              <ExamGradeFailure
                failure={failure}
                onRetry={() => void handleRegrade()}
                onUpgrade={openUpgrade}
                onSignIn={() => keepRewrite(rewrite)}
                signInHref={`/login?next=${encodeURIComponent(`/review/${attempt.id}`)}`}
              />
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                updateRewrite(attempt.answer);
                notify("Restored last graded draft", { tone: "info" });
              }}
              className="text-xs font-medium text-ink-muted hover:text-ink"
            >
              Reset to last graded draft
            </button>

            <button
              type="button"
              disabled={regrading || overLimit}
              onClick={() => void handleRegrade()}
              className="apple-btn-primary inline-flex h-11 sm:h-9 items-center gap-2 px-4 text-xs font-semibold disabled:opacity-60"
            >
              <RotateCcw
                size={13}
                className={regrading ? "animate-spin" : ""}
              />
              {regrading ? "Re-grading…" : evaluation ? "Re-grade rewrite" : "Grade answer"}
              {!regrading && <ArrowRight size={13} />}
            </button>
          </div>
        </section>
      </div>

      {regrading && <GradingLoadingPanel />}

      <CodalDrawer
        open={codalsOpen}
        onClose={() => setCodalsOpen(false)}
        initialSubjectId={question?.spjiSubjectId ?? "all"}
        locked={false}
      />
    </main>
  );
}
