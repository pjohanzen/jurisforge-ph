"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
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
import { CodalDrawer } from "@/components/CodalDrawer";
import { CodalCat } from "@/components/mascot/CodalCat";
import { useMascot } from "@/components/mascot/MascotProvider";
import { ThemeToggle } from "@/components/ThemeProvider";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import { useStudyStore } from "@/lib/store";
import { getQuestion, sampleQuestions } from "@/lib/syllabus/ph-subjects";
import type { AlacEvaluation, ExamAttempt } from "@/types/exam";

const GRADING_STEPS = [
  "Inspecting categorical opening...",
  "Auditing Philippine statutory citations...",
  "Mapping material facts to legal elements...",
  "Preparing examiner diagnostic notes...",
];

export default function ReviewView({ attemptId }: { attemptId: string }) {
  const { notify } = useAppFeedback();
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
  const getAttemptById = useStudyStore((s) => s.getAttemptById);
  const saveAttempt = useStudyStore((s) => s.saveAttempt);
  const updateAttempt = useStudyStore((s) => s.updateAttempt);
  const toggleBookmark = useStudyStore((s) => s.toggleBookmark);
  const resolveQuestion = useStudyStore((s) => s.resolveQuestion);
  const liveAttempt = useStudyStore((s) =>
    s.attempts.find((a) => a.id === attemptId)
  );

  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [evaluation, setEvaluation] = useState<AlacEvaluation | null>(null);
  const [previousScore, setPreviousScore] = useState<number | null>(null);
  const [rewrite, setRewrite] = useState("");
  const [grading, setGrading] = useState(false);
  const [regrading, setRegrading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(0);
  const [activeTab, setActiveTab] = useState<"rewrite" | "suggested" | "yours">(
    "rewrite"
  );
  const [copied, setCopied] = useState(false);
  const [codalsOpen, setCodalsOpen] = useState(false);

  useEffect(() => {
    if (grading || regrading) {
      setMascotState("analyzing", {
        message: "Checking Categorical Answer, Legal Basis, and Application...",
      });
      return () => setMascotState(null);
    }
  }, [grading, regrading, setMascotState]);

  useEffect(() => {
    if (!grading && !regrading && evaluation && evaluation.total_score >= 7.5) {
      addEnergy(3, false);
      setMascotState("passed", {
        message: `Bar-ready answer! ${evaluation.total_score.toFixed(1)} / 10.`,
        durationMs: 4500,
      });
    }
  }, [grading, regrading, evaluation, setMascotState, addEnergy]);

  useEffect(() => {
    if (!grading && !regrading) return;
    const id = setInterval(
      () => setLoadingStage((s) => (s + 1) % GRADING_STEPS.length),
      900
    );
    return () => clearInterval(id);
  }, [grading, regrading]);

  useEffect(() => {
    let cancelled = false;
    const resolved = getAttemptById(attemptId);
    const target: ExamAttempt = resolved ?? {
      id: attemptId,
      questionId: getQuestion(attemptId.replace("demo-", "")).id,
      answer:
        "No. The constitutional protection applies because the denial targeted the message.",
      scratchpad: "",
      highlights: [],
      timeSpentSeconds: 510,
      createdAt: new Date().toISOString(),
    };

    setAttempt(target);
    setRewrite(target.answer);
    if (target.previousScore !== undefined) {
      setPreviousScore(target.previousScore);
    }

    if (target.evaluation) {
      setEvaluation(target.evaluation);
      return;
    }

    async function runInitialGrade() {
      setGrading(true);
      const q = resolveQuestion(target.questionId);
      try {
        const res = await fetch("/api/exam/grade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questionId: target.questionId,
            answer: target.answer,
            question: q,
          }),
        });
        const result = (await res.json()) as AlacEvaluation;
        if (cancelled) return;
        setEvaluation(result);
        const enriched = { ...target, evaluation: result };
        setAttempt(enriched);
        saveAttempt(enriched);
      } catch {
        if (cancelled) return;
        const fallback = getFallbackEvaluation(target.answer, q.materialFacts);
        setEvaluation(fallback);
        const enriched = { ...target, evaluation: fallback };
        setAttempt(enriched);
        saveAttempt(enriched);
      } finally {
        if (!cancelled) setGrading(false);
      }
    }

    runInitialGrade();
    return () => {
      cancelled = true;
    };
  }, [attemptId, getAttemptById, resolveQuestion, saveAttempt]);

  const rewriteWordCount = useMemo(
    () => (rewrite.trim() ? rewrite.trim().split(/\s+/).length : 0),
    [rewrite]
  );

  async function handleRegrade() {
    if (!attempt || !evaluation) return;
    if (!rewrite.trim()) {
      notify("Write a revised answer before re-grading", { tone: "info" });
      return;
    }
    const prior = evaluation.total_score;
    const q = resolveQuestion(attempt.questionId);
    setRegrading(true);
    try {
      const res = await fetch("/api/exam/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: attempt.questionId,
          answer: rewrite,
          question: q,
        }),
      });
      const nextEval = (await res.json()) as AlacEvaluation;
      setPreviousScore(prior);
      setEvaluation(nextEval);
      const updated: ExamAttempt = {
        ...attempt,
        answer: rewrite,
        previousScore: prior,
        evaluation: nextEval,
      };
      setAttempt(updated);
      updateAttempt(attempt.id, {
        answer: rewrite,
        previousScore: prior,
        evaluation: nextEval,
      });
      const diff = Number((nextEval.total_score - prior).toFixed(1));
      notify(
        diff > 0
          ? `Score improved by +${diff.toFixed(1)} pts`
          : diff === 0
          ? "Rewrite graded — address missed material facts to raise your score"
          : `Rewrite graded (${nextEval.total_score.toFixed(1)} / 10)`
      );
    } catch {
      const fallback = getFallbackEvaluation(
        rewrite,
        getQuestion(attempt.questionId).materialFacts
      );
      setPreviousScore(prior);
      setEvaluation(fallback);
      updateAttempt(attempt.id, {
        answer: rewrite,
        previousScore: prior,
        evaluation: fallback,
      });
      notify("Rewrite graded with local evaluator");
    } finally {
      setRegrading(false);
    }
  }

  if (!attempt || grading || !evaluation) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-6 text-ink">
        <div className="apple-card w-full max-w-md p-7 text-center">
          <div className="flex justify-center">
            {showCat ? (
              <CodalCat
                state="analyzing"
                size={124}
                sizeClassName="h-[88px] w-[88px] sm:h-[108px] sm:w-[108px] lg:h-[124px] lg:w-[124px]"
                autoLateNight={false}
              />
            ) : (
              <Scale size={24} className="text-accent-legal" />
            )}
          </div>
          <h1 className="serif mt-3 text-xl font-medium text-ink">
            Running ALAC Evaluation
          </h1>
          <p className="mt-1.5 text-xs text-ink-secondary">
            {GRADING_STEPS[loadingStage]}
          </p>
          <div className="mt-5 h-1.5 overflow-hidden rounded-[4px] bg-subtle">
            <div
              className="h-full rounded-[4px] bg-ink-secondary transition-all duration-300"
              style={{ width: `${Math.min(92, (loadingStage + 1) * 24)}%` }}
            />
          </div>
        </div>
      </main>
    );
  }

  const question = resolveQuestion(attempt.questionId);
  const nextQuestion =
    sampleQuestions[
      (sampleQuestions.findIndex((q) => q.id === question.id) + 1) %
        sampleQuestions.length
    ];
  const isBookmarked = liveAttempt?.bookmarked ?? attempt.bookmarked ?? false;
  const scoreDelta =
    previousScore !== null
      ? Number((evaluation.total_score - previousScore).toFixed(1))
      : null;

  const pillars = [
    { label: "Categorical Answer", key: "categorical_answer" as const, max: 2 },
    { label: "Legal Basis", key: "legal_basis" as const, max: 3 },
    { label: "Application", key: "application" as const, max: 4 },
    { label: "Conclusion", key: "conclusion" as const, max: 1 },
  ];

  const comparisonText =
    activeTab === "rewrite"
      ? evaluation.improved_version_preserving_voice
      : activeTab === "suggested"
      ? question.suggestedAnswer
      : attempt.answer;

  function copyComparison() {
    navigator.clipboard?.writeText(comparisonText);
    setCopied(true);
    notify("Copied answer to clipboard");
    setTimeout(() => setCopied(false), 1800);
  }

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
              href={`/exam/${question.id}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-2.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:text-ink"
            >
              <ArrowLeft size={12} /> Retake
            </Link>

            <Link
              href={`/exam/${nextQuestion.id}`}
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
            <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              ALAC X-Ray · {question.subject}
            </p>
            <h1 className="serif mt-1 text-2xl font-medium tracking-[-0.02em] text-ink sm:text-[28px]">
              Examiner&apos;s Diagnostic Report
            </h1>
            <p className="mt-1 text-xs text-ink-secondary">
              {question.topic} · Submitted{" "}
              {new Date(attempt.createdAt).toLocaleDateString()}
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
        {/* 4-PILLAR ALAC DIAGNOSTIC CARDS */}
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
                  {(
                    [
                      { id: "rewrite", label: "Examiner Rewrite" },
                      { id: "suggested", label: "Suggested UPLC" },
                      { id: "yours", label: "Your Draft" },
                    ] as const
                  ).map((tab) => {
                    const active = activeTab === tab.id;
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

              <p className="serif mt-5 whitespace-pre-wrap text-[16px] leading-[1.85] text-ink">
                {comparisonText}
              </p>
            </div>

            {/* Controlling Doctrines */}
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
          </div>
        </section>

        {/* REWRITE & RE-GRADE STUDIO */}
        <section className="apple-card p-6">
          <div className="flex flex-col justify-between gap-2 border-b border-border-default pb-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="serif text-lg font-medium text-ink">
                Rewrite &amp; Re-grade
              </h2>
              <p className="text-xs text-ink-secondary">
                Integrate missed material facts and controlling statutory
                articles, then re-evaluate your draft.
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-ink-muted">
              {rewriteWordCount} words
            </span>
          </div>

          <textarea
            value={rewrite}
            onChange={(e) => setRewrite(e.target.value)}
            className="serif mt-4 min-h-44 w-full resize-y rounded-[6px] border border-border-default bg-canvas p-4 text-[16px] leading-[1.8] text-ink outline-none focus:border-accent-legal"
            placeholder="Revise your ALAC answer here..."
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setRewrite(attempt.answer);
                notify("Restored last graded draft", { tone: "info" });
              }}
              className="text-xs font-medium text-ink-muted hover:text-ink"
            >
              Reset to last graded draft
            </button>

            <button
              type="button"
              disabled={regrading}
              onClick={handleRegrade}
              className="apple-btn-primary inline-flex h-9 items-center gap-2 px-4 text-xs font-semibold disabled:opacity-60"
            >
              <RotateCcw
                size={13}
                className={regrading ? "animate-spin" : ""}
              />
              {regrading ? "Re-grading..." : "Re-grade Rewrite"}
              {!regrading && <ArrowRight size={13} />}
            </button>
          </div>
        </section>
      </div>

      <CodalDrawer
        open={codalsOpen}
        onClose={() => setCodalsOpen(false)}
        initialSubjectId={question.spjiSubjectId}
        locked={false}
      />
    </main>
  );
}
