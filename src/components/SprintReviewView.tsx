"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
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
  LayoutDashboard,
  Scale,
} from "lucide-react";
import { useAppFeedback } from "@/components/AppShell";
import { emptySprintItem, loadSprintDraft } from "@/components/exam/SprintDraftStorage";
import { countWords, formatManilaDate } from "@/components/exam/exam-helpers";
import { buildSprintReport } from "@/components/exam/SprintGrading";
import {
  SprintUnavailable,
  useSprintSession,
  type ReadySprint,
} from "@/components/exam/SprintSessionSource";
import { CodalCat } from "@/components/mascot/CodalCat";
import { useMascot } from "@/components/mascot/MascotProvider";
import { AccountUnavailableNotice } from "@/components/session/AccountUnavailableNotice";
import { MiniMockQuotaDialog, useSessionLauncher } from "@/components/study/SessionLauncher";
import { ThemeToggle } from "@/components/ThemeProvider";
import { Notice } from "@/components/ui/Notice";
import { formatTime } from "@/lib/exam-utils";
import { fadeUpItem, springs, staggerContainer, subtleLift, tapScale } from "@/lib/motion";
import { useStudyStore } from "@/lib/store";
import { getSpjiMeta, spjiBarSubjects } from "@/lib/syllabus/ph-subjects";
import type { AlacEvaluation, AlacStatus } from "@/lib/types/domain";

const mean = (values: number[]) =>
  values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;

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
  const userId = useStudyStore((s) => s.activeUserId);
  const source = useSprintSession(sprintId);

  if (source.state !== "ready") {
    return <SprintUnavailable source={source} path={`/sprint/${sprintId}/review`} />;
  }

  const { sprint, questions } = source;
  if (sprint.status !== "SUBMITTED") {
    return (
      <main className="grid min-h-[100dvh] place-items-center bg-canvas px-6 py-12 text-center text-ink">
        <div className="max-w-md">
          <h1 className="serif text-2xl font-semibold text-ink">{sprint.title}</h1>
          <p className="mt-2 text-sm leading-6 text-ink-secondary">
            This booklet has not been submitted yet. You have{" "}
            <strong className="font-mono-tabular text-ink">{formatTime(sprint.remainingSeconds)}</strong>{" "}
            remaining.
          </p>
          <Link
            href={`/sprint/${sprint.id}`}
            className="apple-btn-primary mt-6 inline-flex min-h-[44px] items-center gap-2 px-5 text-sm font-semibold"
          >
            Resume booklet <ArrowRight size={15} />
          </Link>
        </div>
      </main>
    );
  }

  return (
    <ReportCard key={`${userId ?? "local"}:${sprint.id}`} sprint={sprint} questions={questions} userId={userId} />
  );
}

