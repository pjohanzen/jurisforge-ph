"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, FileText, Search, X } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import { ApiError, api } from "@/lib/api/client";
import type { QuestionSummary } from "@/lib/contracts/api";
import {
  filterVisibleQuestions,
  sensitiveContentNote,
} from "@/lib/corpus/content-flags";
import { spjiBarSubjects } from "@/lib/syllabus/ph-subjects";
import type { SpjiSubjectId } from "@/lib/types/domain";

const PAGE_SIZE = 12;

interface FilterState {
  subject: SpjiSubjectId | "";
  year: number | null;
  q: string;
  page: number;
}

const VALID_SUBJECTS = new Set<string>(spjiBarSubjects.map((s) => s.id));

function readFiltersFromUrl(): FilterState {
  if (typeof window === "undefined") {
    return { subject: "", year: null, q: "", page: 1 };
  }
  const params = new URLSearchParams(window.location.search);
  const rawSubject = params.get("subject") ?? "";
  const subject = VALID_SUBJECTS.has(rawSubject)
    ? (rawSubject as SpjiSubjectId)
    : "";
  const rawYear = Number(params.get("year"));
  const year =
    Number.isInteger(rawYear) && rawYear >= 1990 && rawYear <= 2100
      ? rawYear
      : null;
  const q = params.get("q") ?? "";
  const rawPage = Number(params.get("page"));
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  return { subject, year, q, page };
}

function writeFiltersToUrl(filters: FilterState) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);

  if (filters.subject) params.set("subject", filters.subject);
  else params.delete("subject");

  if (filters.year !== null) params.set("year", String(filters.year));
  else params.delete("year");

  if (filters.q.trim()) params.set("q", filters.q.trim());
  else params.delete("q");

  if (filters.page > 1) params.set("page", String(filters.page));
  else params.delete("page");

  const nextSearch = params.toString();
  if (nextSearch === window.location.search.replace(/^\?/, "")) return;
  const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
  window.history.replaceState(null, "", nextUrl);
}

