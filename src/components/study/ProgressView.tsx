"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Gavel, Loader2, Target } from "lucide-react";
import { useAppFeedback } from "@/components/AppShell";
import { useMascot } from "@/components/mascot/MascotProvider";
import { useSession } from "@/components/session/SessionProvider";
import {
  MiniMockQuotaDialog,
  useSessionLauncher,
} from "@/components/study/SessionLauncher";
import {
  filterAttemptsForAverages,
  isLocalCheckAttempt,
} from "@/components/study/study-helpers";
import { useScBarDrill } from "@/components/study/useScBarDrill";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { PageShell } from "@/components/ui/PageShell";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import {
  computeAlacSummary,
  collectStudyQuestions,
  computeSpjiGwa,
  useStudyStore,
} from "@/lib/store";
import { computeStreakDays, computeTodayCount } from "@/lib/study-stats";
import { spjiBarSubjects } from "@/lib/syllabus/ph-subjects";
import type { SpjiSubjectId } from "@/lib/types/domain";

function ProgressSkeleton() {
  return (
    <SkeletonGroup label="Loading progress analytics" className="space-y-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[0.85fr_1.15fr]">
        <div className="apple-card space-y-4 p-6">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-12 w-32" />
          <Skeleton className="h-2 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
        <div className="apple-card space-y-3 p-6">
          <Skeleton className="h-5 w-48" />
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-11 w-full" />
          ))}
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="apple-card space-y-3 p-5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-2 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}

function heatTone(pct: number | null): string {
  if (pct === null) return "bg-subtle text-ink-muted";
  if (pct >= 75) return "bg-[var(--status-pass-bg)] text-status-pass";
  if (pct >= 55) return "bg-[var(--status-caution-bg)] text-status-caution";
  return "bg-[var(--status-alert-bg)] text-status-alert";
}

