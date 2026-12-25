"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  BookText,
  ChevronRight,
  FileCheck2,
  FilePlus2,
  FileSignature,
  Flame,
  Gavel,
  Layers,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { StudyHeader, useAppFeedback } from "@/components/AppShell";
import { CodalDrawer } from "@/components/CodalDrawer";
import { AlacMascotCoach } from "@/components/mascot/AlacMascotCoach";
import { useSession } from "@/components/session/SessionProvider";
import {
  MiniMockQuotaDialog,
  useSessionLauncher,
} from "@/components/study/SessionLauncher";
import {
  filterAttemptsForAverages,
  getRemainingUsage,
  isLocalCheckAttempt,
} from "@/components/study/study-helpers";
import { useScBarDrill } from "@/components/study/useScBarDrill";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import {
  fadeUpItem,
  springs,
  staggerContainer,
  subtleLift,
  tapScale,
} from "@/lib/motion";
import {
  collectStudyQuestions,
  computeAlacSummary,
  computeSpjiGwa,
  useStudyStore,
} from "@/lib/store";
import { computeStreakDays, computeTodayCount } from "@/lib/study-stats";
import {
  getQuestionsBySpjiSubject,
  lawSchoolSubjects,
  spjiBarSubjects,
} from "@/lib/syllabus/ph-subjects";

function DashboardSkeleton() {
  return (
    <SkeletonGroup
      label="Loading your Bar workbench"
      className="space-y-6"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-4 w-80" />
        </div>
        <div className="flex gap-2.5">
          <Skeleton className="h-10 w-44" />
          <Skeleton className="h-10 w-36" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div key={idx} className="apple-card space-y-3 p-5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-2 w-full" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="h-[74px] w-full rounded-[14px]" />
            ))}
          </div>
          <div className="apple-card space-y-3 p-5">
            <Skeleton className="h-9 w-56" />
            {Array.from({ length: 4 }).map((_, idx) => (
              <Skeleton key={idx} className="h-12 w-full" />
            ))}
          </div>
        </div>
        <div className="apple-card space-y-3 p-5 lg:col-span-4">
          <Skeleton className="h-5 w-36" />
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-14 w-full" />
          ))}
        </div>
      </div>
    </SkeletonGroup>
  );
}

