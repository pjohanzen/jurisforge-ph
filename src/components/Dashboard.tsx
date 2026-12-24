"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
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
  Search,
  X,
} from "lucide-react";
import { StudyHeader, useAppFeedback } from "@/components/AppShell";
import { CodalDrawer } from "@/components/CodalDrawer";
import { AlacMascotCoach } from "@/components/mascot/AlacMascotCoach";
import {
  fadeUpItem,
  springs,
  staggerContainer,
  subtleLift,
  tapScale,
} from "@/lib/motion";
import {
  computeAlacSummary,
  computeSpjiGwa,
  useStudyStore,
} from "@/lib/store";
import {
  getQuestion,
  getQuestionsBySpjiSubject,
  lawSchoolSubjects,
  spjiBarSubjects,
} from "@/lib/syllabus/ph-subjects";

export default function Dashboard() {
  const router = useRouter();
  const { notify, openGenerator } = useAppFeedback();
  const profile = useStudyStore((s) => s.profile);
  const attempts = useStudyStore((s) => s.attempts);
  const customQuestions = useStudyStore((s) => s.customQuestions);
  const createSprintSession = useStudyStore((s) => s.createSprintSession);

  const [syllabusTab, setSyllabusTab] = useState<"SPJI" | "LAW_SCHOOL">("SPJI");
  const [query, setQuery] = useState("");
  const [selectedPillarKey, setSelectedPillarKey] = useState<
    "categorical_answer" | "legal_basis" | "application" | "conclusion"
  >("application");
  const [codalsOpen, setCodalsOpen] = useState(false);

  const alac = useMemo(() => computeAlacSummary(attempts), [attempts]);
  const gwa = useMemo(
    () => computeSpjiGwa(attempts, customQuestions),
    [attempts, customQuestions]
  );

  const recommendedSpji = gwa.prioritySubject;

  const weakestPillarKey = useMemo(() => {
    const sorted = [...alac.pillars].sort((a, b) => a.pct - b.pct);
    return sorted[0]?.key ?? "application";
  }, [alac.pillars]);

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

  function handleLaunchSprint(kind: "SPRINT_3" | "MOCK_BAR_6") {
    const session = createSprintSession(kind);
    notify(
      kind === "MOCK_BAR_6"
        ? "6-Subject SPJI Mini Mock Bar ready"
        : "3-Question Bar Sprint ready"
    );
    router.push(`/sprint/${session.id}`);
  }

  return (
    <main className="min-h-screen w-full max-w-full overflow-x-clip bg-canvas text-ink">
      <StudyHeader />

      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="mx-auto max-w-[1320px] space-y-6 px-4 pb-24 pt-6 sm:px-6 md:pb-14 md:pt-8 lg:px-8"
      >
        {/* Clean Page Header */}
        <motion.section
          variants={fadeUpItem}
          className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between"
        >
          <div className="min-w-0">
            <h1 className="text-[24px] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[28px]">
              Bar Examination Workbench
            </h1>
            <p className="mt-1.5 text-[14px] text-ink-secondary sm:text-[13.5px]">
              SPJI 6-Subject Syllabus &middot; 75% Passing GWA
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <Link
              href={`/exam/${recommendedSpji.defaultQuestionId}`}
              className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-4 text-[13px] font-semibold sm:h-10 sm:min-h-0 sm:w-auto"
            >
              Drill {recommendedSpji.shortTitle} ({profile.timerMinutes}m)
              <ArrowRight size={14} />
            </Link>
            <button
              type="button"
              onClick={() => openGenerator(recommendedSpji.id)}
              className="apple-btn-secondary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-4 text-[13px] font-medium text-ink sm:h-10 sm:min-h-0 sm:w-auto"
            >
              <FilePlus2 size={14} className="text-accent-primary" />
              Generate Question
            </button>
          </div>
        </motion.section>

        {/* 3-Card Apple Health-Style Bento KPI Strip */}
        <motion.section variants={fadeUpItem} className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="apple-card min-w-0 max-w-full p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-ink-secondary">
                Projected SC Bar GWA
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
                {gwa.projectedGwa !== null ? `${gwa.projectedGwa.toFixed(1)}%` : "—"}
              </span>
              <span className="text-[12px] text-ink-muted">
                across {gwa.coveredWeight}% Bar weight
              </span>
            </div>

            <div className="relative mt-4">
              <div className="h-2 w-full overflow-hidden rounded-full bg-track">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{
                    width: `${Math.min(100, Math.max(4, gwa.projectedGwa ?? 0))}%`,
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
                title="75% Supreme Court Passing Threshold"
              />
            </div>
          </div>

          <div className="apple-card flex min-w-0 max-w-full flex-col justify-between p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-ink-secondary">
                Essays Graded
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-accent-soft text-accent-primary">
                <FileCheck2 size={16} />
              </span>
            </div>

            <div className="mt-2.5">
              <div className="flex items-baseline gap-2">
                <span className="font-mono-tabular text-[32px] font-semibold leading-none tracking-[-0.02em] text-ink">
                  {alac.essaysCount}
                </span>
                <span className="font-mono-tabular text-[12px] text-ink-muted">
                  avg {alac.averageTotal.toFixed(1)}/10
                </span>
              </div>
              <p className="mt-2 text-[12px] text-ink-secondary">
                {gwa.coveredWeight}% of Bar syllabus covered &middot;{" "}
                {gwa.subjects.filter((s) => s.attemptsCount > 0).length}/
                {spjiBarSubjects.length} subjects
              </p>
            </div>
          </div>

          <div className="apple-card flex min-w-0 max-w-full flex-col justify-between p-5 md:col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-ink-secondary">
                Study Streak
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[var(--status-caution-bg)] text-status-caution">
                <Flame size={16} />
              </span>
            </div>

            <div className="mt-2.5">
              <div className="flex items-baseline gap-2">
                <span className="font-mono-tabular text-[32px] font-semibold leading-none tracking-[-0.02em] text-ink">
                  {profile.streakDays}d
                </span>
                <span className="text-[12px] text-ink-muted">
                  goal {profile.dailyGoal}/day
                </span>
              </div>
              <p className="mt-2 text-[12px] text-ink-secondary">
                Target {profile.targetScore.toFixed(1)}/10 ALAC &middot; Active
                Bar momentum
              </p>
            </div>
          </div>
        </motion.section>

        {/* 2-Column Main Workbench */}
        <motion.section
          variants={fadeUpItem}
          className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
        >
          <div className="min-w-0 space-y-6 lg:col-span-8">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-ink-secondary">
                  Simulation &amp; Reference Modes
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <motion.button
                  type="button"
                  whileHover={subtleLift}
                  whileTap={tapScale}
                  transition={springs.snappy}
                  onClick={() => handleLaunchSprint("SPRINT_3")}
                  className="apple-card group flex min-w-0 max-w-full items-center justify-between gap-3 p-4 text-left"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent-primary">
                      <Layers size={17} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-ink">
                        3-Question Bar Sprint
                      </p>
                      <p className="mt-0.5 truncate text-[12px] text-ink-secondary">
                        36m timed &middot; high-weight SPJI essays
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    size={16}
                    className="shrink-0 text-ink-muted transition-transform duration-200 ease-apple group-hover:translate-x-0.5 group-hover:text-ink"
                  />
                </motion.button>

                <motion.button
                  type="button"
                  whileHover={subtleLift}
                  whileTap={tapScale}
                  transition={springs.snappy}
                  onClick={() => handleLaunchSprint("MOCK_BAR_6")}
                  className="apple-card group flex min-w-0 max-w-full items-center justify-between gap-3 p-4 text-left"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                      <Gavel size={17} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-ink">
                        6-Subject Mini Mock Bar
                      </p>
                      <p className="mt-0.5 truncate text-[12px] text-ink-secondary">
                        72m &middot; full SPJI weighted report card
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    size={16}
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
                    className="apple-card group flex min-w-0 max-w-full items-center justify-between gap-3 p-4 text-left"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--status-pass-bg)] text-status-pass">
                        <FileSignature size={17} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-semibold text-ink">
                          Practice Lab
                        </p>
                        <p className="mt-0.5 truncate text-[12px] text-ink-secondary">
                          Doctrines, flashcards &amp; custom drills
                        </p>
                      </div>
                    </div>
                    <ChevronRight
                      size={16}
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
                  className="apple-card group flex min-w-0 max-w-full items-center justify-between gap-3 p-4 text-left"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--status-caution-bg)] text-status-caution">
                      <BookText size={17} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-ink">
                        Codal Library
                      </p>
                      <p className="mt-0.5 truncate text-[12px] text-ink-secondary">
                        Verified PH statutes, Rules &amp; CPRA
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    size={16}
                    className="shrink-0 text-ink-muted transition-transform duration-200 ease-apple group-hover:translate-x-0.5 group-hover:text-ink"
                  />
                </motion.button>
              </div>
            </div>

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
                        onClick={() => setSyllabusTab(tab.id)}
                        className={`relative rounded-[7px] px-3 py-1.5 text-[12px] transition-colors active:scale-[0.98] ${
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
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                  />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter subjects or doctrines..."
                    className="h-10 w-full rounded-[10px] border border-border-default bg-subtle pl-8 pr-8 text-base text-ink placeholder:text-ink-muted focus:border-accent-primary focus:bg-surface focus:outline-none sm:h-9 sm:text-[12.5px]"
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
                  {filteredSpji.map((subject) => (
                    <Link
                      key={subject.id}
                      href={`/exam/${subject.defaultQuestionId}`}
                      className="group flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-subtle"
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
                          {subject.daySchedule} &middot; {subject.questionCount}{" "}
                          questions &middot; {subject.topicHint}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        {subject.attemptsCount > 0 ? (
                          <span className="rounded-full bg-[var(--status-pass-bg)] px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-status-pass">
                            {subject.attemptsCount} graded
                          </span>
                        ) : (
                          <span className="rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                            Ready
                          </span>
                        )}
                        <ChevronRight
                          size={15}
                          className="text-ink-muted transition-transform duration-200 ease-apple group-hover:translate-x-0.5 group-hover:text-ink"
                        />
                      </div>
                    </Link>
                  ))}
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
                            href={`/exam/${course.questionId}`}
                            className="rounded-[8px] border border-border-default bg-subtle px-2.5 py-1 text-[12px] font-medium text-ink transition hover:border-border-strong hover:bg-surface"
                          >
                            {course.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="apple-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-border-default px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <BookOpen size={15} className="text-ink-muted" />
                  <h2 className="text-[14px] font-semibold text-ink">
                    Recent Graded Essays
                  </h2>
                </div>
                <Link
                  href="/history"
                  className="text-[12px] font-medium text-accent-primary hover:underline"
                >
                  View all
                </Link>
              </div>

              <div className="divide-y divide-border-default">
                {recentAttempts.map((attempt) => {
                  const q = getQuestion(attempt.questionId, customQuestions);
                  const score = attempt.evaluation?.total_score ?? 0;
                  const passing = score >= 7.5;
                  return (
                    <Link
                      key={attempt.id}
                      href={`/review/${attempt.id}`}
                      className="group flex items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-subtle"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-medium text-ink">
                          {q.subject} &middot; {q.topic}
                        </p>
                        <p className="mt-0.5 text-[11.5px] text-ink-muted">
                          {q.mode === "SC_BAR" ? "SC Bar Essay" : "Law School"} &middot;{" "}
                          {Math.max(1, Math.round(attempt.timeSpentSeconds / 60))}m
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono-tabular text-[11.5px] font-semibold ${
                            passing
                              ? "bg-[var(--status-pass-bg)] text-status-pass"
                              : "bg-[var(--status-caution-bg)] text-status-caution"
                          }`}
                        >
                          {score.toFixed(1)}/10
                        </span>
                        <ChevronRight
                          size={15}
                          className="text-ink-muted transition-transform duration-200 ease-apple group-hover:translate-x-0.5 group-hover:text-ink"
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>

          <aside className="apple-card min-w-0 p-5 lg:col-span-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-ink">
                  ALAC Diagnostics
                </h2>
                <p className="mt-0.5 text-[12px] text-ink-secondary">
                  Select a pillar to inspect coaching
                </p>
              </div>
              <Link
                href="/progress"
                className="text-[12px] font-medium text-accent-primary hover:underline"
              >
                Analytics
              </Link>
            </div>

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
                          isWeakest ? "bg-status-alert" : "bg-accent-primary"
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
          </aside>
        </motion.section>

        <footer className="pt-4 text-center text-[11.5px] text-ink-muted">
          JurisForge PH &middot; Independent Philippine Bar &amp; Law School
          exam simulator (not affiliated with the Supreme Court of the
          Philippines)
        </footer>
      </motion.div>

      <CodalDrawer
        open={codalsOpen}
        onClose={() => setCodalsOpen(false)}
        initialSubjectId="all"
      />
    </main>
  );
}