export function PastBarQuestionsBrowser({
  onSwitchToOriginals,
}: {
  onSwitchToOriginals?: () => void;
}) {
  const [filters, setFilters] = useState<FilterState>({
    subject: "",
    year: null,
    q: "",
    page: 1,
  });
  const [searchInput, setSearchInput] = useState("");
  const [urlInitialized, setUrlInitialized] = useState(false);

  const [questions, setQuestions] = useState<QuestionSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [years, setYears] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const initial = readFiltersFromUrl();
    setFilters(initial);
    setSearchInput(initial.q);
    setUrlInitialized(true);

    function onPopState() {
      const next = readFiltersFromUrl();
      setFilters(next);
      setSearchInput(next.q);
    }
    window.addEventListener("popstate", onPopState);
    return () => {
      mountedRef.current = false;
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  // Debounce search input into filters.q
  useEffect(() => {
    if (!urlInitialized) return;
    if (searchInput === filters.q) return;
    const id = window.setTimeout(() => {
      setFilters((prev) => ({ ...prev, q: searchInput, page: 1 }));
    }, 260);
    return () => window.clearTimeout(id);
  }, [searchInput, filters.q, urlInitialized]);

  // Next.js watches replaceState, so the URL is written after render, never inside a state updater.
  useEffect(() => {
    if (urlInitialized) writeFiltersToUrl(filters);
  }, [filters, urlInitialized]);

  useEffect(() => {
    if (!urlInitialized) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    const offset = (filters.page - 1) * PAGE_SIZE;
    api
      .questions(
        {
          source: "SC_BAR",
          subject: filters.subject || undefined,
          year: filters.year ?? undefined,
          q: filters.q.trim() || undefined,
          limit: PAGE_SIZE,
          offset,
        },
        controller.signal
      )
      .then((res) => {
        if (!mountedRef.current) return;
        const visible = filterVisibleQuestions(res.questions);
        const visibleTotal = Math.max(0, res.total - (res.questions.length - visible.length));
        const lastPage = Math.max(1, Math.ceil(visibleTotal / PAGE_SIZE));
        if (filters.page > lastPage) {
          // An old link can point past the end of the list.
          setFilters((prev) => ({ ...prev, page: lastPage }));
          return;
        }
        setQuestions(visible);
        setTotal(visibleTotal);
        setYears(res.years);
        setLoading(false);
      })
      .catch((cause) => {
        if (cause instanceof DOMException && cause.name === "AbortError") {
          return;
        }
        if (!mountedRef.current) return;
        const apiErr =
          cause instanceof ApiError
            ? cause
            : new ApiError({
                code: "internal",
                message: "Could not load past Bar questions. Please try again.",
                status: 0,
                retryable: true,
              });
        setError(apiErr);
        setLoading(false);
      });

    return () => controller.abort();
  }, [filters, urlInitialized, reloadNonce]);

  const hasActiveFilters = Boolean(
    filters.subject || filters.year !== null || filters.q.trim()
  );

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rangeStart = total === 0 ? 0 : (filters.page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(total, filters.page * PAGE_SIZE);

  function clearAllFilters() {
    setSearchInput("");
    setFilters(() => ({ subject: "", year: null, q: "", page: 1 }));
  }

  return (
    <section aria-labelledby="past-bar-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2
            id="past-bar-heading"
            className="text-[16px] font-semibold tracking-[-0.015em] text-ink"
          >
            Past Bar questions
          </h2>
          <p className="mt-0.5 text-[12.5px] text-ink-secondary">
            Supreme Court Bar examination questionnaires. Open any item to write
            a timed ALAC essay.
          </p>
        </div>
        {!loading && !error && (
          <span className="font-mono-tabular text-xs font-medium text-ink-muted">
            {total} {total === 1 ? "question" : "questions"}
          </span>
        )}
      </div>

      {/* Filter bar */}
      <div className="apple-card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-4">
            <label
              htmlFor="past-bar-subject"
              className="block text-[12px] font-medium text-ink-secondary"
            >
              Subject
            </label>
            <select
              id="past-bar-subject"
              value={filters.subject}
              onChange={(e) => {
                const val = e.target.value as SpjiSubjectId | "";
                setFilters((prev) => ({
                  ...prev,
                  subject: val,
                  page: 1,
                }));
              }}
              className="mt-1 h-11 w-full rounded-[10px] border border-border-default bg-subtle px-3 text-base text-ink focus:border-accent-primary focus:bg-surface focus:outline-none sm:h-9 sm:text-[13px]"
            >
              <option value="">All SPJI subjects</option>
              {spjiBarSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.shortTitle} ({s.weight}%)
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="past-bar-year"
              className="block text-[12px] font-medium text-ink-secondary"
            >
              Bar year
            </label>
            <select
              id="past-bar-year"
              value={filters.year ?? ""}
              onChange={(e) => {
                const val = e.target.value ? Number(e.target.value) : null;
                setFilters((prev) => ({
                  ...prev,
                  year: val,
                  page: 1,
                }));
              }}
              className="mt-1 h-11 w-full rounded-[10px] border border-border-default bg-subtle px-3 text-base text-ink focus:border-accent-primary focus:bg-surface focus:outline-none sm:h-9 sm:text-[13px]"
            >
              <option value="">All years</option>
              {years.map((yr) => (
                <option key={yr} value={yr}>
                  {yr} Bar
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-5">
            <label
              htmlFor="past-bar-search"
              className="block text-[12px] font-medium text-ink-secondary"
            >
              Search prompt or topic
            </label>
            <div className="relative mt-1">
              <Search
                size={14}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <input
                id="past-bar-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search doctrines, facts, or statutes..."
                className="h-11 w-full rounded-[10px] border border-border-default bg-subtle pl-8 pr-8 text-base text-ink placeholder:text-ink-muted focus:border-accent-primary focus:bg-surface focus:outline-none sm:h-9 sm:text-[13px]"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setFilters((prev) => ({ ...prev, q: "", page: 1 }));
                  }}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-ink-muted hover:text-ink"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Results list */}
      <div className="apple-card overflow-hidden">
        {loading ? (
          <SkeletonGroup
            label="Loading past Bar questions"
            className="divide-y divide-border-default"
          >
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="space-y-2 px-5 py-4">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3.5 w-full max-w-2xl" />
              </div>
            ))}
          </SkeletonGroup>
        ) : error ? (
          <div className="p-5">
            <Notice
              tone="error"
              onRetry={
                error.retryable
                  ? () => setReloadNonce((n) => n + 1)
                  : undefined
              }
            >
              {error.message}
            </Notice>
          </div>
        ) : questions.length === 0 ? (
          <EmptyState
            title={
              hasActiveFilters
                ? "No past Bar questions match those filters"
                : "No past Bar questions available yet"
            }
            showMascot={false}
            action={
              hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-4 text-xs font-semibold sm:h-9 sm:min-h-0"
                >
                  Clear filters
                </button>
              ) : onSwitchToOriginals ? (
                <button
                  type="button"
                  onClick={onSwitchToOriginals}
                  className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center px-4 text-xs font-semibold sm:h-9 sm:min-h-0"
                >
                  Browse original practice problems
                </button>
              ) : undefined
            }
          >
            {hasActiveFilters
              ? "Try a different subject, year, or search term to see matching Supreme Court Bar questions."
              : "Past Supreme Court Bar questionnaires will appear here once imported. You can practice with our original practice problems in the meantime."}
          </EmptyState>
        ) : (
          <>
            <div className="divide-y divide-border-default">
              {questions.map((item) => {
                const contentNote = sensitiveContentNote(item.id);
                return (
                  <Link
                    key={item.id}
                    href={`/exam/${item.id}`}
                    className="group flex items-start justify-between gap-4 px-5 py-4 transition-colors hover:bg-subtle"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-ink group-hover:text-accent-primary">
                          <FileText
                            size={14}
                            aria-hidden="true"
                            className="shrink-0 text-accent-primary"
                          />
                          {item.sourceLabel}
                        </span>
                        {item.topic && item.topic !== item.sourceLabel && (
                          <span className="rounded-[6px] bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                            {item.topic}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-ink-secondary">
                        {item.preview}
                      </p>
                      {contentNote && (
                        <p className="mt-1 text-[12px] leading-relaxed text-ink-muted">
                          {contentNote}
                        </p>
                      )}
                    </div>
                    <ChevronRight
                      size={16}
                      aria-hidden="true"
                      className="mt-1 shrink-0 text-ink-muted transition-transform duration-200 ease-apple group-hover:translate-x-0.5 group-hover:text-ink"
                    />
                  </Link>
                );
              })}
            </div>

            {total > PAGE_SIZE && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-default bg-subtle/40 px-5 py-3">
                <p className="font-mono-tabular text-xs text-ink-secondary">
                  Showing {rangeStart} to {rangeEnd} of {total}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={filters.page <= 1}
                    onClick={() =>
                      setFilters((prev) => ({
                        ...prev,
                        page: Math.max(1, prev.page - 1),
                      }))
                    }
                    className="apple-btn-secondary inline-flex min-h-[44px] items-center gap-1 px-3 text-xs font-medium disabled:opacity-50 sm:min-h-[34px]"
                  >
                    <ChevronLeft size={13} aria-hidden="true" />
                    Previous
                  </button>
                  <span className="font-mono-tabular px-1 text-xs text-ink-secondary">
                    Page {filters.page} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={filters.page >= totalPages}
                    onClick={() =>
                      setFilters((prev) => ({
                        ...prev,
                        page: Math.min(totalPages, prev.page + 1),
                      }))
                    }
                    className="apple-btn-secondary inline-flex min-h-[44px] items-center gap-1 px-3 text-xs font-medium disabled:opacity-50 sm:min-h-[34px]"
                  >
                    Next
                    <ChevronRight size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
