"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  ChevronRight,
  CornerDownRight,
  Loader2,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { useAppFeedback } from "@/components/AppShell";
import { useMascot } from "@/components/mascot/MascotProvider";
import { useSession } from "@/components/session/SessionProvider";
import {
  groupAttemptsWithRewrites,
  isLocalCheckAttempt,
} from "@/components/study/study-helpers";
import { useScBarDrill } from "@/components/study/useScBarDrill";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { PageShell } from "@/components/ui/PageShell";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import { useStudyStore } from "@/lib/store";
import { spjiBarSubjects } from "@/lib/syllabus/ph-subjects";
import type { ExamAttempt } from "@/lib/types/domain";

function HistorySkeleton() {
  return (
    <SkeletonGroup label="Loading essay history" className="space-y-5">
      <div className="flex flex-wrap justify-between gap-3">
        <div className="flex gap-2">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-8 w-24" />
        </div>
        <Skeleton className="h-9 w-64" />
      </div>
      <div className="apple-card divide-y divide-border-default overflow-hidden">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="space-y-2 px-5 py-4">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-4 w-80" />
            <Skeleton className="h-3.5 w-full max-w-xl" />
          </div>
        ))}
      </div>
    </SkeletonGroup>
  );
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-PH", { timeZone: "Asia/Manila" });
}

