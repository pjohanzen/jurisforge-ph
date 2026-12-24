"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  BookText,
  ChevronRight,
  Clock3,
  Eye,
  FilePlus2,
  Gavel,
  Layers,
  RotateCcw,
  Search,
  ShieldCheck,
  Target,
  Trash2,
  X,
} from "lucide-react";
import { StudyHeader, useAppFeedback } from "@/components/AppShell";
import { CodalDrawer } from "@/components/CodalDrawer";
import { useMascot } from "@/components/mascot/MascotProvider";
import {
  computeAlacSummary,
  computeSpjiGwa,
  useStudyStore,
} from "@/lib/store";
import {
  getQuestionsBySpjiSubject,
  lawSchoolSubjects,
  sampleQuestions,
  spjiBarSubjects,
} from "@/lib/syllabus/ph-subjects";
import type { ExamQuestion, SpjiSubjectId } from "@/types/exam";

function StudyLayout({
  eyebrow,
  title,
  description,
  actions,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen w-full max-w-full overflow-x-clip bg-canvas text-ink">
      <StudyHeader />
      <div className="mx-auto max-w-[1320px] px-4 pb-24 pt-6 sm:px-6 md:pb-12 md:pt-7 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-accent-primary">
              {eyebrow}
            </p>
            <h1 className="mt-1 text-[28px] font-semibold leading-tight tracking-[-0.025em] text-ink">
              {title}
            </h1>
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-ink-secondary">
              {description}
            </p>
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>

        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}

export function SubjectsPage() {
  const router = useRouter();
  const { notify, openGenerator } = useAppFeedback();
  const { react } = useMascot();
  const profile = useStudyStore((s) => s.profile);
  const updateProfile = useStudyStore((s) => s.updateProfile);
  const attempts = useStudyStore((s) => s.attempts);
  const customQuestions = useStudyStore((s) => s.customQuestions);
  const createSprintSession = useStudyStore((s) => s.createSprintSession);

  const [track, setTrack] = useState<"all" | "bar" | "law">("all");
  const [query, setQuery] = useState("");
  const [previewQuestion, setPreviewQuestion] = useState<ExamQuestion | null>(
    null
  );
  const [codalsOpen, setCodalsOpen] = useState(false);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("track");
    if (param === "bar" || param === "law") setTrack(param);
  }, []);

  const completedCount = useMemo(() => {
    const map = new Map<string, number>();
    attempts.forEach((a) =>
      map.set(a.questionId, (map.get(a.questionId) ?? 0) + 1)
    );
    return map;
  }, [attempts]);

  const filteredSpji = useMemo(() => {
    const q = query.trim().toLowerCase();
    return spjiBarSubjects.filter(
      (s) =>
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.topicHint.toLowerCase().includes(q) ||
        s.subAreas.some((area) => area.toLowerCase().includes(q))
    );
  }, [query]);

  // React to subject search/filtering with SC Bar weight & study tip
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    const id = window.setTimeout(() => {
      const top = filteredSpji[0];
      if (top) {
        react(
          "analyzing",
          `${top.shortTitle} carries ${top.weight}% of the SPJI Bar—drill ${top.topicHint}.`,
          3800
        );
      } else {
        react(
          "idle",
          `Filtering subjects for "${trimmed}"—or build a custom pack in Practice Lab.`,
          3200
        );
      }
    }, 450);
    return () => window.clearTimeout(id);
  }, [query, filteredSpji, react]);

  const filteredLaw = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lawSchoolSubjects
      .map((y) => ({
        ...y,
        subjects: y.subjects.filter(
          (s) =>
            !q ||
            s.name.toLowerCase().includes(q) ||
            y.year.toLowerCase().includes(q) ||
            y.title.toLowerCase().includes(q)
        ),
      }))
      .filter((y) => y.subjects.length > 0);
  }, [query]);

  function launchSprint(
    kind: "SPRINT_3" | "MOCK_BAR_6",
    focusSubjectId?: SpjiSubjectId
  ) {
    const session = createSprintSession(kind, undefined, focusSubjectId);
    notify(`Starting ${session.title}`, { tone: "info" });
    router.push(`/sprint/${session.id}`);
  }

  return (
    <StudyLayout
      eyebrow="Syllabus Library"
      title="Subjects & Timed Simulations"
      description="Official 6-subject Supreme Court SPJI Bar schedule and 1L–4L Philippine law curriculum."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCodalsOpen(true)}
            className="apple-btn-secondary inline-flex h-9 items-center gap-1.5 px-3 text-xs font-medium"
          >
            <BookText size={13} className="text-accent-primary" /> Codals
          </button>

          <button
            type="button"
            onClick={() => openGenerator("civil")}
            className="apple-btn-primary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs font-semibold"
          >
            <FilePlus2 size={13} /> Generate Question
          </button>

          <div className="apple-segmented inline-flex items-center gap-0.5">
            <Clock3 size={12} className="mx-1.5 text-ink-muted" />
            {[8, 12, 15].map((mins) => {
              const active = profile.timerMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    updateProfile({ timerMinutes: mins });
                    notify(`Exam timer set to ${mins} minutes`);
                  }}
                  className={`px-2.5 py-1 font-mono text-[11px] transition-all duration-200 ease-apple ${
                    active
                      ? "apple-segmented-thumb font-semibold"
                      : "rounded-[7px] font-medium text-ink-muted hover:text-ink"
                  }`}
                >
                  {mins}m
                </button>
              );
            })}
          </div>
        </div>
      }
    >
      {/* Multi-Question Quick Strip (2 compact inline actions) */}
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => launchSprint("SPRINT_3")}
          className="apple-btn-secondary inline-flex h-9 items-center gap-2 px-3.5 text-xs font-medium"
        >
          <Layers size={14} className="text-accent-primary" />
          3-Question Bar Sprint (36m)
        </button>

        <button
          type="button"
          onClick={() => launchSprint("MOCK_BAR_6")}
          className="apple-btn-secondary inline-flex h-9 items-center gap-2 px-3.5 text-xs font-medium"
        >
          <Gavel size={14} className="text-accent-primary" />
          6-Subject Mini Mock Bar (72m)
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="mb-6 flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div className="apple-segmented grid w-full grid-cols-3 items-center gap-0.5 sm:inline-flex sm:w-auto">
          {(
            [
              { id: "all", label: "All Tracks", short: "All" },
              { id: "bar", label: "SPJI Bar (6)", short: "SPJI Bar" },
              { id: "law", label: "Law School (1L–4L)", short: "Law School" },
            ] as const
          ).map((tab) => {
            const active = track === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTrack(tab.id)}
                className={`min-h-[38px] px-2 py-1.5 text-xs transition-all duration-200 ease-apple sm:min-h-0 sm:px-3.5 ${
                  active
                    ? "apple-segmented-thumb font-semibold"
                    : "rounded-[7px] font-medium text-ink-secondary hover:text-ink"
                }`}
              >
                <span className="sm:hidden">{tab.short}</span>
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Civil, Criminal, CPRA, Taxation..."
            className="h-11 w-full rounded-[10px] border border-border-default bg-surface pl-8 pr-8 text-base text-ink placeholder:text-ink-muted focus:border-accent-primary focus:outline-none sm:h-9 sm:text-xs"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      <div className="space-y-8">
        {(track === "all" || track === "bar") && (
          <section>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Gavel size={15} strokeWidth={1.6} className="text-ink-secondary" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  Official 6-Subject SPJI Bar Syllabus
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-ink-muted">
                <ShieldCheck size={12} /> 100% Weight · 75% Passing GWA
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredSpji.map((subject) => {
                const subjectQuestions = getQuestionsBySpjiSubject(
                  subject.id,
                  customQuestions
                );
                const totalDone = subjectQuestions.reduce(
                  (sum, q) => sum + (completedCount.get(q.id) ?? 0),
                  0
                );
                return (
                  <div
                    key={subject.id}
                    className="apple-card flex flex-col justify-between p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-medium uppercase tracking-wider text-ink-muted">
                          {subject.daySchedule} · {subject.weight}%
                        </span>
                        {totalDone > 0 && (
                          <span className="rounded-full bg-[var(--status-pass-bg)] px-2 py-0.5 font-mono text-[10px] font-semibold text-status-pass">
                            {totalDone} graded
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 text-base font-semibold tracking-[-0.015em] text-ink">
                        {subject.title}
                      </h3>
                      <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                        {subjectQuestions.length} questions
                      </p>

                      <div className="mt-3 max-h-40 divide-y divide-border-default overflow-y-auto border-y border-border-default">
                        {subjectQuestions.map((q, idx) => (
                          <div
                            key={q.id}
                            className="flex items-center justify-between gap-2 py-2 text-xs"
                          >
                            <Link
                              href={`/exam/${q.id}`}
                              className="min-w-0 flex-1 truncate font-medium text-ink-secondary hover:text-accent-primary"
                            >
                              Question {idx + 1}
                            </Link>
                            <button
                              type="button"
                              onClick={() => setPreviewQuestion(q)}
                              aria-label={`Preview Question ${idx + 1}`}
                              className="shrink-0 rounded-[6px] p-1 text-ink-muted hover:bg-subtle hover:text-ink"
                            >
                              <Eye size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          router.push(`/exam/${subject.defaultQuestionId}`)
                        }
                        className="apple-btn-primary inline-flex h-9 flex-1 items-center justify-center gap-1.5 px-3 text-xs font-semibold"
                      >
                        Start Essay <ArrowRight size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={() => openGenerator(subject.id)}
                        title={`Generate new ${subject.shortTitle} Bar problem`}
                        className="apple-btn-secondary inline-flex h-9 shrink-0 items-center gap-1.5 px-3 text-xs font-medium"
                      >
                        <FilePlus2 size={12} className="text-accent-primary" />{" "}
                        New Bar Problem
                      </button>
                    </div>
                  </div>
                );
              })}
              {filteredSpji.length === 0 && (
                <p className="col-span-full rounded-[6px] border border-border-default bg-surface p-4 text-xs text-ink-muted">
                  No Bar subjects match &ldquo;{query}&rdquo;.
                </p>
              )}
            </div>
          </section>
        )}

        {(track === "all" || track === "law") && (
          <section>
            <div className="mb-3 flex items-center gap-2">
              <BookOpen size={15} strokeWidth={1.6} className="text-ink-secondary" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Law School Curriculum (1L–4L · Practice Mode)
              </h2>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {filteredLaw.map((year) => (
                <div
                  key={year.year}
                  className="rounded-[6px] border border-border-default bg-surface p-5"
                >
                  <p className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    {year.year} · {year.title}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {year.subjects.map((sub) => (
                      <Link
                        key={sub.name}
                        href={`/exam/${sub.questionId}?mode=LAW_SCHOOL`}
                        className="inline-flex items-center gap-1 rounded-[4px] border border-border-default bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:bg-subtle hover:text-ink"
                      >
                        {sub.name}
                        <ChevronRight size={12} className="text-ink-muted" />
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
              {filteredLaw.length === 0 && (
                <p className="col-span-full rounded-[6px] border border-border-default bg-surface p-4 text-xs text-ink-muted">
                  No Law School courses match &ldquo;{query}&rdquo;.
                </p>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Preview Question Modal */}
      {previewQuestion && (
        <div
          onClick={() => setPreviewQuestion(null)}
          className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-[6px] border border-border-strong bg-surface p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-border-default pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-[4px] border border-border-default bg-subtle px-2 py-0.5 font-mono font-medium text-ink-secondary">
                    {previewQuestion.subject}
                  </span>
                </div>
                <h3 className="serif mt-2 text-xl font-medium text-ink">
                  {previewQuestion.topic}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewQuestion(null)}
                className="rounded-[4px] p-1 text-ink-muted hover:bg-subtle hover:text-ink"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-4 rounded-[6px] border border-border-default bg-canvas p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Call of the Question
              </p>
              <p className="serif mt-1.5 text-[16px] leading-relaxed text-ink">
                {previewQuestion.questionPrompt}
              </p>
            </div>

            <div className="mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Controlling Doctrines Tested
              </p>
              <div className="mt-2 space-y-1.5">
                {previewQuestion.controllingDoctrines.map((doc) => (
                  <div
                    key={doc.citation}
                    className="rounded-[4px] border border-border-default px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-ink">{doc.citation}:</span>{" "}
                    <span className="text-ink-secondary">{doc.summary}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewQuestion(null)}
                className="h-8 rounded-[6px] border border-border-default px-3.5 text-xs font-medium text-ink-secondary hover:bg-subtle hover:text-ink"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = previewQuestion.id;
                  setPreviewQuestion(null);
                  router.push(`/exam/${id}`);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-accent-primary px-4 text-xs font-medium text-accent-primary-fg hover:bg-accent-primary-hover"
              >
                Start {profile.timerMinutes}-min essay <ArrowRight size={13} />
              </button>
            </div>
          </div>
        </div>
      )}

      <CodalDrawer
        open={codalsOpen}
        onClose={() => setCodalsOpen(false)}
        initialSubjectId="all"
      />
    </StudyLayout>
  );
}

export function ProgressPage() {
  const router = useRouter();
  const { notify, openGenerator } = useAppFeedback();
  const { react } = useMascot();
  const profile = useStudyStore((s) => s.profile);
  const updateProfile = useStudyStore((s) => s.updateProfile);
  const attempts = useStudyStore((s) => s.attempts);
  const customQuestions = useStudyStore((s) => s.customQuestions);
  const createSprintSession = useStudyStore((s) => s.createSprintSession);

  const summary = useMemo(() => computeAlacSummary(attempts), [attempts]);
  const gwa = useMemo(
    () => computeSpjiGwa(attempts, customQuestions),
    [attempts, customQuestions]
  );

  const weakestPillarKey = useMemo(() => {
    const sorted = [...summary.pillars].sort((a, b) => a.pct - b.pct);
    return sorted[0]?.key ?? "application";
  }, [summary.pillars]);

  const [activePillar, setActivePillar] = useState(summary.pillars[2].key);
  const focused =
    summary.pillars.find((p) => p.key === activePillar) ?? summary.pillars[0];

  // Auto-react on Progress visit based on live Projected Bar GWA
  useEffect(() => {
    if (gwa.isPassing) {
      react(
        "passed",
        `Projected GWA is ${gwa.projectedGwa.toFixed(1)}% (passing ≥75%). Keep defending ${gwa.prioritySubject.shortTitle}!`,
        4200
      );
    } else {
      const gap = Math.max(0.5, 75 - gwa.projectedGwa).toFixed(1);
      react(
        "analyzing",
        `${gap}% shy of 75%—drill ${gwa.prioritySubject.shortTitle} (${gwa.prioritySubject.weight}%) for the fastest lift.`,
        4400
      );
    }
  }, [gwa.isPassing, gwa.projectedGwa, gwa.prioritySubject.shortTitle, gwa.prioritySubject.weight, react]);

  return (
    <StudyLayout
      eyebrow="Performance Diagnostics"
      title="Projected Bar GWA & ALAC Analytics"
      description="Weighted using official Supreme Court SPJI Bar percentages (15 / 20 / 20 / 10 / 10 / 25). Passing threshold: 75.0% GWA."
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[0.85fr_1.15fr]">
        {/* Projected SPJI Bar GWA Card */}
        <section className="apple-card min-w-0 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-ink-secondary">
              Predicted SC Bar GWA
            </p>
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                gwa.isPassing
                  ? "bg-[var(--status-pass-bg)] text-status-pass"
                  : "bg-[var(--status-alert-bg)] text-status-alert"
              }`}
            >
              {gwa.isPassing ? "Passing ≥ 75%" : "Below 75%"}
            </span>
          </div>

          <p className="font-mono-tabular mt-3 text-5xl font-semibold tracking-[-0.03em] text-ink">
            {gwa.projectedGwa.toFixed(1)}
            <span className="text-xl font-normal text-ink-muted">%</span>
          </p>

          <div className="relative mt-5 h-2 overflow-hidden rounded-full bg-track">
            <div
              className={`h-full rounded-full transition-all duration-300 ease-apple ${
                gwa.isPassing ? "bg-status-pass" : "bg-status-alert"
              }`}
              style={{ width: `${Math.min(100, gwa.projectedGwa)}%` }}
            />
            <div className="absolute bottom-0 top-0 left-[75%] w-[2px] bg-ink/40" />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
            <span>
              Syllabus covered:{" "}
              <strong className="font-mono-tabular text-ink">
                {gwa.coveredWeight}%
              </strong>{" "}
              / 100%
            </span>
            <span className="font-mono-tabular text-ink-muted">
              {profile.streakDays}d study streak
            </span>
          </div>

          {/* Interactive target score slider */}
          <div className="mt-6 rounded-[6px] border border-border-default bg-canvas p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                <Target size={13} className="text-ink-muted" /> Personal Essay
                Goal
              </span>
              <span className="font-mono-tabular font-semibold text-ink">
                {profile.targetScore.toFixed(1)} / 10 (
                {Math.round(profile.targetScore * 10)}%)
              </span>
            </div>
            <input
              type="range"
              min={7.5}
              max={9.5}
              step={0.5}
              value={profile.targetScore}
              onChange={(e) => {
                const next = Number(e.target.value);
                updateProfile({ targetScore: next });
                notify(`Target score updated to ${next.toFixed(1)} / 10`, {
                  tone: "info",
                });
              }}
              className="mt-3 w-full accent-[var(--accent-legal)]"
            />
            <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-muted">
              <span>7.5 Pass</span>
              <span>8.5 Topnotcher</span>
              <span>9.5 Distinction</span>
            </div>
          </div>
        </section>

        {/* 4-Pillar ALAC Breakdown */}
        <section className="min-w-0 rounded-[14px] border border-border-default bg-surface p-5 sm:p-6">
          <div className="flex items-end justify-between border-b border-border-default pb-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                ALAC Score Breakdown
              </p>
              <h2 className="serif mt-0.5 text-xl font-medium text-ink">
                Four Structural Pillars
              </h2>
            </div>
            <span className="text-xs text-ink-muted">Select to inspect</span>
          </div>

          <div className="mt-4 divide-y divide-border-default">
            {summary.pillars.map((pillar) => {
              const selected = pillar.key === focused.key;
              const isWeakest = pillar.key === weakestPillarKey;
              return (
                <button
                  key={pillar.key}
                  type="button"
                  onClick={() => {
                    setActivePillar(pillar.key);
                    react(
                      pillar.pct >= 80 ? "passed" : "analyzing",
                      `${pillar.label}: ${pillar.pct}% — ${pillar.advice}`,
                      3600
                    );
                  }}
                  className={`grid w-full grid-cols-[110px_1fr_52px] items-center gap-3 px-3 py-3 text-left transition sm:grid-cols-[150px_1fr_64px] sm:gap-4 ${
                    selected ? "bg-subtle/80" : "hover:bg-subtle/40"
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-xs font-medium text-ink">
                    {pillar.label}
                    {isWeakest && (
                      <span className="rounded-[4px] bg-[var(--status-alert-bg)] px-1 py-0.5 font-mono text-[9px] text-status-alert">
                        LOW
                      </span>
                    )}
                  </span>
                  <div className="h-1.5 overflow-hidden rounded-[4px] bg-subtle">
                    <div
                      className={`h-full rounded-[4px] ${
                        isWeakest ? "bg-status-alert" : "bg-ink-secondary"
                      }`}
                      style={{ width: `${pillar.pct}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-right text-xs font-medium text-ink">
                    {pillar.score.toFixed(1)}/{pillar.max}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex flex-col justify-between gap-4 rounded-[6px] border border-border-default bg-canvas p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Examiner Guidance · {focused.label}
              </p>
              <p className="serif mt-1 text-sm leading-6 text-ink">
                {focused.advice}
              </p>
            </div>
            <Link
              href={`/exam/${focused.recommendedQuestionId}`}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[6px] bg-accent-primary px-3.5 text-xs font-medium text-accent-primary-fg hover:bg-accent-primary-hover"
            >
              Drill <ArrowRight size={12} />
            </Link>
          </div>
        </section>
      </div>

      {/* Official 6-Subject SPJI Weighted Matrix */}
      <section className="mt-6 rounded-[6px] border border-border-default bg-surface p-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-default pb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Official SPJI Weighting (100% Total)
            </p>
            <h2 className="serif mt-0.5 text-xl font-medium text-ink">
              6-Subject Bar Readiness Matrix
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              const session = createSprintSession("MOCK_BAR_6");
              router.push(`/sprint/${session.id}`);
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-accent-primary px-3.5 text-xs font-medium text-accent-primary-fg hover:bg-accent-primary-hover"
          >
            <Gavel size={13} /> Take 6-Subject Mini Mock Bar
          </button>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {gwa.subjects.map((sub) => {
            const isWeak = sub.averagePct !== null && sub.averagePct < 75;
            return (
              <div
                key={sub.id}
                className="flex flex-col justify-between rounded-[6px] border border-border-default bg-canvas p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-medium uppercase tracking-wider text-ink-muted">
                      {sub.daySchedule} · {sub.weight}%
                    </span>
                    <span
                      className={`font-mono-tabular text-xs font-semibold ${
                        sub.averagePct === null
                          ? "text-ink-muted"
                          : isWeak
                          ? "text-status-alert"
                          : "text-status-pass"
                      }`}
                    >
                      {sub.averagePct !== null ? `${sub.averagePct}%` : "—"}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-sm font-medium text-ink">
                    {sub.title}
                  </h3>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-[4px] bg-subtle">
                    <div
                      className={`h-full rounded-[4px] ${
                        isWeak ? "bg-status-alert" : "bg-ink-secondary"
                      }`}
                      style={{ width: `${sub.averagePct ?? 0}%` }}
                    />
                  </div>
                  <p className="mt-2 font-mono-tabular text-[11px] text-ink-muted">
                    {sub.attemptsCount > 0
                      ? `${sub.attemptsCount} graded · +${sub.weightedContribution.toFixed(1)} weighted pts`
                      : "Unattempted"}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-border-default pt-3">
                  <Link
                    href={`/exam/${sub.defaultQuestionId}`}
                    className="flex-1 rounded-[4px] border border-border-default bg-surface py-1.5 text-center text-xs font-medium text-ink transition hover:border-border-strong hover:bg-subtle"
                  >
                    Drill Essay
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      const session = createSprintSession(
                        "SPRINT_3",
                        undefined,
                        sub.id
                      );
                      router.push(`/sprint/${session.id}`);
                    }}
                    className="rounded-[4px] border border-border-default bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:text-ink"
                  >
                    3-Q Sprint
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </StudyLayout>
  );
}

export function HistoryPage() {
  const { notify, openGenerator } = useAppFeedback();
  const { react } = useMascot();
  const attempts = useStudyStore((s) => s.attempts);
  const sprints = useStudyStore((s) => s.sprints);
  const resolveQuestion = useStudyStore((s) => s.resolveQuestion);
  const toggleBookmark = useStudyStore((s) => s.toggleBookmark);
  const deleteAttempt = useStudyStore((s) => s.deleteAttempt);
  const saveAttempt = useStudyStore((s) => s.saveAttempt);

  const [filter, setFilter] = useState<"all" | "bookmarked" | string>("all");
  const [query, setQuery] = useState("");

  const subjectsPresent = useMemo(() => {
    const set = new Set<string>();
    attempts.forEach((a) => set.add(resolveQuestion(a.questionId).subject));
    return Array.from(set);
  }, [attempts, resolveQuestion]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return attempts.filter((a) => {
      const question = resolveQuestion(a.questionId);
      if (filter === "bookmarked" && !a.bookmarked) return false;
      if (
        filter !== "all" &&
        filter !== "bookmarked" &&
        question.subject !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        question.subject.toLowerCase().includes(q) ||
        question.topic.toLowerCase().includes(q) ||
        a.answer.toLowerCase().includes(q)
      );
    });
  }, [attempts, filter, query, resolveQuestion]);

  return (
    <StudyLayout
      eyebrow="Attempt Ledger"
      title="Essay & Mock Bar History"
      description="Review past ALAC evaluations, resume multi-question booklets, bookmark model drafts, or retake any question."
    >
      {sprints.length > 0 && (
        <section className="mb-6 rounded-[6px] border border-border-default bg-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Multi-Question Booklets ({sprints.length})
            </h2>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {sprints.slice(0, 4).map((sprint) => (
              <Link
                key={sprint.id}
                href={
                  sprint.status === "SUBMITTED"
                    ? `/sprint/${sprint.id}/review`
                    : `/sprint/${sprint.id}`
                }
                className="flex items-center justify-between rounded-[6px] border border-border-default bg-canvas px-4 py-3 transition hover:border-border-strong hover:bg-subtle/60"
              >
                <div>
                  <p className="text-sm font-medium text-ink">{sprint.title}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                    {sprint.questionIds.length} questions ·{" "}
                    {new Date(sprint.createdAt).toLocaleDateString("en-US", {
                      timeZone: "UTC",
                    })}
                  </p>
                </div>
                <span
                  className={`rounded-[4px] px-2 py-0.5 font-mono text-[11px] font-medium ${
                    sprint.status === "SUBMITTED"
                      ? "bg-[var(--status-pass-bg)] text-status-pass"
                      : "bg-subtle text-ink-secondary"
                  }`}
                >
                  {sprint.status === "SUBMITTED" ? "Report →" : "Resume →"}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="mb-5 flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: `All (${attempts.length})` },
            {
              id: "bookmarked",
              label: `Bookmarked (${attempts.filter((a) => a.bookmarked).length})`,
            },
            ...subjectsPresent.map((sub) => ({ id: sub, label: sub })),
          ].map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setFilter(chip.id);
                  if (chip.id === "bookmarked") {
                    react(
                      "analyzing",
                      "Reviewing your bookmarked essays—spot recurring codal traps.",
                      3400
                    );
                  } else if (chip.id !== "all") {
                    react(
                      "analyzing",
                      `Filtering ${chip.label} drafts—rewrite any below 7.5/10 to lock in ALAC gains.`,
                      3600
                    );
                  }
                }}
                className={`rounded-[4px] border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "border-accent-primary bg-accent-primary text-accent-primary-fg"
                    : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search answers or topics..."
            className="h-10 w-full rounded-[6px] border border-border-default bg-surface pl-8 pr-3 text-base text-ink placeholder:text-ink-muted focus:border-accent-legal focus:outline-none sm:h-8 sm:text-xs"
          />
        </div>
      </div>

      <section className="overflow-hidden rounded-[6px] border border-border-default bg-surface">
        <div className="grid grid-cols-[1fr_auto] border-b border-border-default bg-subtle/60 px-5 py-2.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
          <span>Essay &amp; Subject</span>
          <span>Actions &amp; Score</span>
        </div>

        <div className="divide-y divide-border-default">
          {filtered.map((attempt) => {
            const q = resolveQuestion(attempt.questionId);
            const score = attempt.evaluation?.total_score ?? 0;
            return (
              <div
                key={attempt.id}
                className="flex flex-col justify-between gap-4 px-5 py-4 transition hover:bg-subtle/40 sm:flex-row sm:items-center"
              >
                <Link
                  href={`/review/${attempt.id}`}
                  className="group min-w-0 flex-1"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-[4px] border border-border-default bg-canvas px-2 py-0.5 font-mono text-[10px] font-medium text-ink-secondary">
                      {q.subject}
                    </span>
                    {q.isGenerated && (
                      <span className="rounded-[4px] bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                        Generated
                      </span>
                    )}
                    <span className="font-mono text-[11px] text-ink-muted">
                      {new Date(attempt.createdAt).toLocaleDateString("en-US", {
                        timeZone: "UTC",
                      })}{" "}
                      ·{" "}
                      {Math.max(1, Math.round(attempt.timeSpentSeconds / 60))}m
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-ink group-hover:text-accent-legal">
                    {q.topic}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">
                    {attempt.answer}
                  </p>
                </Link>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      toggleBookmark(attempt.id);
                      notify(
                        attempt.bookmarked
                          ? "Bookmark removed"
                          : "Bookmarked for review"
                      );
                    }}
                    aria-label="Toggle bookmark"
                    className={`grid h-8 w-8 place-items-center rounded-[4px] border transition ${
                      attempt.bookmarked
                        ? "border-accent-legal bg-subtle text-accent-legal"
                        : "border-border-default bg-surface text-ink-muted hover:text-ink"
                    }`}
                  >
                    <Bookmark
                      size={13}
                      fill={attempt.bookmarked ? "currentColor" : "none"}
                    />
                  </button>

                  <Link
                    href={`/exam/${q.id}`}
                    title="Retake this question"
                    className="inline-flex h-8 items-center gap-1 rounded-[4px] border border-border-default bg-surface px-2.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:text-ink"
                  >
                    <RotateCcw size={12} /> Retake
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      deleteAttempt(attempt.id);
                      notify("Essay deleted from history", {
                        tone: "info",
                        actionLabel: "Undo",
                        onAction: () => saveAttempt(attempt),
                      });
                    }}
                    aria-label="Delete attempt"
                    className="grid h-8 w-8 place-items-center rounded-[4px] border border-border-default bg-surface text-ink-muted transition hover:border-status-alert hover:text-status-alert"
                  >
                    <Trash2 size={13} />
                  </button>

                  <Link
                    href={`/review/${attempt.id}`}
                    className="font-mono-tabular inline-flex h-8 items-center gap-1 rounded-[4px] border border-border-strong bg-canvas px-3 text-xs font-medium text-ink transition hover:bg-subtle"
                  >
                    {score.toFixed(1)} / 10 <ChevronRight size={13} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <div className="py-12 text-center">
            <p className="text-sm text-ink-secondary">
              No essays match your current filter.
            </p>
            <div className="mt-4 flex justify-center gap-2">
              {filter !== "all" && (
                <button
                  type="button"
                  onClick={() => {
                    setFilter("all");
                    setQuery("");
                  }}
                  className="h-8 rounded-[6px] border border-border-default px-3 text-xs font-medium text-ink"
                >
                  Clear filters
                </button>
              )}
              <Link
                href={`/exam/${sampleQuestions[0].id}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-accent-primary px-3.5 text-xs font-medium text-accent-primary-fg"
              >
                Start timed essay <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        )}
      </section>
    </StudyLayout>
  );
}
