"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  BookText,
  ChevronRight,
  Clock3,
  Eye,
  FilePlus2,
  Gavel,
  Layers,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { useAppFeedback } from "@/components/AppShell";
import { CodalDrawer } from "@/components/CodalDrawer";
import { useMascot } from "@/components/mascot/MascotProvider";
import { useSession } from "@/components/session/SessionProvider";
import { PastBarQuestionsBrowser } from "@/components/study/PastBarQuestionsBrowser";
import {
  MiniMockQuotaDialog,
  useSessionLauncher,
} from "@/components/study/SessionLauncher";
import { useScBarDrill } from "@/components/study/useScBarDrill";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { PageShell } from "@/components/ui/PageShell";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import { useStudyStore } from "@/lib/store";
import {
  getQuestionsBySpjiSubject,
  lawSchoolSubjects,
  spjiBarSubjects,
} from "@/lib/syllabus/ph-subjects";
import type { ExamQuestion } from "@/lib/types/domain";

function SubjectsSkeleton() {
  return (
    <SkeletonGroup label="Loading subjects library" className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <Skeleton className="h-10 w-52" />
        <Skeleton className="h-10 w-56" />
      </div>
      <div className="apple-card space-y-3 p-5">
        <Skeleton className="h-5 w-44" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
        {Array.from({ length: 4 }).map((_, idx) => (
          <Skeleton key={idx} className="h-14 w-full" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="apple-card space-y-3 p-5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}

export function SubjectsView() {
  const router = useRouter();
  const { notify, openGenerator } = useAppFeedback();
  const { react } = useMascot();
  const {
    status: sessionStatus,
    error: sessionError,
    refresh: refreshSession,
  } = useSession();

  const hasHydrated = useStudyStore((s) => s.hasHydrated);
  const profile = useStudyStore((s) => s.profile);
  const updateProfile = useStudyStore((s) => s.updateProfile);
  const attempts = useStudyStore((s) => s.attempts);
  const customQuestions = useStudyStore((s) => s.customQuestions);

  const [track, setTrack] = useState<"bar" | "law" | "all">("bar");
  const trackInitializedRef = useRef(false);
  const [query, setQuery] = useState("");
  const [previewQuestion, setPreviewQuestion] = useState<ExamQuestion | null>(
    null
  );
  const [codalsOpen, setCodalsOpen] = useState(false);
  const originalsSectionRef = useRef<HTMLDivElement>(null);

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
    useScBarDrill();

  useEffect(() => {
    if (!hasHydrated || trackInitializedRef.current) return;
    trackInitializedRef.current = true;
    const param =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("track")
        : null;
    if (param === "bar" || param === "law" || param === "all") {
      setTrack(param);
    } else {
      setTrack(profile.defaultMode === "LAW_SCHOOL" ? "law" : "bar");
    }
  }, [hasHydrated, profile.defaultMode]);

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

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    const id = window.setTimeout(() => {
      const top = filteredSpji[0];
      if (top) {
        react(
          "analyzing",
          `${top.shortTitle} carries ${top.weight}% of the SPJI Bar weight. Drill ${top.topicHint}.`,
          3800
        );
      } else {
        react(
          "idle",
          `Filtering subjects for "${trimmed}". You can also build a custom pack in Practice Lab.`,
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

  const isLoading = sessionStatus === "loading" || !hasHydrated;

  return (
    <PageShell
      eyebrow="Syllabus library"
      title="Subjects and timed simulations"
      description="Past Supreme Court Bar questionnaires, original practice problems, and the 1L–4L Philippine law curriculum."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCodalsOpen(true)}
            className="apple-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 px-3 text-xs font-medium sm:h-9 sm:min-h-0"
          >
            <BookText
              size={13}
              aria-hidden="true"
              className="text-accent-primary"
            />
            Codals
          </button>

          <button
            type="button"
            onClick={() => openGenerator("civil")}
            className="apple-btn-primary inline-flex min-h-[44px] items-center gap-1.5 px-3.5 text-xs font-semibold sm:h-9 sm:min-h-0"
          >
            <FilePlus2 size={13} aria-hidden="true" />
            Generate practice problem
          </button>

          <div
            role="group"
            aria-label="Default essay timer"
            className="apple-segmented inline-flex items-center gap-0.5"
          >
            <Clock3
              size={12}
              aria-hidden="true"
              className="mx-1.5 text-ink-muted"
            />
            {([8, 12, 15] as const).map((mins) => {
              const active = profile.timerMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    updateProfile({ timerMinutes: mins });
                    notify(`Exam timer set to ${mins} minutes.`);
                  }}
                  className={`min-h-[38px] px-2.5 py-1 font-mono text-[11px] transition-all duration-200 ease-apple sm:min-h-0 ${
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
      {isLoading ? (
        <SubjectsSkeleton />
      ) : sessionStatus === "error" && sessionError ? (
        <Notice
          tone="error"
          title="Could not load subjects"
          onRetry={
            sessionError.retryable ? () => void refreshSession() : undefined
          }
        >
          {sessionError.message}
        </Notice>
      ) : (
        <div className="space-y-6">
          {/* Multi-Question Quick Strip */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isLaunching}
              onClick={() =>
                void launchSession("SPRINT_3", { buttonKey: "SPRINT_3" })
              }
              className="apple-btn-secondary inline-flex min-h-[44px] items-center gap-2 px-3.5 text-xs font-medium disabled:opacity-60 sm:h-9 sm:min-h-0"
            >
              {launchingKey === "SPRINT_3" ? (
                <>
                  <Loader2
                    size={14}
                    className="animate-spin text-accent-primary"
                    aria-hidden="true"
                  />
                  Starting 3-Question Sprint…
                </>
              ) : (
                <>
                  <Layers
                    size={14}
                    aria-hidden="true"
                    className="text-accent-primary"
                  />
                  3-Question Bar Sprint (36m)
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isLaunching}
              onClick={() =>
                void launchSession("MOCK_BAR_6", { buttonKey: "MOCK_BAR_6" })
              }
              className="apple-btn-secondary inline-flex min-h-[44px] items-center gap-2 px-3.5 text-xs font-medium disabled:opacity-60 sm:h-9 sm:min-h-0"
            >
              {launchingKey === "MOCK_BAR_6" ? (
                <>
                  <Loader2
                    size={14}
                    className="animate-spin text-accent-primary"
                    aria-hidden="true"
                  />
                  Starting Mini Mock…
                </>
              ) : (
                <>
                  <Gavel
                    size={14}
                    aria-hidden="true"
                    className="text-accent-primary"
                  />
                  6-Subject Mini Mock Bar (72m)
                </>
              )}
            </button>
          </div>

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

          {/* Track switcher */}
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div
              role="group"
              aria-label="Track"
              className="apple-segmented grid w-full grid-cols-3 items-center gap-0.5 sm:inline-flex sm:w-auto"
            >
              {(
                [
                  { id: "bar", label: "SC Bar (6)", short: "SC Bar" },
                  { id: "law", label: "Law School (1L–4L)", short: "Law School" },
                  { id: "all", label: "All tracks", short: "All" },
                ] as const
              ).map((tab) => {
                const active = track === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTrack(tab.id)}
                    className={`min-h-[44px] px-2 py-1.5 text-xs transition-all duration-200 ease-apple sm:min-h-0 sm:px-3.5 ${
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
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <input
                aria-label="Filter original practice problems and courses"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter subjects or courses..."
                className="h-11 w-full rounded-[10px] border border-border-default bg-surface pl-8 pr-8 text-base text-ink placeholder:text-ink-muted focus:border-accent-primary focus:outline-none sm:h-9 sm:text-xs"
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

          <div className="space-y-8">
            {(track === "all" || track === "bar") && (
              <>
                {/* Primary SC Bar track: Real Past Bar Questions via api.questions */}
                <PastBarQuestionsBrowser
                  onSwitchToOriginals={() =>
                    originalsSectionRef.current?.scrollIntoView({
                      behavior: "smooth",
                    })
                  }
                />

                {/* Bundled originals, clearly labelled */}
                <section ref={originalsSectionRef}>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Gavel
                        size={15}
                        strokeWidth={1.6}
                        aria-hidden="true"
                        className="text-ink-secondary"
                      />
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                        Original practice problems by SPJI subject
                      </h2>
                    </div>
                    <span className="font-mono text-[11px] text-ink-muted">
                      Weights per Bar Bulletin No. 1 (2027) &middot; 75% passing
                      mark
                    </span>
                  </div>

                  {filteredSpji.length === 0 ? (
                    <div className="apple-card">
                      <EmptyState
                        title="No SPJI subjects match that filter"
                        showMascot={false}
                        action={
                          <button
                            type="button"
                            onClick={() => setQuery("")}
                            className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-4 text-xs font-semibold sm:h-9 sm:min-h-0"
                          >
                            Clear filter
                          </button>
                        }
                      >
                        Clear your search to browse all six SPJI Bar subjects.
                      </EmptyState>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                      {filteredSpji.map((subject) => {
                        const subjectQuestions = getQuestionsBySpjiSubject(
                          subject.id,
                          customQuestions
                        );
                        const totalDone = subjectQuestions.reduce(
                          (sum, q) => sum + (completedCount.get(q.id) ?? 0),
                          0
                        );
                        const drillKey = `subject:${subject.id}`;
                        const isDrilling = drillingKey === drillKey;

                        return (
                          <div
                            key={subject.id}
                            className="apple-card flex flex-col justify-between p-5"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-mono font-medium uppercase tracking-wider text-ink-muted">
                                  {subject.daySchedule} &middot; {subject.weight}
                                  %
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
                                {subjectQuestions.length} original practice{" "}
                                {subjectQuestions.length === 1
                                  ? "problem"
                                  : "problems"}
                              </p>

                              <div className="mt-3 max-h-40 divide-y divide-border-default overflow-y-auto border-y border-border-default">
                                {subjectQuestions.map((q, idx) => (
                                  <div
                                    key={q.id}
                                    className="flex items-center justify-between gap-2 py-2 text-xs"
                                  >
                                    <Link
                                      href={`/exam/${q.id}`}
                                      className="tap-row -my-2 min-w-0 flex-1 truncate py-2 font-medium text-ink-secondary hover:text-accent-primary"
                                    >
                                      Problem {idx + 1}: {q.topic}
                                    </Link>
                                    <button
                                      type="button"
                                      onClick={() => setPreviewQuestion(q)}
                                      aria-label={`Preview Problem ${idx + 1}`}
                                      className="grid h-8 w-8 shrink-0 place-items-center rounded-[6px] text-ink-muted hover:bg-subtle hover:text-ink"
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
                                disabled={drillingKey !== null}
                                onClick={() =>
                                  void startSubjectDrill(
                                    subject.id,
                                    subject.defaultQuestionId,
                                    drillKey
                                  )
                                }
                                className="apple-btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 px-3 text-xs font-semibold disabled:opacity-60 sm:h-9 sm:min-h-0"
                              >
                                {isDrilling ? (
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
                                    Start past Bar essay
                                    <ArrowRight size={12} aria-hidden="true" />
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => openGenerator(subject.id)}
                                title={`Generate AI practice problem for ${subject.shortTitle}`}
                                className="apple-btn-secondary inline-flex min-h-[44px] shrink-0 items-center gap-1.5 px-3 text-xs font-medium sm:h-9 sm:min-h-0"
                              >
                                <FilePlus2
                                  size={12}
                                  aria-hidden="true"
                                  className="text-accent-primary"
                                />
                                New problem
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </>
            )}

            {(track === "all" || track === "law") && (
              <section>
                <div className="mb-3 flex items-center gap-2">
                  <BookOpen
                    size={15}
                    strokeWidth={1.6}
                    aria-hidden="true"
                    className="text-ink-secondary"
                  />
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                    Law school curriculum (1L–4L, original practice problems)
                  </h2>
                </div>

                {filteredLaw.length === 0 ? (
                  <div className="apple-card">
                    <EmptyState
                      title="No law school courses match that filter"
                      showMascot={false}
                      action={
                        <button
                          type="button"
                          onClick={() => setQuery("")}
                          className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-4 text-xs font-semibold sm:h-9 sm:min-h-0"
                        >
                          Clear filter
                        </button>
                      }
                    >
                      Clear your search to see all 1L to 4L law school courses.
                    </EmptyState>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {filteredLaw.map((year) => (
                      <div key={year.year} className="apple-card p-5">
                        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-ink-muted">
                          {year.year} &middot; {year.title}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {year.subjects.map((sub) => (
                            <Link
                              key={sub.name}
                              href={`/exam/${sub.questionId}?mode=LAW_SCHOOL`}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-[8px] border border-border-default bg-subtle px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:bg-surface hover:text-ink sm:min-h-0"
                            >
                              {sub.name}
                              <ChevronRight
                                size={12}
                                aria-hidden="true"
                                className="text-ink-muted"
                              />
                            </Link>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}

      {/* Preview Question Dialog */}
      <Dialog
        open={previewQuestion !== null}
        onClose={() => setPreviewQuestion(null)}
        title={previewQuestion?.topic ?? "Practice problem preview"}
        description={
          previewQuestion
            ? `${previewQuestion.subject} · ${previewQuestion.sourceLabel || "Original practice problem"}`
            : undefined
        }
      >
        {previewQuestion && (
          <div className="space-y-4">
            <div className="rounded-[10px] border border-border-default bg-subtle p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Call of the question
              </p>
              <p className="serif mt-1.5 text-[15.5px] leading-relaxed text-ink">
                {previewQuestion.questionPrompt}
              </p>
            </div>

            {previewQuestion.controllingDoctrines.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Controlling doctrines tested
                </p>
                <div className="mt-2 space-y-1.5">
                  {previewQuestion.controllingDoctrines.map((doc) => (
                    <div
                      key={doc.citation}
                      className="rounded-[8px] border border-border-default px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-ink">
                        {doc.citation}:
                      </span>{" "}
                      <span className="text-ink-secondary">{doc.summary}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={() => setPreviewQuestion(null)}
                className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-4 text-xs font-medium sm:h-9 sm:min-h-0"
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
                className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 text-xs font-semibold sm:h-9 sm:min-h-0"
              >
                Start {profile.timerMinutes}-min essay
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </Dialog>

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
    </PageShell>
  );
}
