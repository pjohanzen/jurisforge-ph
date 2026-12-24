"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Flag,
  Gavel,
  History,
  Layers,
  LayoutDashboard,
  Scale,
} from "lucide-react";
import { CodalCat } from "@/components/mascot/CodalCat";
import { useMascot } from "@/components/mascot/MascotProvider";
import { ThemeToggle } from "@/components/ThemeProvider";
import { formatTime, getFallbackEvaluation } from "@/lib/exam-utils";
import {
  fadeUpItem,
  springs,
  staggerContainer,
  subtleLift,
  tapScale,
} from "@/lib/motion";
import { useStudyStore } from "@/lib/store";
import {
  getQuestion,
  getSpjiMeta,
  spjiBarSubjects,
} from "@/lib/syllabus/ph-subjects";
import type {
  AlacEvaluation,
  AlacStatus,
  ExamAttempt,
  ExamQuestion,
  SpjiSubjectMeta,
} from "@/types/exam";

interface QuestionReportItem {
  index: number;
  question: ExamQuestion;
  spjiMeta: SpjiSubjectMeta;
  attempt: ExamAttempt | undefined;
  attemptId: string | undefined;
  evaluation: AlacEvaluation;
  answered: boolean;
  flagged: boolean;
  wordCount: number;
}

function pillarBadgeStyle(status: AlacStatus): string {
  if (status === "PASS") {
    return "border-status-pass/30 bg-[var(--status-pass-bg)] text-status-pass";
  }
  if (status === "NEEDS_WORK") {
    return "border-status-caution/30 bg-[var(--status-caution-bg)] text-status-caution";
  }
  return "border-status-alert/30 bg-[var(--status-alert-bg)] text-status-alert";
}

function scoreBadgeStyle(scoreOutOfTen: number): string {
  if (scoreOutOfTen >= 7.5) {
    return "border border-status-pass/30 bg-[var(--status-pass-bg)] text-status-pass";
  }
  if (scoreOutOfTen >= 6.0) {
    return "border border-status-caution/30 bg-[var(--status-caution-bg)] text-status-caution";
  }
  return "border border-status-alert/30 bg-[var(--status-alert-bg)] text-status-alert";
}