export default function Dashboard() {
  const { openGenerator } = useAppFeedback();
  const {
    status: sessionStatus,
    me,
    isDemo,
    error: sessionError,
    refresh: refreshSession,
  } = useSession();

  const hasHydrated = useStudyStore((s) => s.hasHydrated);
  const profile = useStudyStore((s) => s.profile);
  const attempts = useStudyStore((s) => s.attempts);
  const customQuestions = useStudyStore((s) => s.customQuestions);
  const sprints = useStudyStore((s) => s.sprints);
  const resolveQuestion = useStudyStore((s) => s.resolveQuestion);

  const [syllabusTab, setSyllabusTab] = useState<"SPJI" | "LAW_SCHOOL">(
    profile.defaultMode === "LAW_SCHOOL" ? "LAW_SCHOOL" : "SPJI"
  );
  const userSwitchedTabRef = useRef(false);

  useEffect(() => {
    if (!hasHydrated || userSwitchedTabRef.current) return;
    setSyllabusTab(profile.defaultMode === "LAW_SCHOOL" ? "LAW_SCHOOL" : "SPJI");
  }, [hasHydrated, profile.defaultMode]);

  const [query, setQuery] = useState("");
  const [selectedPillarKey, setSelectedPillarKey] = useState<
    "categorical_answer" | "legal_basis" | "application" | "conclusion"
  >("application");
  const [codalsOpen, setCodalsOpen] = useState(false);

  const analyticsAttempts = useMemo(
    () => filterAttemptsForAverages(attempts, isDemo),
    [attempts, isDemo]
  );

  const hasAnyAttempts = attempts.length > 0;
  const hasGradedData = analyticsAttempts.length > 0;

  const alac = useMemo(
    () => computeAlacSummary(analyticsAttempts),
    [analyticsAttempts]
  );
  const gwaQuestions = useMemo(
    () => collectStudyQuestions(customQuestions, sprints),
    [customQuestions, sprints]
  );
  const gwa = useMemo(
    () => computeSpjiGwa(analyticsAttempts, gwaQuestions),
    [analyticsAttempts, gwaQuestions]
  );

  const streakDays = useMemo(() => computeStreakDays(attempts), [attempts]);
  const todayCount = useMemo(() => computeTodayCount(attempts), [attempts]);

  const hasDemoLocalChecks = useMemo(
    () => isDemo && analyticsAttempts.some(isLocalCheckAttempt),
    [isDemo, analyticsAttempts]
  );

  const recommendedSpji = gwa.prioritySubject;

  const {
    startSubjectDrill,
    retryDrill,
    drillingKey,
    drillError,
  } = useScBarDrill(recommendedSpji.id);

  const {
    launchSession,
    retryLaunch,
    launchingKey,
    isLaunching,
    error: sessionLaunchError,
    pendingMiniMock,
    confirmMiniMock,
    cancelMiniMock,
    openUpgrade,
  } = useSessionLauncher();

  const weakestPillarKey = useMemo(() => {
    if (!hasGradedData) return null;
    const sorted = [...alac.pillars].sort((a, b) => a.pct - b.pct);
    return sorted[0]?.key ?? null;
  }, [alac.pillars, hasGradedData]);

  const selectedPillar =
    alac.pillars.find((p) => p.key === selectedPillarKey) ?? alac.pillars[2];

  const spjiRows = useMemo(
    () =>
      spjiBarSubjects.map((meta) => {
        const stats = gwa.subjects.find((s) => s.id === meta.id);
        const questionCount = getQuestionsBySpjiSubject(
          meta.id,
          customQuestions
        ).length;
        return {
          ...meta,
          attemptsCount: stats?.attemptsCount ?? 0,
          averagePct: stats?.averagePct ?? null,
          questionCount,
        };
      }),
    [gwa.subjects, customQuestions]
  );

  const filteredSpji = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return spjiRows;
    return spjiRows.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.shortTitle.toLowerCase().includes(q) ||
        s.topicHint.toLowerCase().includes(q) ||
        s.subAreas.some((area) => area.toLowerCase().includes(q))
    );
  }, [spjiRows, query]);

  const filteredLawSchool = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return lawSchoolSubjects;
    return lawSchoolSubjects
      .map((tier) => ({
        ...tier,
        subjects: tier.subjects.filter(
          (subj) =>
            subj.name.toLowerCase().includes(q) ||
            tier.year.toLowerCase().includes(q) ||
            tier.title.toLowerCase().includes(q)
        ),
      }))
      .filter((tier) => tier.subjects.length > 0);
  }, [query]);

  const recentAttempts = useMemo(() => attempts.slice(0, 5), [attempts]);

  const remainingAiEssays = !isDemo
    ? getRemainingUsage(me?.usage, "grade")
    : null;
  const aiEssayLimit = !isDemo ? me?.usage?.meters?.grade?.limit ?? null : null;

  const trimmedName = profile.name.trim();
  const isLoading = sessionStatus === "loading" || !hasHydrated;

  return (
    <main className="min-h-screen w-full max-w-full overflow-x-clip bg-canvas text-ink">
      <StudyHeader />

      <div className="mx-auto max-w-[1320px] space-y-6 px-4 pb-24 pt-6 sm:px-6 md:pb-14 md:pt-8 lg:px-8">
        {isLoading ? (
          <DashboardSkeleton />
        ) : sessionStatus === "error" && sessionError ? (
          <Notice
            tone="error"
            title="Could not load your workbench"
            onRetry={
              sessionError.retryable ? () => void refreshSession() : undefined
            }
          >
            {sessionError.message}
          </Notice>
        ) : (
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="space-y-6"
          >
            {/* Slim demo mode notice */}
            {isDemo && (
              <motion.div variants={fadeUpItem}>
                <Notice
                  tone="info"
                  action={
                    <Link
                      href="/settings"
                      className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-semibold sm:min-h-[34px]"
                    >
                      Settings
                    </Link>
                  }
                >
                  Demo mode. Your work is saved only in this browser.
                </Notice>
              </motion.div>
            )}

            {/* Clean Page Header */}
            <motion.section
              variants={fadeUpItem}
              className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"
            >
              <div className="min-w-0">
                {trimmedName && (
                  <p className="text-xs font-semibold text-accent-primary">
                    Welcome back, {trimmedName}
                  </p>
                )}
                <h1 className="mt-0.5 text-[24px] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[28px]">
                  Bar Examination Workbench
                </h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13.5px] text-ink-secondary">
                  <span>
                    SPJI 6-Subject Syllabus (Bar Bulletin No. 1, 2027) &middot;
                    75% passing mark
                  </span>
                  {remainingAiEssays !== null && aiEssayLimit !== null && (
                    <span className="font-mono-tabular text-[12px] text-ink-muted">
                      &middot; {remainingAiEssays} of {aiEssayLimit} AI essays
                      left today
                    </span>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  disabled={drillingKey === "primary-drill"}
                  onClick={() =>
                    void startSubjectDrill(
                      recommendedSpji.id,
                      recommendedSpji.defaultQuestionId,
                      "primary-drill"
                    )
                  }
                  className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-4 text-[13px] font-semibold disabled:opacity-60 sm:h-10 sm:min-h-0 sm:w-auto"
                >
                  {drillingKey === "primary-drill" ? (
                    <>
                      <Loader2
                        size={14}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                      Opening past Bar question…
                    </>
                  ) : (
                    <>
                      Drill {recommendedSpji.shortTitle} ({profile.timerMinutes}
                      m)
                      <ArrowRight size={14} aria-hidden="true" />
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openGenerator(recommendedSpji.id)}
                  className="apple-btn-secondary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-4 text-[13px] font-medium text-ink sm:h-10 sm:min-h-0 sm:w-auto"
                >
                  <FilePlus2
                    size={14}
                    aria-hidden="true"
                    className="text-accent-primary"
                  />
                  Generate practice problem
                </button>
              </div>
            </motion.section>

            {/* Surface session launch or SC Bar drill errors */}
            {sessionLaunchError && (
              <Notice
                tone="error"
                onRetry={
                  sessionLaunchError.retryable ? retryLaunch : undefined
                }
                retrying={isLaunching}
              >
                {sessionLaunchError.message}
              </Notice>
            )}
            {drillError && (
              <Notice
                tone="error"
                onRetry={drillError.retryable ? retryDrill : undefined}
                retrying={drillingKey !== null}
              >
                {drillError.message}
              </Notice>
            )}

            {/* KPI Strip (populated) OR honest EmptyState (brand-new user with zero data) */}
            {hasGradedData ? (
              <motion.section
                variants={fadeUpItem}
                className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
              >
                <div className="apple-card min-w-0 max-w-full p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-ink-secondary">
                      Weighted practice average
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                        gwa.isPassing
                          ? "bg-[var(--status-pass-bg)] text-status-pass"
                          : "bg-[var(--status-alert-bg)] text-status-alert"
                      }`}
                    >
                      {gwa.isPassing ? "Pass ≥75%" : "Below 75%"}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span className="font-mono-tabular text-[32px] font-semibold leading-none tracking-[-0.02em] text-ink">
                      {gwa.coveredWeight > 0
                        ? `${gwa.projectedGwa.toFixed(1)}%`
                        : "—"}
                    </span>
                    <span className="text-[12px] text-ink-muted">
                      across {gwa.coveredWeight}% of 100% Bar weight
                    </span>
                  </div>

                  <div className="relative mt-4">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-track">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${Math.min(100, Math.max(4, gwa.projectedGwa))}%`,
                        }}
                        transition={springs.gentle}
                        className={`h-full rounded-full ${
                          gwa.isPassing ? "bg-status-pass" : "bg-status-alert"
                        }`}
                      />
                    </div>
                    <div
                      aria-hidden="true"
                      className="absolute -top-0.5 h-3 w-[2px] rounded-full bg-ink/45"
                      style={{ left: "75%" }}
                      title="75% passing threshold"
                    />
                  </div>
                  {hasDemoLocalChecks && (
                    <p className="mt-2 text-[11px] text-ink-muted">
                      Demo mode: includes local structural checks.
                    </p>
                  )}
                </div>

                <div className="apple-card flex min-w-0 max-w-full flex-col justify-between p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-ink-secondary">
                      Essays graded
                    </span>
                    <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-accent-soft text-accent-primary">
                      <FileCheck2 size={16} aria-hidden="true" />
                    </span>
                  </div>

                  <div className="mt-2.5">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono-tabular text-[32px] font-semibold leading-none tracking-[-0.02em] text-ink">
                        {analyticsAttempts.length}
                      </span>
                      <span className="font-mono-tabular text-[12px] text-ink-muted">
                        avg {alac.averageTotal.toFixed(1)}/10
                      </span>
                    </div>
                    <p className="mt-2 text-[12px] text-ink-secondary">
                      {gwa.coveredWeight}% of Bar weight covered &middot;{" "}
                      {gwa.subjects.filter((s) => s.attemptsCount > 0).length}/
                      {spjiBarSubjects.length} subjects
                    </p>
                  </div>
                </div>

                <div className="apple-card flex min-w-0 max-w-full flex-col justify-between p-5 md:col-span-2 lg:col-span-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-ink-secondary">
                      Study streak
                    </span>
                    <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[var(--status-caution-bg)] text-status-caution">
                      <Flame size={16} aria-hidden="true" />
                    </span>
                  </div>

                  <div className="mt-2.5">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono-tabular text-[32px] font-semibold leading-none tracking-[-0.02em] text-ink">
                        {streakDays}d
                      </span>
                      <span className="text-[12px] text-ink-muted">
                        {todayCount} of {profile.dailyGoal}{" "}
                        {profile.dailyGoal === 1 ? "essay" : "essays"} today
                      </span>
                    </div>
                    <p className="mt-2 text-[12px] text-ink-secondary">
                      Target {profile.targetScore.toFixed(1)}/10 ALAC
                    </p>
                  </div>
                </div>
              </motion.section>
            ) : (
              <motion.section variants={fadeUpItem} className="apple-card">
                <EmptyState
                  title="Your Bar metrics start with your first essay"
                  showMascot={false}
                  action={
                    <button
                      type="button"
                      disabled={drillingKey === "empty-start"}
                      onClick={() =>
                        void startSubjectDrill(
                          recommendedSpji.id,
                          recommendedSpji.defaultQuestionId,
                          "empty-start"
                        )
                      }
                      className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-5 text-[13px] font-semibold disabled:opacity-60 sm:h-10 sm:min-h-0 sm:w-auto"
                    >
                      {drillingKey === "empty-start" ? (
                        <>
                          <Loader2
                            size={14}
                            className="animate-spin"
                            aria-hidden="true"
                          />
                          Opening past Bar question…
                        </>
                      ) : (
                        <>
                          Start a past Bar essay
                          <ArrowRight size={14} aria-hidden="true" />
                        </>
                      )}
                    </button>
                  }
                >
                  Your weighted practice average, daily goal progress, study
                  streak, and ALAC pillar scores will appear here after your
                  first graded essay.
                </EmptyState>
              </motion.section>
            )}

            {/* 2-Column Main Workbench */}
            <motion.section
              variants={fadeUpItem}
              className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
            >
              <div className="min-w-0 space-y-6 lg:col-span-8">
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink-secondary">
                      Simulation and reference modes
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <motion.button
                      type="button"
                      disabled={isLaunching}
                      whileHover={isLaunching ? undefined : subtleLift}
                      whileTap={isLaunching ? undefined : tapScale}
                      transition={springs.snappy}
                      onClick={() =>
                        void launchSession("SPRINT_3", {
                          buttonKey: "SPRINT_3",
                        })
                      }
                      className="apple-card group flex min-h-[44px] min-w-0 max-w-full items-center justify-between gap-3 p-4 text-left disabled:opacity-65"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent-primary">
                          {launchingKey === "SPRINT_3" ? (
                            <Loader2
                              size={17}
                              className="animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Layers size={17} aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-semibold text-ink">
                            {launchingKey === "SPRINT_3"
                              ? "Starting 3-Question Sprint…"
                              : "3-Question Bar Sprint"}
                          </p>
                          <p className="mt-0.5 truncate text-[12px] text-ink-secondary">
                            36m timed &middot; high-weight SPJI essays
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        size={16}
                        aria-hidden="true"
                        className="shrink-0 text-ink-muted transition-transform duration-200 ease-apple group-hover:translate-x-0.5 group-hover:text-ink"
                      />
                    </motion.button>

                    <motion.button
                      type="button"
                      disabled={isLaunching}
                      whileHover={isLaunching ? undefined : subtleLift}
                      whileTap={isLaunching ? undefined : tapScale}
                      transition={springs.snappy}
                      onClick={() =>
                        void launchSession("MOCK_BAR_6", {
                          buttonKey: "MOCK_BAR_6",
                        })
                      }
                      className="apple-card group flex min-h-[44px] min-w-0 max-w-full items-center justify-between gap-3 p-4 text-left disabled:opacity-65"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--tint-slate-bg)] text-[var(--tint-slate-fg)]">
                          {launchingKey === "MOCK_BAR_6" ? (
                            <Loader2
                              size={17}
                              className="animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Gavel size={17} aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-semibold text-ink">
                            {launchingKey === "MOCK_BAR_6"
                              ? "Starting Mini Mock…"
                              : "6-Subject Mini Mock Bar"}
                          </p>
                          <p className="mt-0.5 truncate text-[12px] text-ink-secondary">
                            72m &middot; full SPJI weighted report card
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        size={16}
                        aria-hidden="true"
                        className="shrink-0 text-ink-muted transition-transform duration-200 ease-apple group-hover:translate-x-0.5 group-hover:text-ink"
                      />
                    </motion.button>

                    <motion.div
                      whileHover={subtleLift}
                      whileTap={tapScale}
                      transition={springs.snappy}
                      className="min-w-0 max-w-full"
                    >
                      <Link
                        href="/practice-lab"
                        className="apple-card group flex min-h-[44px] min-w-0 max-w-full items-center justify-between gap-3 p-4 text-left"
                      >
                        <div className="flex min-w-0 items-center gap-3.5">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--status-pass-bg)] text-status-pass">
                            <FileSignature size={17} aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[14px] font-semibold text-ink">
                              Practice Lab
                            </p>
                            <p className="mt-0.5 truncate text-[12px] text-ink-secondary">
                              Doctrines, flashcards, and custom drills
                            </p>
                          </div>
                        </div>
                        <ChevronRight
                          size={16}
                          aria-hidden="true"
                          className="shrink-0 text-ink-muted transition-transform duration-200 ease-apple group-hover:translate-x-0.5 group-hover:text-ink"
                        />
                      </Link>
                    </motion.div>

                    <motion.button
                      type="button"
                      whileHover={subtleLift}
                      whileTap={tapScale}
                      transition={springs.snappy}
                      onClick={() => setCodalsOpen(true)}
                      className="apple-card group flex min-h-[44px] min-w-0 max-w-full items-center justify-between gap-3 p-4 text-left"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--status-caution-bg)] text-status-caution">
                          <BookText size={17} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-semibold text-ink">
                            Codal Library
                          </p>
                          <p className="mt-0.5 truncate text-[12px] text-ink-secondary">
                            Philippine statutes, Rules of Court, and CPRA
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        size={16}
                        aria-hidden="true"
                        className="shrink-0 text-ink-muted transition-transform duration-200 ease-apple group-hover:translate-x-0.5 group-hover:text-ink"
                      />
                    </motion.button>
                  </div>
                </div>

                {/* Syllabus card */}
                <div className="apple-card min-w-0 max-w-full overflow-hidden">
                  <div className="flex flex-col gap-3 border-b border-border-default p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="apple-segmented inline-flex self-start">
                      {(
                        [
                          { id: "SPJI", label: "SPJI Bar (6)" },
                          { id: "LAW_SCHOOL", label: "Law School (1L–4L)" },
                        ] as const
                      ).map((tab) => {
                        const active = syllabusTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              userSwitchedTabRef.current = true;
                              setSyllabusTab(tab.id);
                            }}
                            className={`relative min-h-[38px] rounded-[7px] px-3 py-1.5 text-[12px] transition-colors active:scale-[0.98] sm:min-h-0 ${
                              active
                                ? "font-semibold text-ink"
                                : "font-medium text-ink-secondary hover:text-ink"
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="syllabus-tab-thumb"
                                transition={springs.snappy}
                                className="apple-segmented-thumb absolute inset-0"
                              />
                            )}
                            <span className="relative z-10">{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="relative w-full sm:w-64">
                      <Search
                        size={14}
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                      />
                      <input
                        aria-label="Filter subjects or doctrines"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Filter subjects or doctrines..."
                        className="h-11 w-full rounded-[10px] border border-border-default bg-subtle pl-8 pr-8 text-base text-ink placeholder:text-ink-muted focus:border-accent-primary focus:bg-surface focus:outline-none sm:h-9 sm:text-[12.5px]"
                      />
                      {query && (
                        <button
                          type="button"
                          onClick={() => setQuery("")}
                          aria-label="Clear filter"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  {syllabusTab === "SPJI" ? (
                    <div className="divide-y divide-border-default">
                      {filteredSpji.map((subject) => {
                        const rowKey = `row:${subject.id}`;
                        const isRowDrilling = drillingKey === rowKey;
                        return (
                          <button
                            key={subject.id}
                            type="button"
                            disabled={drillingKey !== null}
                            onClick={() =>
                              void startSubjectDrill(
                                subject.id,
                                subject.defaultQuestionId,
                                rowKey
                              )
                            }
                            className="group flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-subtle disabled:opacity-65"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[14px] font-semibold text-ink">
                                  {subject.title}
                                </span>
                                <span className="rounded-[6px] bg-subtle px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-ink-secondary">
                                  {subject.weight}%
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-[12px] text-ink-secondary">
                                {subject.daySchedule} &middot; {subject.topicHint}
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-3">
                              {isRowDrilling ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-primary">
                                  <Loader2
                                    size={13}
                                    className="animate-spin"
                                    aria-hidden="true"
                                  />
                                  Opening…
                                </span>
                              ) : subject.attemptsCount > 0 ? (
                                <span className="rounded-full bg-[var(--status-pass-bg)] px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-status-pass">
                                  {subject.attemptsCount} graded
                                </span>
                              ) : (
                                <span className="rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                                  Past Bar
                                </span>
                              )}
                              <ChevronRight
                                size={15}
                                aria-hidden="true"
                                className="text-ink-muted transition-transform duration-200 ease-apple group-hover:translate-x-0.5 group-hover:text-ink"
                              />
                            </div>
                          </button>
                        );
                      })}
                      {filteredSpji.length === 0 && (
                        <div className="p-8 text-center text-[13px] text-ink-muted">
                          No SPJI subjects match &ldquo;{query}&rdquo;.
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="divide-y divide-border-default">
                      {filteredLawSchool.map((tier) => (
                        <div key={tier.year} className="px-5 py-4">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-accent-primary">
                              {tier.year} &middot; {tier.title}
                            </span>
                            <span className="text-[11px] text-ink-muted">
                              {tier.subjects.length} courses
                            </span>
                          </div>
                          <div className="mt-2.5 flex flex-wrap gap-2">
                            {tier.subjects.map((course) => (
                              <Link
                                key={course.name}
                                href={`/exam/${course.questionId}?mode=LAW_SCHOOL`}
                                className="rounded-[8px] border border-border-default bg-subtle px-2.5 py-1.5 text-[12px] font-medium text-ink transition hover:border-border-strong hover:bg-surface"
                              >
                                {course.name}
                              </Link>
                            ))}
                          </div>
                        </div>
                      ))}
                      {filteredLawSchool.length === 0 && (
                        <div className="p-8 text-center text-[13px] text-ink-muted">
                          No Law School courses match &ldquo;{query}&rdquo;.
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-border-default bg-subtle/40 px-5 py-2.5 text-xs">
                    <span className="text-ink-secondary">
                      Looking for a specific Bar year or topic?
                    </span>
                    <Link
                      href="/subjects"
                      className="inline-flex shrink-0 items-center font-medium text-accent-primary hover:underline"
                    >
                      Browse past Bar questions
                    </Link>
                  </div>
                </div>

                {/* Recent Graded Essays */}
                {hasAnyAttempts && (
                  <div className="apple-card overflow-hidden">
                    <div className="flex items-center justify-between border-b border-border-default px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <BookOpen
                          size={15}
                          aria-hidden="true"
                          className="text-ink-muted"
                        />
                        <h2 className="text-[14px] font-semibold text-ink">
                          Recent essays
                        </h2>
                      </div>
                      <Link
                        href="/history"
                        className="inline-flex shrink-0 items-center text-[12px] font-medium text-accent-primary hover:underline"
                      >
                        View all
                      </Link>
                    </div>

                    <div className="divide-y divide-border-default">
                      {recentAttempts.map((attempt) => {
                        const q = resolveQuestion(attempt.questionId);
                        const score = attempt.evaluation?.total_score;
                        const passing = score !== undefined && score >= 7.5;
                        const localCheck = isLocalCheckAttempt(attempt);
                        return (
                          <Link
                            key={attempt.id}
                            href={`/review/${attempt.id}`}
                            className="group flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-subtle"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-[13.5px] font-medium text-ink">
                                {q
                                  ? `${q.subject} · ${q.topic}`
                                  : `Saved essay · ${attempt.questionId}`}
                              </p>
                              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px] text-ink-muted">
                                <span>
                                  {(attempt.mode ?? q?.mode) === "LAW_SCHOOL"
                                    ? "Law School"
                                    : "SC Bar"}{" "}
                                  &middot;{" "}
                                  {Math.max(
                                    1,
                                    Math.round(attempt.timeSpentSeconds / 60)
                                  )}
                                  m
                                </span>
                                {localCheck && (
                                  <span className="rounded-[4px] bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                                    Local check
                                  </span>
                                )}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-3">
                              {score !== undefined && (
                                <span
                                  className={`rounded-full px-2.5 py-0.5 font-mono-tabular text-[11.5px] font-semibold ${
                                    passing
                                      ? "bg-[var(--status-pass-bg)] text-status-pass"
                                      : "bg-[var(--status-caution-bg)] text-status-caution"
                                  }`}
                                >
                                  {score.toFixed(1)}/10
                                </span>
                              )}
                              <ChevronRight
                                size={15}
                                aria-hidden="true"
                                className="text-ink-muted transition-transform duration-200 ease-apple group-hover:translate-x-0.5 group-hover:text-ink"
                              />
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* ALAC Diagnostics Sidebar */}
              <aside className="apple-card min-w-0 p-5 lg:col-span-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-ink">
                      ALAC diagnostics
                    </h2>
                    <p className="mt-0.5 text-[12px] text-ink-secondary">
                      {hasGradedData
                        ? "Select a pillar to inspect coaching"
                        : "Four-pillar essay breakdown"}
                    </p>
                  </div>
                  <Link
                    href="/progress"
                    className="inline-flex shrink-0 items-center text-[12px] font-medium text-accent-primary hover:underline"
                  >
                    Progress
                  </Link>
                </div>

                {hasGradedData ? (
                  <>
                    <div className="mt-4 space-y-2">
                      {alac.pillars.map((item) => {
                        const isWeakest = item.key === weakestPillarKey;
                        const isSelected = item.key === selectedPillar.key;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => setSelectedPillarKey(item.key)}
                            className={`w-full rounded-[10px] border p-3 text-left transition-all duration-200 ease-apple ${
                              isSelected
                                ? "border-accent-primary/40 bg-accent-soft"
                                : "border-transparent bg-subtle/60 hover:border-border-default hover:bg-subtle"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="text-[13px] font-semibold text-ink">
                                  {item.shortLabel}
                                </span>
                                {isWeakest && (
                                  <span className="rounded-full bg-[var(--status-alert-bg)] px-2 py-0.5 text-[10px] font-semibold text-status-alert">
                                    Weakest
                                  </span>
                                )}
                              </div>
                              <span className="font-mono-tabular text-[12px] font-semibold text-ink">
                                {item.score.toFixed(1)}/{item.max}
                              </span>
                            </div>

                            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-track">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${item.pct}%` }}
                                transition={springs.gentle}
                                className={`h-full rounded-full ${
                                  isWeakest
                                    ? "bg-status-alert"
                                    : "bg-accent-primary"
                                }`}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <AlacMascotCoach
                      selectedPillar={selectedPillar}
                      isWeakest={selectedPillar.key === weakestPillarKey}
                      projectedGwa={gwa.projectedGwa}
                    />
                  </>
                ) : (
                  <EmptyState
                    title="No ALAC scores yet"
                    showMascot={false}
                  >
                    Submit an essay to see your Answer, Law, Application, and
                    Conclusion scores here.
                  </EmptyState>
                )}
              </aside>
            </motion.section>

            <footer className="pt-4 text-center text-[11.5px] text-ink-muted">
              JurisForge PH &middot; Independent Philippine Bar and Law School
              study tool (not affiliated with the Supreme Court of the
              Philippines)
            </footer>
          </motion.div>
        )}
      </div>

      <MiniMockQuotaDialog
        pending={pendingMiniMock}
        busy={launchingKey === "MOCK_BAR_6"}
        onConfirm={confirmMiniMock}
        onCancel={cancelMiniMock}
        onUpgrade={() => openUpgrade()}
      />

      <CodalDrawer
        open={codalsOpen}
        onClose={() => setCodalsOpen(false)}
        initialSubjectId="all"
      />
    </main>
  );
}