export function ProgressView() {
  const { notify } = useAppFeedback();
  const { react } = useMascot();
  const {
    status: sessionStatus,
    isDemo,
    error: sessionError,
    refresh: refreshSession,
  } = useSession();

  const hasHydrated = useStudyStore((s) => s.hasHydrated);
  const profile = useStudyStore((s) => s.profile);
  const updateProfile = useStudyStore((s) => s.updateProfile);
  const attempts = useStudyStore((s) => s.attempts);
  const customQuestions = useStudyStore((s) => s.customQuestions);
  const sprints = useStudyStore((s) => s.sprints);
  const resolveQuestion = useStudyStore((s) => s.resolveQuestion);

  const analyticsAttempts = useMemo(
    () => filterAttemptsForAverages(attempts, isDemo),
    [attempts, isDemo]
  );

  const excludedLocalCount = useMemo(
    () => (isDemo ? 0 : attempts.filter(isLocalCheckAttempt).length),
    [attempts, isDemo]
  );

  const hasDemoLocalChecks = useMemo(
    () => isDemo && analyticsAttempts.some(isLocalCheckAttempt),
    [isDemo, analyticsAttempts]
  );

  const hasGradedData = analyticsAttempts.length > 0;

  const summary = useMemo(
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

  const weakestPillarKey = useMemo(() => {
    if (!hasGradedData) return null;
    const sorted = [...summary.pillars].sort((a, b) => a.pct - b.pct);
    return sorted[0]?.key ?? null;
  }, [summary.pillars, hasGradedData]);

  const [activePillar, setActivePillar] = useState(summary.pillars[2].key);
  const focused =
    summary.pillars.find((p) => p.key === activePillar) ?? summary.pillars[0];

  // Subject x ALAC pillar heatmap (only over graded subjects)
  const subjectHeatmap = useMemo(() => {
    return spjiBarSubjects.map((meta) => {
      const matching = analyticsAttempts.filter((a) => {
        const q = resolveQuestion(a.questionId);
        return q?.spjiSubjectId === meta.id && Boolean(a.evaluation);
      });
      if (matching.length === 0) {
        return {
          id: meta.id,
          shortTitle: meta.shortTitle,
          count: 0,
          answerPct: null as number | null,
          lawPct: null as number | null,
          applicationPct: null as number | null,
          conclusionPct: null as number | null,
        };
      }
      const avgPct = (
        fn: (e: NonNullable<(typeof matching)[number]["evaluation"]>) => number,
        max: number
      ) =>
        Math.min(
          100,
          Math.round(
            (matching.reduce((s, a) => s + fn(a.evaluation!), 0) /
              matching.length /
              max) *
              100
          )
        );
      return {
        id: meta.id,
        shortTitle: meta.shortTitle,
        count: matching.length,
        answerPct: avgPct((e) => e.categorical_answer.score, 2),
        lawPct: avgPct((e) => e.legal_basis.score, 3),
        applicationPct: avgPct((e) => e.application.score, 4),
        conclusionPct: avgPct((e) => e.conclusion.score, 1),
      };
    });
  }, [analyticsAttempts, resolveQuestion]);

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

  const { startSubjectDrill, retryDrill, drillingKey, drillError } =
    useScBarDrill(gwa.prioritySubject.id);

  useEffect(() => {
    if (!hasGradedData || gwa.coveredWeight === 0) return;
    if (gwa.isPassing) {
      react(
        "passed",
        `Weighted practice average is ${gwa.projectedGwa.toFixed(1)}% across ${gwa.coveredWeight}% weight. Keep sharpening ${gwa.prioritySubject.shortTitle}.`,
        4200
      );
    } else {
      const gap = Math.max(0.5, 75 - gwa.projectedGwa).toFixed(1);
      react(
        "analyzing",
        `${gap}% shy of 75%. Drill ${gwa.prioritySubject.shortTitle} (${gwa.prioritySubject.weight}%) for the fastest lift.`,
        4400
      );
    }
  }, [
    hasGradedData,
    gwa.coveredWeight,
    gwa.isPassing,
    gwa.projectedGwa,
    gwa.prioritySubject.shortTitle,
    gwa.prioritySubject.weight,
    react,
  ]);

  const isLoading = sessionStatus === "loading" || !hasHydrated;

  function pillarRecommendedSubject(key: typeof focused.key): SpjiSubjectId {
    if (key === "categorical_answer") return "political";
    if (key === "legal_basis") return "commercial-tax";
    if (key === "application") return "civil";
    return "labor";
  }

  return (
    <PageShell
      eyebrow="Performance diagnostics"
      title="Weighted Bar average and ALAC analytics"
      description="Uses official Supreme Court SPJI Bar weights from Bar Bulletin No. 1 (2027): 15 / 20 / 20 / 10 / 10 / 25. This projection is our practice estimate, not an official Supreme Court score."
    >
      {isLoading ? (
        <ProgressSkeleton />
      ) : sessionStatus === "error" && sessionError ? (
        <Notice
          tone="error"
          title="Could not load progress analytics"
          onRetry={
            sessionError.retryable ? () => void refreshSession() : undefined
          }
        >
          {sessionError.message}
        </Notice>
      ) : !hasGradedData ? (
        <div className="space-y-4">
          {excludedLocalCount > 0 && (
            <Notice tone="info">
              {excludedLocalCount} local structural{" "}
              {excludedLocalCount === 1 ? "check is" : "checks are"} excluded
              from live averages.
            </Notice>
          )}
          <div className="apple-card">
            <EmptyState
              title="No graded essays yet"
              action={
                <button
                  type="button"
                  disabled={drillingKey === "progress-empty-start"}
                  onClick={() =>
                    void startSubjectDrill(
                      gwa.prioritySubject.id,
                      gwa.prioritySubject.defaultQuestionId,
                      "progress-empty-start"
                    )
                  }
                  className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 px-5 text-xs font-semibold disabled:opacity-60 sm:h-10 sm:min-h-0"
                >
                  {drillingKey === "progress-empty-start" ? (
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
              Your weighted practice average, ALAC pillar heatmap, and
              six-subject readiness matrix will appear here after your first
              graded essay.
            </EmptyState>
          </div>
          {drillError && (
            <Notice
              tone="error"
              onRetry={drillError.retryable ? retryDrill : undefined}
              retrying={drillingKey !== null}
            >
              {drillError.message}
            </Notice>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {excludedLocalCount > 0 && (
            <Notice tone="info">
              {excludedLocalCount} local structural{" "}
              {excludedLocalCount === 1 ? "check is" : "checks are"} excluded
              from these live averages.
            </Notice>
          )}

          {hasDemoLocalChecks && (
            <Notice tone="info">
              Demo mode: averages below include local structural checks, which
              are not AI examiner grades.
            </Notice>
          )}

          {sessionLaunchError && (
            <Notice
              tone="error"
              onRetry={sessionLaunchError.retryable ? retryLaunch : undefined}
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

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[0.85fr_1.15fr]">
            {/* Weighted Bar Practice Average Card */}
            <section className="apple-card min-w-0 p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink-secondary">
                  Weighted practice average
                </p>
                {gwa.coveredWeight > 0 && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                      gwa.isPassing
                        ? "bg-[var(--status-pass-bg)] text-status-pass"
                        : "bg-[var(--status-alert-bg)] text-status-alert"
                    }`}
                  >
                    {gwa.isPassing ? "Passing ≥ 75%" : "Below 75%"}
                  </span>
                )}
              </div>

              <p className="font-mono-tabular mt-3 text-5xl font-semibold tracking-[-0.03em] text-ink">
                {gwa.coveredWeight > 0 ? gwa.projectedGwa.toFixed(1) : "—"}
                {gwa.coveredWeight > 0 && (
                  <span className="text-xl font-normal text-ink-muted">%</span>
                )}
              </p>

              <p className="mt-1.5 text-xs text-ink-secondary">
                Calculated only over graded subjects ({gwa.coveredWeight}% of
                100% Bar weight covered).
              </p>

              <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-track">
                <div
                  className={`h-full rounded-full transition-all duration-300 ease-apple ${
                    gwa.isPassing ? "bg-status-pass" : "bg-status-alert"
                  }`}
                  style={{
                    width: `${gwa.coveredWeight > 0 ? Math.min(100, gwa.projectedGwa) : 0}%`,
                  }}
                />
                <div
                  aria-hidden="true"
                  className="absolute bottom-0 top-0 left-[75%] w-[2px] bg-ink/40"
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-secondary">
                <span>
                  {todayCount} of {profile.dailyGoal}{" "}
                  {profile.dailyGoal === 1 ? "essay" : "essays"} today
                </span>
                <span className="font-mono-tabular text-ink-muted">
                  {streakDays}d study streak
                </span>
              </div>

              {/* Target score slider (no nested card) */}
              <div className="mt-6 border-t border-border-default pt-4">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="personal-essay-goal"
                    className="inline-flex items-center gap-1.5 font-medium text-ink"
                  >
                    <Target
                      size={13}
                      aria-hidden="true"
                      className="text-ink-muted"
                    />
                    Personal essay goal
                  </label>
                  <span className="font-mono-tabular font-semibold text-ink">
                    {profile.targetScore.toFixed(1)} / 10 (
                    {Math.round(profile.targetScore * 10)}%)
                  </span>
                </div>
                <input
                  id="personal-essay-goal"
                  type="range"
                  min={7.5}
                  max={9.5}
                  step={0.5}
                  value={profile.targetScore}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    updateProfile({ targetScore: next });
                    notify(`Target score updated to ${next.toFixed(1)} / 10.`, {
                      tone: "info",
                    });
                  }}
                  className="mt-3 w-full accent-[var(--accent-primary)]"
                />
                <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-muted">
                  <span>7.5 Pass</span>
                  <span>8.5 Strong</span>
                  <span>9.5 Distinction</span>
                </div>
              </div>
            </section>

            {/* 4-Pillar ALAC Breakdown */}
            <section className="apple-card min-w-0 p-5 sm:p-6">
              <div className="flex items-end justify-between border-b border-border-default pb-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    ALAC score breakdown
                  </p>
                  <h2 className="serif mt-0.5 text-xl font-medium text-ink">
                    Four structural pillars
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
                          `${pillar.label}: ${pillar.pct}%. ${pillar.advice}`,
                          3600
                        );
                      }}
                      className={`grid w-full grid-cols-[115px_1fr_56px] items-center gap-3 px-3 py-3 text-left transition sm:grid-cols-[155px_1fr_64px] sm:gap-4 ${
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
                      <div className="h-2 overflow-hidden rounded-full bg-track">
                        <div
                          className={`h-full rounded-full ${
                            isWeakest
                              ? "bg-status-alert"
                              : "bg-accent-primary"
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

              <div className="mt-5 flex flex-col justify-between gap-4 border-t border-border-default pt-4 sm:flex-row sm:items-center">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Coaching note &middot; {focused.label}
                  </p>
                  <p className="serif mt-1 text-sm leading-6 text-ink">
                    {focused.advice}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={drillingKey !== null}
                  onClick={() =>
                    void startSubjectDrill(
                      pillarRecommendedSubject(focused.key),
                      focused.recommendedQuestionId,
                      `pillar:${focused.key}`
                    )
                  }
                  className="apple-btn-primary inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 px-3.5 text-xs font-semibold disabled:opacity-60 sm:h-9 sm:min-h-0"
                >
                  {drillingKey === `pillar:${focused.key}` ? (
                    <>
                      <Loader2
                        size={12}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                      Opening…
                    </>
                  ) : (
                    <>
                      Drill
                      <ArrowRight size={12} aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </section>
          </div>

          {/* ALAC Pillar Heatmap by Subject */}
          <section className="apple-card overflow-hidden">
            <div className="border-b border-border-default px-5 py-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                ALAC pillar heatmap
              </p>
              <h2 className="serif mt-0.5 text-xl font-medium text-ink">
                Subject-by-pillar strength map
              </h2>
            </div>
            <div
              className="overflow-x-auto"
              role="region"
              aria-label="Scores by subject and ALAC pillar"
              tabIndex={0}
            >
              <table className="w-full min-w-[520px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border-default bg-subtle/50 text-[11px] uppercase tracking-wider text-ink-muted">
                    <th className="px-5 py-2.5 font-semibold">Subject</th>
                    <th className="px-3 py-2.5 text-center font-semibold">
                      Answer (2)
                    </th>
                    <th className="px-3 py-2.5 text-center font-semibold">
                      Law (3)
                    </th>
                    <th className="px-3 py-2.5 text-center font-semibold">
                      Application (4)
                    </th>
                    <th className="px-3 py-2.5 text-center font-semibold">
                      Conclusion (1)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-default">
                  {subjectHeatmap.map((row) => (
                    <tr key={row.id}>
                      <td className="px-5 py-3 font-medium text-ink">
                        {row.shortTitle}
                        {row.count > 0 && (
                          <span className="ml-2 font-mono text-[10.5px] text-ink-muted">
                            ({row.count})
                          </span>
                        )}
                      </td>
                      {[
                        row.answerPct,
                        row.lawPct,
                        row.applicationPct,
                        row.conclusionPct,
                      ].map((pct, cellIdx) => (
                        <td key={cellIdx} className="px-3 py-2.5 text-center">
                          <span
                            className={`inline-block min-w-[54px] rounded-[6px] px-2 py-1 font-mono-tabular text-[11px] font-semibold ${heatTone(pct)}`}
                          >
                            {pct !== null ? `${pct}%` : "—"}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Official 6-Subject SPJI Weighted Matrix (flat grid, no nested cards) */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Official SPJI weights · Bar Bulletin No. 1 (2027)
                </p>
                <h2 className="serif mt-0.5 text-xl font-medium text-ink">
                  Six-subject Bar readiness matrix
                </h2>
              </div>
              <button
                type="button"
                disabled={isLaunching}
                onClick={() =>
                  void launchSession("MOCK_BAR_6", { buttonKey: "MOCK_BAR_6" })
                }
                className="apple-btn-primary inline-flex min-h-[44px] items-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-60 sm:h-9 sm:min-h-0"
              >
                {launchingKey === "MOCK_BAR_6" ? (
                  <>
                    <Loader2
                      size={13}
                      className="animate-spin"
                      aria-hidden="true"
                    />
                    Starting Mini Mock…
                  </>
                ) : (
                  <>
                    <Gavel size={13} aria-hidden="true" />
                    Take 6-Subject Mini Mock Bar
                  </>
                )}
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {gwa.subjects.map((sub) => {
                const isWeak = sub.averagePct !== null && sub.averagePct < 75;
                const drillKey = `matrix-drill:${sub.id}`;
                const sprintKey = `SPRINT_3:${sub.id}`;

                return (
                  <div
                    key={sub.id}
                    className="apple-card flex flex-col justify-between p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-medium uppercase tracking-wider text-ink-muted">
                          {sub.daySchedule} &middot; {sub.weight}%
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
                      <h3 className="mt-1.5 text-sm font-semibold text-ink">
                        {sub.title}
                      </h3>
                      <div className="mt-3 h-2 overflow-hidden rounded-full bg-track">
                        <div
                          className={`h-full rounded-full ${
                            isWeak ? "bg-status-alert" : "bg-accent-primary"
                          }`}
                          style={{ width: `${sub.averagePct ?? 0}%` }}
                        />
                      </div>
                      <p className="mt-2 font-mono-tabular text-[11px] text-ink-muted">
                        {sub.attemptsCount > 0
                          ? `${sub.attemptsCount} graded · +${sub.weightedContribution.toFixed(1)} weighted pts`
                          : "No graded essays yet"}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-border-default pt-3">
                      <button
                        type="button"
                        disabled={drillingKey !== null}
                        onClick={() =>
                          void startSubjectDrill(
                            sub.id,
                            sub.defaultQuestionId,
                            drillKey
                          )
                        }
                        className="apple-btn-secondary inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 text-xs font-medium disabled:opacity-60 sm:h-9 sm:min-h-0"
                      >
                        {drillingKey === drillKey ? (
                          <>
                            <Loader2
                              size={12}
                              className="animate-spin"
                              aria-hidden="true"
                            />
                            Opening…
                          </>
                        ) : (
                          "Drill essay"
                        )}
                      </button>
                      <button
                        type="button"
                        disabled={isLaunching}
                        onClick={() =>
                          void launchSession("SPRINT_3", {
                            focusSubjectId: sub.id,
                            buttonKey: sprintKey,
                          })
                        }
                        className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3 text-xs font-medium text-ink-secondary disabled:opacity-60 sm:h-9 sm:min-h-0"
                      >
                        {launchingKey === sprintKey ? (
                          <Loader2
                            size={12}
                            className="animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          "3-Q Sprint"
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      <MiniMockQuotaDialog
        pending={pendingMiniMock}
        busy={launchingKey === "MOCK_BAR_6"}
        onConfirm={confirmMiniMock}
        onCancel={cancelMiniMock}
        onUpgrade={() => openUpgrade()}
      />
    </PageShell>
  );
}