export default function SprintReviewView({ sprintId }: { sprintId: string }) {
  const router = useRouter();
  const {
    setMascotState,
    setInlineVisible,
    addEnergy,
    showCompanion,
    hydrated: mascotHydrated,
  } = useMascot();
  const showCat = !mascotHydrated || showCompanion;

  useEffect(() => {
    setInlineVisible("sprint-review-inline", showCat);
    return () => setInlineVisible("sprint-review-inline", false);
  }, [showCat, setInlineVisible]);

  const hasHydrated = useStudyStore((s) => s.hasHydrated);
  const sprint = useStudyStore((s) =>
    s.sprints.find((item) => item.id === sprintId)
  );
  const attempts = useStudyStore((s) => s.attempts);
  const customQuestions = useStudyStore((s) => s.customQuestions);
  const createSprintSession = useStudyStore((s) => s.createSprintSession);

  const reportItems: QuestionReportItem[] = useMemo(() => {
    if (!sprint) return [];

    return sprint.questionIds.map((qid, index) => {
      const question = getQuestion(qid, customQuestions);
      const spjiMeta = getSpjiMeta(question.spjiSubjectId);
      const draft = sprint.drafts[qid];

      const linkedAttempt =
        (draft?.attemptId
          ? attempts.find((a) => a.id === draft.attemptId)
          : undefined) ??
        attempts.find((a) => a.sprintId === sprint.id && a.questionId === qid);

      const answerText = linkedAttempt?.answer ?? draft?.answer ?? "";
      const evaluation: AlacEvaluation =
        linkedAttempt?.evaluation ??
        getFallbackEvaluation(answerText, question.materialFacts);

      const trimmed = answerText.trim();
      const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;

      return {
        index,
        question,
        spjiMeta,
        attempt: linkedAttempt,
        attemptId: linkedAttempt?.id ?? draft?.attemptId,
        evaluation,
        answered: trimmed.length > 0,
        flagged: Boolean(draft?.flagged),
        wordCount,
      };
    });
  }, [sprint, customQuestions, attempts]);

  const metrics = useMemo(() => {
    if (reportItems.length === 0) {
      return {
        avgOutOfTen: 0,
        avgPct: 0,
        weightedGwa: 0,
        totalMissedFacts: 0,
        answeredCount: 0,
        pillarAverages: {
          cat: 0,
          leg: 0,
          app: 0,
          con: 0,
        },
        spjiRows: spjiBarSubjects.map((meta) => ({
          meta,
          subjectPct: 0,
          weightedContribution: 0,
          hasData: false,
        })),
      };
    }

    const count = reportItems.length;
    const avgOutOfTen = Number(
      (
        reportItems.reduce((sum, r) => sum + r.evaluation.total_score, 0) /
        count
      ).toFixed(1)
    );
    const avgPct = Number((avgOutOfTen * 10).toFixed(1));

    const totalMissedFacts = reportItems.reduce(
      (sum, r) => sum + r.evaluation.application.missed_material_facts.length,
      0
    );
    const answeredCount = reportItems.filter((r) => r.answered).length;

    const avgOf = (fn: (e: AlacEvaluation) => number) =>
      Number(
        (
          reportItems.reduce((sum, r) => sum + fn(r.evaluation), 0) / count
        ).toFixed(1)
      );

    const pillarAverages = {
      cat: avgOf((e) => e.categorical_answer.score),
      leg: avgOf((e) => e.legal_basis.score),
      app: avgOf((e) => e.application.score),
      con: avgOf((e) => e.conclusion.score),
    };

    // Official SPJI Bar GWA computation (15 / 20 / 20 / 10 / 10 / 25)
    const spjiRows = spjiBarSubjects.map((meta) => {
      const matching = reportItems.filter(
        (item) => item.question.spjiSubjectId === meta.id
      );
      if (matching.length === 0) {
        return {
          meta,
          subjectPct: 0,
          weightedContribution: 0,
          hasData: false,
        };
      }
      const subjectAvgTen =
        matching.reduce((sum, item) => sum + item.evaluation.total_score, 0) /
        matching.length;
      const subjectPct = Number((subjectAvgTen * 10).toFixed(1));
      const weightedContribution = Number(
        ((subjectPct * meta.weight) / 100).toFixed(2)
      );
      return {
        meta,
        subjectPct,
        weightedContribution,
        hasData: true,
      };
    });

    const coveredWeight = spjiRows.reduce(
      (sum, row) => sum + (row.hasData ? row.meta.weight : 0),
      0
    );
    const rawWeightedSum = spjiRows.reduce(
      (sum, row) => sum + (row.hasData ? row.weightedContribution : 0),
      0
    );
    const weightedGwa =
      coveredWeight > 0
        ? Number(((rawWeightedSum / coveredWeight) * 100).toFixed(1))
        : 0;

    return {
      avgOutOfTen,
      avgPct,
      weightedGwa,
      totalMissedFacts,
      answeredCount,
      pillarAverages,
      spjiRows,
    };
  }, [reportItems]);

  const sprintSubmitted = sprint?.status === "SUBMITTED";
  const sprintHeadlinePct =
    sprint?.kind === "MOCK_BAR_6" ? metrics.weightedGwa : metrics.avgPct;

  useEffect(() => {
    if (sprintSubmitted && sprintHeadlinePct >= 75) {
      addEnergy(3, false);
      setMascotState("passed", {
        message: `Passing Bar GWA (${sprintHeadlinePct.toFixed(1)}%)! Strong work, Counsel.`,
        durationMs: 4500,
      });
    }
  }, [sprintSubmitted, sprintHeadlinePct, setMascotState, addEnergy]);

  function handleLaunchSprint(kind: "SPRINT_3" | "MOCK_BAR_6") {
    const next = createSprintSession(kind);
    router.push(`/sprint/${next.id}`);
  }

  // 1. Hydration state
  if (!hasHydrated) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-6 text-ink">
        <div className="w-full max-w-md rounded-[6px] border border-border-default bg-surface p-8 text-center">
          <div className="mx-auto grid h-11 w-11 place-items-center rounded-[6px] border border-border-default bg-subtle text-accent-legal">
            <Scale size={20} className="animate-pulse" />
          </div>
          <h1 className="serif mt-5 text-xl font-semibold text-ink">
            Loading Consolidated Report Card…
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Computing your SPJI weighted scores and ALAC breakdowns.
          </p>
        </div>
      </main>
    );
  }

  // 2. Fallback when sprint not found
  if (!sprint) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-6 py-12 text-ink">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={springs.smooth}
          className="w-full max-w-lg rounded-[6px] border border-border-default bg-surface p-8 text-center sm:p-10"
        >
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-[6px] border border-border-default bg-subtle text-accent-legal">
            <Layers size={22} />
          </div>
          <h1 className="serif mt-5 text-2xl font-semibold tracking-[-0.02em] text-ink">
            Sprint Report Card Not Found
          </h1>
          <p className="mt-2.5 text-sm leading-6 text-ink-secondary">
            We couldn&apos;t find this booklet in your local review history.
            Start a new timed Bar Sprint or 6-Subject SPJI Mini Mock Bar below.
          </p>

          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <motion.button
              type="button"
              whileHover={subtleLift}
              whileTap={tapScale}
              onClick={() => handleLaunchSprint("SPRINT_3")}
              className="rounded-[6px] border border-border-default bg-surface px-5 py-2.5 text-xs font-medium text-ink transition hover:border-border-strong hover:bg-subtle"
            >
              Start 3-Question Sprint
            </motion.button>
            <motion.button
              type="button"
              whileHover={subtleLift}
              whileTap={tapScale}
              onClick={() => handleLaunchSprint("MOCK_BAR_6")}
              className="rounded-[6px] bg-accent-primary px-5 py-2.5 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover"
            >
              Start 6-Subject Mock Bar
            </motion.button>
          </div>

          <div className="mt-6 flex items-center justify-center gap-4 text-xs font-medium text-accent-legal">
            <Link href="/" className="hover:underline">
              Dashboard
            </Link>
            <span className="text-border-strong">•</span>
            <Link href="/subjects" className="hover:underline">
              Subjects
            </Link>
            <span className="text-border-strong">•</span>
            <Link href="/history" className="hover:underline">
              History
            </Link>
          </div>
        </motion.div>
      </main>
    );
  }

  // 3. Safeguard if sprint is still in progress
  if (sprint.status !== "SUBMITTED") {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-6 py-12 text-ink">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={springs.smooth}
          className="w-full max-w-lg rounded-[6px] border border-border-default bg-surface p-8 text-center sm:p-10"
        >
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-[6px] border border-status-caution/30 bg-[var(--status-caution-bg)] text-status-caution">
            <Clock3 size={22} />
          </div>
          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-status-caution">
            Booklet In Progress
          </p>
          <h1 className="serif mt-2 text-2xl font-semibold tracking-[-0.02em] text-ink">
            {sprint.title}
          </h1>
          <p className="mt-2 text-sm leading-6 text-ink-secondary">
            This booklet hasn&apos;t been submitted yet (
            <strong className="font-mono-tabular text-ink">
              {formatTime(sprint.remainingSeconds)}
            </strong>{" "}
            remaining). Return to the exam room to complete and submit your
            answers.
          </p>
          <div className="mt-7 flex justify-center gap-3">
            <Link
              href={`/sprint/${sprint.id}`}
              className="inline-flex items-center gap-2 rounded-[6px] bg-accent-primary px-6 py-2.5 text-sm font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover"
            >
              Resume Exam Booklet <ArrowRight size={15} />
            </Link>
          </div>
        </motion.div>
      </main>
    );
  }

  const isMockBar = sprint.kind === "MOCK_BAR_6";
  const headlinePct = isMockBar ? metrics.weightedGwa : metrics.avgPct;
  const isPassing = headlinePct >= 75;
  const elapsedSeconds = Math.max(
    1,
    sprint.totalTimeSeconds - sprint.remainingSeconds
  );

  return (
    <main className="min-h-screen bg-canvas text-ink">
      {/* STICKY TOP NAVIGATION */}
      <header className="sticky top-0 z-30 border-b border-border-default bg-surface">
        <div className="mx-auto flex h-14 max-w-[1220px] items-center justify-between gap-4 px-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-sm font-semibold text-ink"
          >
            <span className="grid h-7 w-7 place-items-center rounded-[4px] bg-accent-primary text-accent-primary-fg">
              <Scale size={14} />
            </span>
            <span className="tracking-tight">
              JURISFORGE <span className="text-accent-legal">PH</span>
            </span>
          </Link>

          <nav
            aria-label="Report card navigation"
            className="flex items-center gap-2"
          >
            <ThemeToggle compact layoutGroup="sprint-review-theme-pill" />
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:bg-subtle hover:text-ink"
            >
              <LayoutDashboard size={13} />
              <span className="hidden sm:inline">Dashboard</span>
            </Link>
            <Link
              href="/subjects"
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:bg-subtle hover:text-ink"
            >
              <BookOpen size={13} />
              <span className="hidden sm:inline">Subjects</span>
            </Link>
            <Link
              href="/history"
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:bg-subtle hover:text-ink"
            >
              <History size={13} />
              <span className="hidden sm:inline">History</span>
            </Link>
          </nav>
        </div>
      </header>

      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="mx-auto max-w-[1220px] px-5 py-9 sm:px-8"
      >
        {/* HERO SUMMARY BANNER */}
        <motion.section
          variants={fadeUpItem}
          className="rounded-[6px] border border-border-default bg-surface p-7 sm:p-9"
        >
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-border-default bg-subtle px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent-legal">
                  <Gavel size={12} />
                  {isMockBar
                    ? "Consolidated SPJI Mini Mock Bar Report"
                    : "Consolidated Bar Sprint Report"}
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ${
                    isPassing
                      ? "border-status-pass/30 bg-[var(--status-pass-bg)] text-status-pass"
                      : "border-status-alert/30 bg-[var(--status-alert-bg)] text-status-alert"
                  }`}
                >
                  {isPassing ? (
                    <>
                      <CheckCircle2 size={12} /> PASSED (≥ 75%)
                    </>
                  ) : (
                    <>
                      <AlertTriangle size={12} /> NEEDS WORK (&lt; 75%)
                    </>
                  )}
                </span>
              </div>

              <h1 className="serif mt-3 text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">
                {sprint.title}
              </h1>

              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-secondary">
                <span>
                  {metrics.answeredCount} of {reportItems.length} answered
                </span>
                <span className="text-border-strong">•</span>
                <span className="font-mono-tabular">
                  Elapsed {formatTime(elapsedSeconds)} /{" "}
                  {formatTime(sprint.totalTimeSeconds)}
                </span>
                <span className="text-border-strong">•</span>
                <span>
                  Submitted{" "}
                  {new Date(
                    sprint.submittedAt ?? sprint.createdAt
                  ).toLocaleDateString()}
                </span>
              </p>
            </div>

            {/* Score KPI Tiles */}
            <div className="flex flex-wrap items-center gap-4">
              {showCat && (
                <CodalCat
                  state={isPassing ? "passed" : "analyzing"}
                  size={96}
                  sizeClassName="h-[72px] w-[72px] sm:h-[88px] sm:w-[88px] lg:h-[96px] lg:w-[96px]"
                  autoLateNight={false}
                  ariaLabel={
                    isPassing
                      ? "Codal Cat celebrating a passing Bar GWA"
                      : "Codal Cat reviewing your sprint diagnostics"
                  }
                />
              )}
              {isMockBar && (
                <div className="rounded-[6px] border border-border-default bg-canvas px-5 py-4 text-left sm:text-right">
                  <div className="flex items-center gap-1.5 sm:justify-end">
                    <Award size={13} className="text-accent-legal" />
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-accent-legal">
                      Weighted SPJI Bar GWA
                    </span>
                  </div>
                  <p className="font-mono-tabular mt-1 text-4xl font-semibold tracking-[-0.03em] text-ink sm:text-5xl">
                    {metrics.weightedGwa.toFixed(1)}
                    <span className="text-xl font-normal text-ink-muted">%</span>
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
                    Official 15/20/20/10/10/25 weights
                  </p>
                </div>
              )}

              <div className="rounded-[6px] border border-border-default bg-canvas px-5 py-4 text-left sm:text-right">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Session Average
                </span>
                <p className="font-mono-tabular mt-1 text-4xl font-semibold tracking-[-0.03em] text-ink sm:text-5xl">
                  {metrics.avgOutOfTen.toFixed(1)}
                  <span className="text-lg font-normal text-ink-muted">
                    {" "}
                    / 10
                  </span>
                </p>
                <p className="font-mono-tabular mt-0.5 text-xs font-medium text-ink-secondary">
                  {metrics.avgPct.toFixed(1)}% raw average
                </p>
              </div>
            </div>
          </div>

          {/* 6-Subject SPJI Weight Breakdown Ribbon (for MOCK_BAR_6) */}
          {isMockBar && (
            <div className="mt-7 grid gap-2.5 border-t border-border-default pt-6 sm:grid-cols-2 lg:grid-cols-6">
              {metrics.spjiRows.map((row) => (
                <div
                  key={row.meta.id}
                  className="rounded-[6px] border border-border-default bg-canvas px-3.5 py-3"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="flex items-center gap-1.5 truncate text-[11px] font-semibold text-ink">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-[2px] ${row.meta.dot}`}
                      />
                      <span className="truncate">{row.meta.shortTitle}</span>
                    </span>
                    <span className="font-mono-tabular shrink-0 rounded-[4px] border border-border-default bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-ink-secondary">
                      {row.meta.weight}%
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="font-mono-tabular text-base font-semibold text-ink">
                      {row.subjectPct.toFixed(0)}%
                    </span>
                    <span className="font-mono-tabular text-[11px] font-medium text-ink-muted">
                      +{row.weightedContribution.toFixed(1)} pts
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-[4px] bg-subtle">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, row.subjectPct)}%` }}
                      transition={springs.gentle}
                      className={`h-full rounded-[4px] ${
                        row.subjectPct >= 75
                          ? "bg-status-pass"
                          : row.subjectPct < 60
                          ? "bg-status-alert"
                          : "bg-ink-secondary"
                      }`}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.section>

        {/* AGGREGATE 4-PILLAR ALAC SNAPSHOT */}
        <motion.section
          variants={fadeUpItem}
          className="mt-6 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {[
            {
              label: "A · Categorical Answer",
              score: metrics.pillarAverages.cat,
              max: 2,
            },
            {
              label: "L · Legal Basis",
              score: metrics.pillarAverages.leg,
              max: 3,
            },
            {
              label: "A · Fact Application",
              score: metrics.pillarAverages.app,
              max: 4,
            },
            {
              label: "C · Conclusion",
              score: metrics.pillarAverages.con,
              max: 1,
            },
          ].map((pillar) => {
            const pct = Math.min(
              100,
              Math.round((pillar.score / pillar.max) * 100)
            );
            const barClass =
              pct < 60 ? "bg-status-alert" : "bg-ink-secondary";
            return (
              <div
                key={pillar.label}
                className="rounded-[6px] border border-border-default bg-surface px-5 py-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    {pillar.label}
                  </span>
                  <span
                    className={`font-mono-tabular text-xs font-semibold ${
                      pct < 60 ? "text-status-alert" : "text-ink-secondary"
                    }`}
                  >
                    {pct}%
                  </span>
                </div>
                <p className="font-mono-tabular mt-2 text-2xl font-semibold text-ink">
                  {pillar.score.toFixed(1)}
                  <span className="text-sm font-normal text-ink-muted">
                    {" "}
                    / {pillar.max}
                  </span>
                </p>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-[4px] bg-subtle">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={springs.gentle}
                    className={`h-full rounded-[4px] ${barClass}`}
                  />
                </div>
              </div>
            );
          })}
        </motion.section>

        {/* PER-QUESTION BREAKDOWN GRID */}
        <motion.section variants={fadeUpItem} className="mt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-legal">
                Question-by-Question ALAC Audit
              </p>
              <h2 className="serif mt-1 text-2xl font-semibold tracking-[-0.02em] text-ink">
                Individual Essay Breakdown ({reportItems.length})
              </h2>
            </div>
            <p className="text-xs font-medium text-ink-secondary">
              {metrics.totalMissedFacts === 0
                ? "All material facts spotted across the booklet."
                : `${metrics.totalMissedFacts} material fact${
                    metrics.totalMissedFacts === 1 ? "" : "s"
                  } missed across all questions — open any card to rewrite & re-grade.`}
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {reportItems.map((item) => {
              const { evaluation, question, spjiMeta, attemptId } = item;
              const missedCount =
                evaluation.application.missed_material_facts.length;
              const spottedCount = evaluation.application.spotted_facts.length;
              const scorePct = Math.round(evaluation.total_score * 10);

              const miniPillars: {
                code: string;
                title: string;
                score: number;
                max: number;
                status: AlacStatus;
              }[] = [
                {
                  code: "A",
                  title: "Answer",
                  score: evaluation.categorical_answer.score,
                  max: 2,
                  status: evaluation.categorical_answer.status,
                },
                {
                  code: "L",
                  title: "Law",
                  score: evaluation.legal_basis.score,
                  max: 3,
                  status: evaluation.legal_basis.status,
                },
                {
                  code: "A",
                  title: "Application",
                  score: evaluation.application.score,
                  max: 4,
                  status: evaluation.application.status,
                },
                {
                  code: "C",
                  title: "Conclusion",
                  score: evaluation.conclusion.score,
                  max: 1,
                  status: evaluation.conclusion.status,
                },
              ];

              return (
                <motion.article
                  key={`${question.id}-${item.index}`}
                  whileHover={subtleLift}
                  transition={springs.snappy}
                  className="flex flex-col justify-between rounded-[6px] border border-border-default bg-surface p-6"
                >
                  <div>
                    {/* Card Header: Question # + SPJI Subject + Weight Badge + Score */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-tabular inline-flex items-center rounded-[4px] bg-accent-primary px-2 py-0.5 text-[11px] font-semibold text-accent-primary-fg">
                            Q{item.index + 1}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-border-default bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                            <span
                              className={`h-2 w-2 rounded-[2px] ${spjiMeta.dot}`}
                            />
                            {spjiMeta.shortTitle} · {spjiMeta.weight}%
                          </span>
                          {item.flagged && (
                            <span className="inline-flex items-center gap-1 rounded-[4px] border border-status-caution/30 bg-[var(--status-caution-bg)] px-2 py-0.5 text-[10px] font-semibold text-status-caution">
                              <Flag size={9} fill="currentColor" /> Flagged
                            </span>
                          )}
                        </div>

                        <h3 className="serif mt-2.5 text-lg font-semibold leading-snug text-ink">
                          {question.topic}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-ink-secondary">
                          {question.questionPrompt}
                        </p>
                      </div>

                      <div
                        className={`font-mono-tabular shrink-0 rounded-[6px] px-3 py-2 text-right ${scoreBadgeStyle(
                          evaluation.total_score
                        )}`}
                      >
                        <p className="text-xl font-semibold leading-none">
                          {evaluation.total_score.toFixed(1)}
                          <span className="text-xs font-normal opacity-75">
                            /10
                          </span>
                        </p>
                        <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider opacity-85">
                          {scorePct}%
                        </p>
                      </div>
                    </div>

                    {/* 4-Pillar Mini Scores (A / L / A / C) */}
                    <div className="mt-4 grid grid-cols-4 gap-2">
                      {miniPillars.map((mp) => (
                        <div
                          key={`${mp.code}-${mp.title}`}
                          className={`rounded-[4px] border px-2.5 py-2 text-center ${pillarBadgeStyle(
                            mp.status
                          )}`}
                          title={`${mp.title}: ${mp.score}/${mp.max} (${mp.status})`}
                        >
                          <p className="text-[10px] font-semibold uppercase tracking-wider opacity-85">
                            {mp.code} · {mp.title.slice(0, 3)}
                          </p>
                          <p className="font-mono-tabular mt-0.5 text-sm font-semibold">
                            {mp.score}
                            <span className="text-[11px] font-normal opacity-75">
                              /{mp.max}
                            </span>
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Missed Material Facts & Word Count Strip */}
                    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                      {missedCount > 0 ? (
                        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-status-alert/30 bg-[var(--status-alert-bg)] px-2.5 py-1 font-medium text-status-alert">
                          <CircleAlert size={13} />
                          {missedCount} missed material fact
                          {missedCount === 1 ? "" : "s"}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-status-pass/30 bg-[var(--status-pass-bg)] px-2.5 py-1 font-medium text-status-pass">
                          <CheckCircle2 size={13} />
                          All material facts spotted ({spottedCount})
                        </span>
                      )}

                      <span className="font-mono-tabular rounded-[4px] border border-border-default bg-subtle px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
                        {item.answered ? `${item.wordCount} words` : "Blank draft"}
                      </span>
                    </div>

                    {/* Concise Examiner Note */}
                    <p className="mt-3.5 line-clamp-2 rounded-[6px] border border-border-default bg-canvas px-3.5 py-2.5 text-xs leading-5 text-ink-secondary">
                      <strong className="font-semibold text-ink">Examiner: </strong>
                      {evaluation.bar_examiner_overall_note}
                    </p>
                  </div>

                  {/* Action Footer: Open Full ALAC X-Ray & Rewrite */}
                  <div className="mt-5 flex items-center justify-between border-t border-border-default pt-4">
                    <span className="text-[11px] font-medium text-ink-muted">
                      {spjiMeta.daySchedule}
                    </span>

                    {attemptId ? (
                      <Link
                        href={`/review/${attemptId}`}
                        className="inline-flex items-center gap-1.5 rounded-[6px] bg-accent-primary px-3.5 py-2 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover"
                      >
                        Open Full ALAC X-Ray &amp; Rewrite
                        <ArrowRight size={13} />
                      </Link>
                    ) : (
                      <Link
                        href={`/exam/${question.id}`}
                        className="inline-flex items-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-3.5 py-2 text-xs font-medium text-accent-legal transition hover:border-border-strong hover:bg-subtle"
                      >
                        Practice Question <ArrowRight size={13} />
                      </Link>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </div>
        </motion.section>

        {/* FOOTER ACTIONS: LAUNCH ANOTHER SPRINT OR MINI MOCK BAR */}
        <motion.section
          variants={fadeUpItem}
          className="mt-9 flex flex-col items-start justify-between gap-6 rounded-[6px] border border-border-default bg-surface p-6 sm:flex-row sm:items-center sm:p-8"
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-legal">
              Next Timed Session
            </p>
            <h2 className="serif mt-1 text-xl font-semibold text-ink">
              Start another timed booklet
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Run another 3-Question Bar Sprint or simulate all 6 SPJI Bar
              subjects under unified Examplify timing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <motion.button
              type="button"
              whileHover={subtleLift}
              whileTap={tapScale}
              onClick={() => handleLaunchSprint("SPRINT_3")}
              className="inline-flex items-center gap-2 rounded-[6px] border border-border-default bg-surface px-4 py-2.5 text-xs font-medium text-ink transition hover:border-border-strong hover:bg-subtle"
            >
              <Clock3 size={14} className="text-accent-legal" />
              New 3-Question Bar Sprint
            </motion.button>

            <motion.button
              type="button"
              whileHover={subtleLift}
              whileTap={tapScale}
              onClick={() => handleLaunchSprint("MOCK_BAR_6")}
              className="inline-flex items-center gap-2 rounded-[6px] bg-accent-primary px-4 py-2.5 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover"
            >
              <Gavel size={14} />
              New 6-Subject SPJI Mini Mock Bar
              <ArrowRight size={14} />
            </motion.button>
          </div>
        </motion.section>

        <div className="mt-6 flex items-center justify-center gap-4 text-xs font-medium text-ink-muted">
          <Link
            href="/"
            className="inline-flex items-center gap-1 transition hover:text-ink"
          >
            <ArrowLeft size={12} /> Return to Dashboard
          </Link>
          <span className="text-border-strong">•</span>
          <Link href="/subjects" className="transition hover:text-ink">
            Browse All SPJI Subjects
          </Link>
          <span className="text-border-strong">•</span>
          <Link href="/history" className="transition hover:text-ink">
            View Full Attempt History
          </Link>
        </div>
      </motion.div>
    </main>
  );
}