function ReportCard({ sprint, questions, userId }: ReadySprint & { userId: string | null }) {
  const {
    setMascotState,
    setInlineVisible,
    addEnergy,
    showCompanion,
    hydrated: mascotHydrated,
  } = useMascot();
  const showCat = !mascotHydrated || showCompanion;
  const { notify } = useAppFeedback();
  const attempts = useStudyStore((s) => s.attempts);
  const launcher = useSessionLauncher();
  // Writing this device holds that the account never received.
  const [deviceCopy] = useState(() => loadSprintDraft(userId, sprint.id));

  useEffect(() => {
    setInlineVisible("sprint-review-inline", showCat);
    return () => setInlineVisible("sprint-review-inline", false);
  }, [showCat, setInlineVisible]);

  const report = useMemo(
    () => sprint.report ?? buildSprintReport(sprint.id, questions, sprint.drafts, attempts),
    [sprint, questions, attempts]
  );

  const reportItems = questions.map((question, index) => {
    const entry = report.items.find((item) => item.questionId === question.id);
    const draft = sprint.drafts[question.id] ?? emptySprintItem(question.id);
    const scorePct = entry?.scorePct ?? null;
    const attempt = scorePct === null ? undefined : attempts.find((a) => a.id === entry?.attemptId);
    const unsent = deviceCopy?.unsynced.includes(question.id)
      ? deviceCopy.drafts[question.id]?.answer
      : undefined;
    const answer = attempt?.answer ?? (draft.answer || unsent || "");
    return {
      index,
      question,
      spjiMeta: getSpjiMeta(question.spjiSubjectId),
      attempt,
      attemptId: scorePct === null ? null : (entry?.attemptId ?? null),
      scorePct,
      evaluation: attempt?.evaluation,
      answer,
      flagged: draft.flagged,
      wordCount: countWords(answer),
    };
  });

  const scores = reportItems.flatMap((r) => (r.scorePct === null ? [] : [r.scorePct]));
  const evaluations = reportItems.flatMap((r) => (r.evaluation ? [r.evaluation] : []));
  const avgPct = mean(scores);
  const pillarAverage = (pick: (e: AlacEvaluation) => number) => mean(evaluations.map(pick)) ?? 0;
  const ungradedCount = reportItems.length - scores.length;
  const answeredCount = reportItems.filter((r) => r.wordCount > 0).length;
  const totalMissedFacts = evaluations.reduce(
    (sum, e) => sum + e.application.missed_material_facts.length,
    0
  );
  const spjiRows = spjiBarSubjects.map((meta) => {
    const subjectPct = mean(
      reportItems.flatMap((r) =>
        r.question.spjiSubjectId === meta.id && r.scorePct !== null ? [r.scorePct] : []
      )
    );
    return { meta, subjectPct };
  });

  const headlinePct = report.weightedPct;
  const isLocalCheckReport = evaluations.some((e) => e.source === "local_check");
  const isPassing =
    !isLocalCheckReport &&
    headlinePct !== null &&
    headlinePct >= report.passingLine;
  const isMockBar = sprint.kind === "MOCK_BAR_6";
  const elapsedSeconds = Math.max(0, sprint.totalTimeSeconds - sprint.remainingSeconds);

  useEffect(() => {
    if (!isPassing) return;
    addEnergy(3, false);
    setMascotState("passed", {
      message: `You passed this booklet at ${headlinePct!.toFixed(1)}%. Strong work, Counsel.`,
      durationMs: 4500,
    });
  }, [isPassing, headlinePct, setMascotState, addEnergy]);

  function handleLaunchSprint(kind: "SPRINT_3" | "MOCK_BAR_6") {
    if (launcher.isLaunching) {
      notify("Your new session is starting", { tone: "info" });
      return;
    }
    void launcher.launchSession(kind, { mode: sprint.mode });
  }

  return (
    <main className="min-h-screen bg-canvas text-ink">
      {/* STICKY TOP NAVIGATION */}
      <header className="sticky top-0 z-30 border-b border-border-default bg-surface">
        <div className="mx-auto flex h-14 max-w-[1220px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-8">
          <Link
            href="/"
            aria-label="JurisForge PH home"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-2.5 text-sm font-semibold text-ink sm:min-w-0 sm:justify-start"
          >
            <span className="grid h-7 w-7 place-items-center rounded-[4px] bg-accent-primary text-accent-primary-fg">
              <Scale size={14} aria-hidden="true" />
            </span>
            <span className="hidden tracking-tight sm:inline">
              JURISFORGE <span className="text-accent-legal">PH</span>
            </span>
          </Link>

          <nav
            aria-label="Report card navigation"
            className="flex items-center gap-1.5 sm:gap-2"
          >
            <ThemeToggle compact layoutGroup="sprint-review-theme-pill" />
            <Link
              href="/"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:bg-subtle hover:text-ink sm:min-h-0 sm:min-w-0 sm:px-3"
            >
              <LayoutDashboard size={13} aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Dashboard</span>
            </Link>
            <Link
              href="/subjects"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:bg-subtle hover:text-ink sm:min-h-0 sm:min-w-0 sm:px-3"
            >
              <BookOpen size={13} aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">Subjects</span>
            </Link>
            <Link
              href="/history"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:bg-subtle hover:text-ink sm:min-h-0 sm:min-w-0 sm:px-3"
            >
              <History size={13} aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">History</span>
            </Link>
          </nav>
        </div>
      </header>

      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="mx-auto max-w-[1220px] px-4 py-7 sm:px-8 sm:py-9"
      >
        <AccountUnavailableNotice className="mb-4" />
        {isLocalCheckReport && (
          <div className="mb-4">
            <Notice tone="caution">
              Demo check only. This looks at structure, not legal correctness.
            </Notice>
          </div>
        )}
        {ungradedCount > 0 && (
          <div className="mb-4">
            <Notice tone="info">
              {ungradedCount} of {reportItems.length} answers {ungradedCount === 1 ? "was" : "were"} not
              graded and {ungradedCount === 1 ? "is" : "are"} left out of every score below.
            </Notice>
          </div>
        )}

        {/* HERO SUMMARY BANNER */}
        <motion.section
          variants={fadeUpItem}
          className="rounded-[6px] border border-border-default bg-surface p-5 sm:p-9"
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

                {headlinePct !== null && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ${
                      isLocalCheckReport
                        ? "border-border-default bg-subtle text-ink-secondary"
                        : isPassing
                          ? "border-status-pass/30 bg-[var(--status-pass-bg)] text-status-pass"
                          : "border-status-alert/30 bg-[var(--status-alert-bg)] text-status-alert"
                    }`}
                  >
                    {isLocalCheckReport ? (
                      <>
                        <BookOpen size={12} /> Structure check
                      </>
                    ) : isPassing ? (
                      <>
                        <CheckCircle2 size={12} /> PASSED (≥ 75%)
                      </>
                    ) : (
                      <>
                        <AlertTriangle size={12} /> NEEDS WORK (&lt; 75%)
                      </>
                    )}
                  </span>
                )}
              </div>

              <h1 className="serif mt-3 text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">
                {sprint.title}
              </h1>

              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-secondary">
                <span>
                  {answeredCount} of {reportItems.length} answered
                </span>
                <span className="text-border-strong">•</span>
                <span className="font-mono-tabular">
                  Elapsed {formatTime(elapsedSeconds)} /{" "}
                  {formatTime(sprint.totalTimeSeconds)}
                </span>
                <span className="text-border-strong">•</span>
                <span>
                  Submitted{" "}
                  {formatManilaDate(sprint.submittedAt ?? sprint.createdAt)}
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
              <div className="text-left sm:border-l sm:border-border-default sm:pl-5 sm:text-right">
                <div className="flex items-center gap-1.5 sm:justify-end">
                  <Award size={13} className="text-accent-legal" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-accent-legal">
                    {isMockBar ? "Weighted SPJI Bar GWA" : "Weighted score"}
                  </span>
                </div>
                <p className="font-mono-tabular mt-1 text-4xl font-semibold tracking-[-0.03em] text-ink sm:text-5xl">
                  {headlinePct === null ? (
                    <span className="text-2xl">Not graded</span>
                  ) : (
                    <>
                      {headlinePct.toFixed(1)}
                      <span className="text-xl font-normal text-ink-muted">%</span>
                    </>
                  )}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-ink-muted">
                  Covers {report.coveredWeight} of 100 weight points · passing is {report.passingLine}%
                </p>
              </div>

              <div className="text-left sm:border-l sm:border-border-default sm:pl-5 sm:text-right">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Session average
                </span>
                <p className="font-mono-tabular mt-1 text-4xl font-semibold tracking-[-0.03em] text-ink sm:text-5xl">
                  {avgPct === null ? (
                    <span className="text-2xl">Not graded</span>
                  ) : (
                    <>
                      {(avgPct / 10).toFixed(1)}
                      <span className="text-lg font-normal text-ink-muted"> / 10</span>
                    </>
                  )}
                </p>
                <p className="font-mono-tabular mt-0.5 text-xs font-medium text-ink-secondary">
                  {scores.length} of {reportItems.length} answers graded
                </p>
              </div>
            </div>
          </div>

          {/* 6-Subject SPJI Weight Breakdown Ribbon (for MOCK_BAR_6) */}
          {isMockBar && (
            <div className="mt-7 grid gap-2.5 border-t border-border-default pt-6 sm:grid-cols-2 lg:grid-cols-6">
              {spjiRows.map((row) => (
                <div key={row.meta.id} className="min-w-0 py-1">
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
                      {row.subjectPct === null ? "Not graded" : `${row.subjectPct.toFixed(0)}%`}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-[4px] bg-subtle">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${row.subjectPct ?? 0}%` }}
                      transition={springs.gentle}
                      className={`h-full rounded-[4px] ${
                        (row.subjectPct ?? 0) >= 75
                          ? "bg-status-pass"
                          : (row.subjectPct ?? 0) < 60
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
        {evaluations.length > 0 && (
        <motion.section
          variants={fadeUpItem}
          className="mt-6 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {[
            {
              label: "A · Categorical Answer",
              score: pillarAverage((e) => e.categorical_answer.score),
              max: 2,
            },
            {
              label: "L · Legal Basis",
              score: pillarAverage((e) => e.legal_basis.score),
              max: 3,
            },
            {
              label: "A · Fact Application",
              score: pillarAverage((e) => e.application.score),
              max: 4,
            },
            {
              label: "C · Conclusion",
              score: pillarAverage((e) => e.conclusion.score),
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
        )}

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
              {evaluations.length === 0
                ? ""
                : totalMissedFacts === 0
                ? "No missed material facts were recorded."
                : `${totalMissedFacts} material fact${
                    totalMissedFacts === 1 ? "" : "s"
                  } missed. Open a card to rewrite and re-grade.`}
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {reportItems.map((item) => {
              const { evaluation, question, spjiMeta, attemptId, scorePct } = item;
              const missedCount = evaluation?.application.missed_material_facts.length ?? 0;
              const spottedCount = evaluation?.application.spotted_facts.length ?? 0;

              const miniPillars: {
                code: string;
                title: string;
                score: number;
                max: number;
                status: AlacStatus;
              }[] = evaluation
                ? [
                    { code: "A", title: "Answer", max: 2, ...evaluation.categorical_answer },
                    { code: "L", title: "Law", max: 3, ...evaluation.legal_basis },
                    { code: "A", title: "Application", max: 4, ...evaluation.application },
                    { code: "C", title: "Conclusion", max: 1, ...evaluation.conclusion },
                  ]
                : [];

              return (
                <motion.article
                  key={question.id}
                  whileHover={subtleLift}
                  transition={springs.snappy}
                  className="flex min-w-0 flex-col justify-between rounded-[6px] border border-border-default bg-surface p-5 sm:p-6"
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
                            <span className={`h-2 w-2 rounded-[2px] ${spjiMeta.dot}`} />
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
                          {question.questionPrompt || question.factPattern}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-ink-muted">{question.sourceLabel}</p>
                      </div>

                      {scorePct === null ? (
                        <p className="shrink-0 rounded-[6px] border border-border-default bg-subtle px-3 py-2 text-xs font-semibold text-ink-secondary">
                          Not graded
                        </p>
                      ) : (
                        <div
                          className={`font-mono-tabular shrink-0 rounded-[6px] px-3 py-2 text-right ${scoreBadgeStyle(
                            scorePct / 10
                          )}`}
                        >
                          <p className="text-xl font-semibold leading-none">
                            {(scorePct / 10).toFixed(1)}
                            <span className="text-xs font-normal opacity-75">/10</span>
                          </p>
                          <p className="mt-1 text-[10px] font-semibold uppercase tracking-wider opacity-85">
                            {Math.round(scorePct)}%
                          </p>
                        </div>
                      )}
                    </div>

                    {/* 4-Pillar Mini Scores (A / L / A / C) */}
                    {evaluation && (
                      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {miniPillars.map((mp) => (
                          <div
                            key={mp.title}
                            className={`rounded-[4px] border px-2.5 py-2 text-center ${pillarBadgeStyle(
                              mp.status
                            )}`}
                            title={`${mp.title}: ${mp.score}/${mp.max}`}
                          >
                            <p className="text-[10px] font-semibold uppercase tracking-wider opacity-85">
                              {mp.code} · {mp.title.slice(0, 3)}
                            </p>
                            <p className="font-mono-tabular mt-0.5 text-sm font-semibold">
                              {mp.score}
                              <span className="text-[11px] font-normal opacity-75">/{mp.max}</span>
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Missed Material Facts & Word Count Strip */}
                    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                      {missedCount > 0 ? (
                        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-status-alert/30 bg-[var(--status-alert-bg)] px-2.5 py-1 font-medium text-status-alert">
                          <CircleAlert size={13} />
                          {missedCount} missed material fact
                          {missedCount === 1 ? "" : "s"}
                        </span>
                      ) : spottedCount > 0 ? (
                        <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-status-pass/30 bg-[var(--status-pass-bg)] px-2.5 py-1 font-medium text-status-pass">
                          <CheckCircle2 size={13} />
                          All material facts spotted ({spottedCount})
                        </span>
                      ) : null}

                      <span className="font-mono-tabular rounded-[4px] border border-border-default bg-subtle px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
                        {item.wordCount ? `${item.wordCount} words` : "Blank answer"}
                      </span>
                    </div>

                    {evaluation ? (
                      <p className="mt-3.5 line-clamp-2 border-l-2 border-border-strong pl-3 text-xs leading-5 text-ink-secondary">
                        <strong className="font-semibold text-ink">Examiner: </strong>
                        {evaluation.bar_examiner_overall_note}
                      </p>
                    ) : scorePct === null && item.answer ? (
                      <details className="mt-3.5 text-xs leading-5 text-ink-secondary">
                        <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold text-ink sm:min-h-0">
                          Your answer
                        </summary>
                        <p className="serif mt-2 whitespace-pre-wrap text-sm">{item.answer}</p>
                      </details>
                    ) : null}
                  </div>

                  {/* Action Footer: Open Full ALAC X-Ray & Rewrite */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border-default pt-4">
                    <span className="text-[11px] font-medium text-ink-muted">
                      {spjiMeta.daySchedule}
                    </span>

                    {attemptId ? (
                      <Link
                        href={`/review/${attemptId}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-accent-primary px-3.5 py-2 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover sm:min-h-0"
                      >
                        Open ALAC X-Ray
                        <ArrowRight size={13} />
                      </Link>
                    ) : (
                      <Link
                        href={`/exam/${question.id}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-3.5 py-2 text-xs font-medium text-accent-legal transition hover:border-border-strong hover:bg-subtle sm:min-h-0"
                      >
                        Practice question <ArrowRight size={13} />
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
          className="mt-9 flex flex-col items-start justify-between gap-6 rounded-[6px] border border-border-default bg-surface p-5 sm:flex-row sm:items-center sm:p-8"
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
              subjects under one shared timer.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <motion.button
              type="button"
              whileHover={subtleLift}
              whileTap={tapScale}
              onClick={() => handleLaunchSprint("SPRINT_3")}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-border-default bg-surface px-4 py-2.5 text-xs font-medium text-ink transition hover:border-border-strong hover:bg-subtle sm:min-h-0"
            >
              <Clock3 size={14} className="text-accent-legal" />
              New 3-Question Bar Sprint
            </motion.button>

            <motion.button
              type="button"
              whileHover={subtleLift}
              whileTap={tapScale}
              onClick={() => handleLaunchSprint("MOCK_BAR_6")}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] bg-accent-primary px-4 py-2.5 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover sm:min-h-0"
            >
              <Gavel size={14} />
              New 6-Subject SPJI Mini Mock Bar
              <ArrowRight size={14} />
            </motion.button>
          </div>
        </motion.section>

        {launcher.error && (
          <div className="mt-4">
            <Notice
              onRetry={launcher.error.retryable ? launcher.retryLaunch : undefined}
              retrying={launcher.isLaunching}
            >
              {launcher.error.message}
            </Notice>
          </div>
        )}
        <MiniMockQuotaDialog
          pending={launcher.pendingMiniMock}
          busy={launcher.isLaunching}
          onConfirm={launcher.confirmMiniMock}
          onCancel={launcher.cancelMiniMock}
          onUpgrade={() => launcher.openUpgrade()}
        />

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-medium text-ink-muted">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-1 transition hover:text-ink sm:min-h-0"
          >
            <ArrowLeft size={12} /> Return to Dashboard
          </Link>
          <span aria-hidden="true" className="text-border-strong">•</span>
          <Link href="/subjects" className="inline-flex min-h-[44px] items-center transition hover:text-ink sm:min-h-0">
            Browse All SPJI Subjects
          </Link>
          <span aria-hidden="true" className="text-border-strong">•</span>
          <Link href="/history" className="inline-flex min-h-[44px] items-center transition hover:text-ink sm:min-h-0">
            View Full Attempt History
          </Link>
        </div>
      </motion.div>
    </main>
  );
}