export function HistoryView() {
  const { notify } = useAppFeedback();
  const { react } = useMascot();
  const {
    status: sessionStatus,
    isDemo,
    error: sessionError,
    refresh: refreshSession,
  } = useSession();

  const hasHydrated = useStudyStore((s) => s.hasHydrated);
  const attempts = useStudyStore((s) => s.attempts);
  const sprints = useStudyStore((s) => s.sprints);
  const resolveQuestion = useStudyStore((s) => s.resolveQuestion);
  const toggleBookmark = useStudyStore((s) => s.toggleBookmark);
  const deleteAttempt = useStudyStore((s) => s.deleteAttempt);

  const [filter, setFilter] = useState<"all" | "bookmarked" | string>("all");
  const [query, setQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState<ExamAttempt | null>(null);

  const defaultSubject = spjiBarSubjects[5]; // Remedial & Ethics (25%)
  const { startSubjectDrill, retryDrill, drillingKey, drillError } =
    useScBarDrill(defaultSubject.id);

  const subjectsPresent = useMemo(() => {
    const set = new Set<string>();
    attempts.forEach((a) => {
      const q = resolveQuestion(a.questionId);
      if (q?.subject) set.add(q.subject);
    });
    return Array.from(set);
  }, [attempts, resolveQuestion]);

  const filteredAttempts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return attempts.filter((a) => {
      const question = resolveQuestion(a.questionId);
      const subjectName = question?.subject ?? "";
      const topicName = question?.topic ?? "";
      if (filter === "bookmarked" && !a.bookmarked) return false;
      if (
        filter !== "all" &&
        filter !== "bookmarked" &&
        subjectName !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        subjectName.toLowerCase().includes(q) ||
        topicName.toLowerCase().includes(q) ||
        a.answer.toLowerCase().includes(q)
      );
    });
  }, [attempts, filter, query, resolveQuestion]);

  const threads = useMemo(
    () => groupAttemptsWithRewrites(filteredAttempts),
    [filteredAttempts]
  );

  const isLoading = sessionStatus === "loading" || !hasHydrated;
  const isCompletelyEmpty = attempts.length === 0 && sprints.length === 0;

  function confirmDelete() {
    if (!pendingDelete) return;
    deleteAttempt(pendingDelete.id);
    setPendingDelete(null);
    notify("Essay deleted.");
  }

  return (
    <PageShell
      eyebrow="Attempt ledger"
      title="Essay and mock Bar history"
      description="Review past ALAC evaluations, resume multi-question booklets, inspect rewrites alongside originals, or retake any question."
    >
      {isLoading ? (
        <HistorySkeleton />
      ) : sessionStatus === "error" && sessionError ? (
        <Notice
          tone="error"
          title="Could not load history"
          onRetry={
            sessionError.retryable ? () => void refreshSession() : undefined
          }
        >
          {sessionError.message}
        </Notice>
      ) : isCompletelyEmpty ? (
        <div className="space-y-4">
          <div className="apple-card">
            <EmptyState
              title="No essays or sprint booklets yet"
              action={
                <button
                  type="button"
                  disabled={drillingKey === "history-empty-start"}
                  onClick={() =>
                    void startSubjectDrill(
                      defaultSubject.id,
                      defaultSubject.defaultQuestionId,
                      "history-empty-start"
                    )
                  }
                  className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 px-5 text-xs font-semibold disabled:opacity-60 sm:h-10 sm:min-h-0"
                >
                  {drillingKey === "history-empty-start" ? (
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
              Submitted essays, rewrites, bookmarks, and sprint report cards
              will be listed here once you finish your first drill.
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
          {/* Sprint & Mini Mock Report Cards (flat grid, no nested cards) */}
          {sprints.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Sprint and Mini Mock report cards ({sprints.length})
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {sprints.map((sprint) => {
                  const submitted = sprint.status === "SUBMITTED";
                  const weightedPct = sprint.report?.weightedPct ?? null;
                  const coveredWeight = sprint.report?.coveredWeight ?? 0;
                  const isPassing =
                    weightedPct !== null && weightedPct >= 75;

                  return (
                    <Link
                      key={sprint.id}
                      href={
                        submitted
                          ? `/sprint/${sprint.id}/review`
                          : `/sprint/${sprint.id}`
                      }
                      className="apple-card flex items-center justify-between gap-4 px-5 py-4 transition hover:border-border-strong"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {sprint.title}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                          {sprint.questionIds.length} questions &middot;{" "}
                          {formatDate(sprint.createdAt)}
                          {submitted && weightedPct !== null
                            ? ` · ${weightedPct.toFixed(1)}% (${coveredWeight}% weight)`
                            : ""}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold ${
                          !submitted
                            ? "bg-subtle text-ink-secondary"
                            : weightedPct === null
                            ? "bg-subtle text-ink-secondary"
                            : isPassing
                            ? "bg-[var(--status-pass-bg)] text-status-pass"
                            : "bg-[var(--status-alert-bg)] text-status-alert"
                        }`}
                      >
                        {submitted ? "Report →" : "Resume →"}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* Filter & Search Bar */}
          {attempts.length > 0 && (
            <>
              <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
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
                              "Reviewing your bookmarked essays to spot recurring codal traps.",
                              3400
                            );
                          } else if (chip.id !== "all") {
                            react(
                              "analyzing",
                              `Filtering ${chip.label} drafts. Rewrite any below 7.5/10 to strengthen ALAC.`,
                              3600
                            );
                          }
                        }}
                        className={`min-h-[38px] rounded-[8px] border px-3 py-1 text-xs font-medium transition sm:min-h-0 ${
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
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                  />
                  <input
                    aria-label="Search essay answers or topics"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search answers or topics..."
                    className="h-11 w-full rounded-[10px] border border-border-default bg-surface pl-8 pr-3 text-base text-ink placeholder:text-ink-muted focus:border-accent-primary focus:outline-none sm:h-9 sm:text-xs"
                  />
                </div>
              </div>

              <section className="apple-card overflow-hidden">
                <div className="grid grid-cols-[1fr_auto] border-b border-border-default bg-subtle/60 px-5 py-2.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                  <span>Essay and subject</span>
                  <span>Actions and score</span>
                </div>

                {threads.length === 0 ? (
                  <EmptyState
                    title="No essays match those filters"
                    showMascot={false}
                    action={
                      <button
                        type="button"
                        onClick={() => {
                          setFilter("all");
                          setQuery("");
                        }}
                        className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-4 text-xs font-semibold sm:h-9 sm:min-h-0"
                      >
                        Clear filters
                      </button>
                    }
                  >
                    Try a different subject filter or search phrase to see your
                    saved essays.
                  </EmptyState>
                ) : (
                  <div className="divide-y divide-border-default">
                    {threads.map(({ root, rewrites }) => {
                      const q = resolveQuestion(root.questionId);
                      const score = root.evaluation?.total_score;
                      const localCheck = isLocalCheckAttempt(root);

                      return (
                        <div key={root.id} className="px-5 py-4">
                          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                            <Link
                              href={`/review/${root.id}`}
                              className="group min-w-0 flex-1"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-[6px] border border-border-default bg-subtle px-2 py-0.5 font-mono text-[10px] font-medium text-ink-secondary">
                                  {q?.subject ?? "Saved essay"}
                                </span>
                                {q?.sourceLabel && (
                                  <span className="rounded-[6px] bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                                    {q.sourceLabel}
                                  </span>
                                )}
                                {localCheck && (
                                  <span className="rounded-[6px] bg-[var(--status-caution-bg)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-status-caution">
                                    {isDemo
                                      ? "Demo local check"
                                      : "Local check (excluded)"}
                                  </span>
                                )}
                                <span className="font-mono text-[11px] text-ink-muted">
                                  {formatDate(root.createdAt)} &middot;{" "}
                                  {Math.max(
                                    1,
                                    Math.round(root.timeSpentSeconds / 60)
                                  )}
                                  m
                                </span>
                              </div>
                              <p className="mt-1.5 text-sm font-medium text-ink group-hover:text-accent-primary">
                                {q?.topic ?? root.questionId}
                              </p>
                              <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">
                                {root.answer || "Blank submission"}
                              </p>
                            </Link>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  toggleBookmark(root.id);
                                  notify(
                                    root.bookmarked
                                      ? "Bookmark removed."
                                      : "Essay bookmarked."
                                  );
                                }}
                                aria-label={
                                  root.bookmarked
                                    ? "Remove bookmark"
                                    : "Bookmark essay"
                                }
                                className={`grid h-11 w-11 place-items-center rounded-[8px] border transition sm:h-8 sm:w-8 ${
                                  root.bookmarked
                                    ? "border-accent-primary bg-accent-soft text-accent-primary"
                                    : "border-border-default bg-surface text-ink-muted hover:text-ink"
                                }`}
                              >
                                <Bookmark
                                  size={13}
                                  fill={
                                    root.bookmarked ? "currentColor" : "none"
                                  }
                                />
                              </button>

                              <Link
                                href={`/exam/${root.questionId}`}
                                title="Retake this question"
                                className="inline-flex min-h-[44px] items-center gap-1 rounded-[8px] border border-border-default bg-surface px-2.5 text-xs font-medium text-ink-secondary transition hover:border-border-strong hover:text-ink sm:h-8 sm:min-h-0"
                              >
                                <RotateCcw size={12} aria-hidden="true" />
                                Retake
                              </Link>

                              <button
                                type="button"
                                onClick={() => setPendingDelete(root)}
                                aria-label="Delete essay"
                                className="grid h-11 w-11 place-items-center rounded-[8px] border border-border-default bg-surface text-ink-muted transition hover:border-status-alert hover:text-status-alert sm:h-8 sm:w-8"
                              >
                                <Trash2 size={13} />
                              </button>

                              <Link
                                href={`/review/${root.id}`}
                                className="font-mono-tabular inline-flex min-h-[44px] items-center gap-1 rounded-[8px] border border-border-strong bg-subtle px-3 text-xs font-medium text-ink transition hover:bg-surface sm:h-8 sm:min-h-0"
                              >
                                {score !== undefined
                                  ? `${score.toFixed(1)} / 10`
                                  : "Open"}
                                <ChevronRight size={13} aria-hidden="true" />
                              </Link>
                            </div>
                          </div>

                          {/* Grouped rewrites linked through parentAttemptId */}
                          {rewrites.length > 0 && (
                            <div className="mt-3 space-y-2 border-l-2 border-border-strong pl-4">
                              {rewrites.map((rw, idx) => {
                                const rwScore = rw.evaluation?.total_score;
                                const prevScore =
                                  rw.previousScore ??
                                  (idx === 0
                                    ? root.evaluation?.total_score
                                    : rewrites[idx - 1]?.evaluation
                                        ?.total_score);
                                const delta =
                                  rwScore !== undefined &&
                                  prevScore !== undefined
                                    ? Number((rwScore - prevScore).toFixed(1))
                                    : null;
                                const rwLocalCheck = isLocalCheckAttempt(rw);

                                return (
                                  <div
                                    key={rw.id}
                                    className="flex flex-col justify-between gap-2 rounded-[8px] bg-subtle/60 px-3 py-2.5 sm:flex-row sm:items-center"
                                  >
                                    <Link
                                      href={`/review/${rw.id}`}
                                      className="group flex min-w-0 flex-1 items-start gap-2"
                                    >
                                      <CornerDownRight
                                        size={13}
                                        aria-hidden="true"
                                        className="mt-0.5 shrink-0 text-ink-muted"
                                      />
                                      <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2 text-xs">
                                          <span className="font-semibold text-ink group-hover:text-accent-primary">
                                            Rewrite {idx + 1}
                                          </span>
                                          <span className="font-mono text-[11px] text-ink-muted">
                                            {formatDate(rw.createdAt)}
                                          </span>
                                          {delta !== null && delta !== 0 && (
                                            <span
                                              className={`font-mono-tabular text-[11px] font-semibold ${
                                                delta > 0
                                                  ? "text-status-pass"
                                                  : "text-status-alert"
                                              }`}
                                            >
                                              {delta > 0
                                                ? `+${delta.toFixed(1)}`
                                                : delta.toFixed(1)}
                                            </span>
                                          )}
                                          {rwLocalCheck && (
                                            <span className="rounded-[4px] bg-[var(--status-caution-bg)] px-1.5 py-0.5 font-mono text-[10px] text-status-caution">
                                              Local check
                                            </span>
                                          )}
                                        </div>
                                        <p className="mt-0.5 line-clamp-1 text-xs text-ink-muted">
                                          {rw.answer || "Blank submission"}
                                        </p>
                                      </div>
                                    </Link>

                                    <div className="flex items-center gap-1.5 pl-5 sm:pl-0">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          toggleBookmark(rw.id);
                                          notify(
                                            rw.bookmarked
                                              ? "Bookmark removed."
                                              : "Rewrite bookmarked."
                                          );
                                        }}
                                        aria-label={
                                          rw.bookmarked
                                            ? "Remove bookmark"
                                            : "Bookmark rewrite"
                                        }
                                        className={`grid h-9 w-9 place-items-center rounded-[7px] border transition sm:h-7 sm:w-7 ${
                                          rw.bookmarked
                                            ? "border-accent-primary bg-accent-soft text-accent-primary"
                                            : "border-border-default bg-surface text-ink-muted hover:text-ink"
                                        }`}
                                      >
                                        <Bookmark
                                          size={12}
                                          fill={
                                            rw.bookmarked
                                              ? "currentColor"
                                              : "none"
                                          }
                                        />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setPendingDelete(rw)}
                                        aria-label="Delete rewrite"
                                        className="grid h-9 w-9 place-items-center rounded-[7px] border border-border-default bg-surface text-ink-muted transition hover:border-status-alert hover:text-status-alert sm:h-7 sm:w-7"
                                      >
                                        <Trash2 size={12} />
                                      </button>
                                      <Link
                                        href={`/review/${rw.id}`}
                                        className="font-mono-tabular inline-flex h-9 items-center gap-1 rounded-[7px] border border-border-default bg-surface px-2.5 text-xs font-medium text-ink transition hover:border-border-strong sm:h-7"
                                      >
                                        {rwScore !== undefined
                                          ? `${rwScore.toFixed(1)} / 10`
                                          : "Open"}
                                        <ChevronRight
                                          size={12}
                                          aria-hidden="true"
                                        />
                                      </Link>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      )}

      {/* Confirm Delete Essay Dialog */}
      <Dialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        icon={<Trash2 size={18} aria-hidden="true" />}
        title="Delete this essay"
        description="This removes the essay draft and its ALAC feedback from your history."
      >
        <p className="text-[13.5px] leading-relaxed text-ink-secondary">
          Are you sure you want to delete this essay? This action cannot be
          undone.
        </p>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={() => setPendingDelete(null)}
            className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-4 text-[13px] font-medium sm:h-10 sm:min-h-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmDelete}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] bg-[var(--danger)] px-4 text-[13px] font-semibold text-white transition hover:opacity-90 sm:h-10 sm:min-h-0"
          >
            Delete essay
          </button>
        </div>
      </Dialog>
    </PageShell>
  );
}
