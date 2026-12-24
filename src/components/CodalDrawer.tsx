"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  BookMarked,
  Check,
  Copy,
  ExternalLink,
  Lock,
  Minus,
  Plus,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { useAppFeedback } from "@/components/AppShell";
import { useMascot } from "@/components/mascot/MascotProvider";
import { PH_CODALS, searchCodals } from "@/lib/codals/ph-codals";
import { modalBackdrop, springs } from "@/lib/motion";
import { spjiBarSubjects } from "@/lib/syllabus/ph-subjects";
import type { CodalProvision, SpjiSubjectId } from "@/lib/types/domain";

export interface CodalDrawerProps {
  open: boolean;
  onClose: () => void;
  initialSubjectId?: SpjiSubjectId | "all";
  locked?: boolean;
}

const BOOKMARK_STORAGE_KEY = "jurisforge-bookmarked-codals";
const SUMMARY_PREFIX = "Summary: ";

export function isSummaryProvision(provision: Pick<CodalProvision, "content">): boolean {
  return provision.content.startsWith(SUMMARY_PREFIX);
}

export function CodalDrawer({
  open,
  onClose,
  initialSubjectId = "all",
  locked = false,
}: CodalDrawerProps) {
  const { notify } = useAppFeedback();
  const { react } = useMascot();
  const [query, setQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<
    SpjiSubjectId | "all" | "saved"
  >(initialSubjectId);
  const [selectedCode, setSelectedCode] = useState<string>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [fontSize, setFontSize] = useState<14 | 15 | 17>(15);
  const [showTakeaways, setShowTakeaways] = useState<boolean>(false);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(BOOKMARK_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setBookmarkedIds(parsed);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  useEffect(() => {
    if (open) {
      setSelectedSubject(initialSubjectId);
      setSelectedCode("all");
      setQuery("");
      if (!locked) {
        react(
          "idle",
          "Spot the requisites and exceptions. Tap me for a Quick Recit.",
          3600
        );
      }
    }
  }, [open, initialSubjectId, locked, react]);

  useEffect(() => {
    if (!open || locked || query.trim().length < 2) return;
    const id = window.setTimeout(() => {
      react(
        "analyzing",
        `Scanning codals for "${query.trim()}". Note the exact requisites.`,
        3200
      );
    }, 550);
    return () => window.clearTimeout(id);
  }, [open, locked, query, react]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const bookmarkedSet = useMemo(() => new Set(bookmarkedIds), [bookmarkedIds]);

  function toggleBookmark(id: string) {
    setBookmarkedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      try {
        localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  const subjectFiltered = useMemo(() => {
    if (selectedSubject === "saved") {
      const base = searchCodals(query, "all");
      return base.filter((c) => bookmarkedSet.has(c.id));
    }
    return searchCodals(query, selectedSubject);
  }, [query, selectedSubject, bookmarkedSet]);

  const availableCodes = useMemo(() => {
    const set = new Set<string>();
    subjectFiltered.forEach((c) => set.add(c.codeName));
    return Array.from(set);
  }, [subjectFiltered]);

  const codals = useMemo(() => {
    if (selectedCode === "all") return subjectFiltered;
    return subjectFiltered.filter((c) => c.codeName === selectedCode);
  }, [subjectFiltered, selectedCode]);

  const groupedByCode = useMemo(() => {
    const map = new Map<string, CodalProvision[]>();
    codals.forEach((item) => {
      const list = map.get(item.codeName) ?? [];
      list.push(item);
      map.set(item.codeName, list);
    });
    return Array.from(map.entries());
  }, [codals]);

  async function handleCopyCitation(item: CodalProvision) {
    const summary = isSummaryProvision(item);
    const body = summary
      ? item.content.slice(SUMMARY_PREFIX.length).trim()
      : item.content;
    const citationText = summary
      ? `${item.codeName}, ${item.articleNumber} (${item.title}) [Summary]: ${body}`
      : `${item.codeName}, ${item.articleNumber} (${item.title}): "${body}"`;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(citationText);
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = citationText;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
      }
      setCopiedId(item.id);
      notify(`Copied ${item.codeName} · ${item.articleNumber}`);
      if (!locked) {
        react(
          "passed",
          `Copied ${item.articleNumber}. Map its elements directly to the prompt facts.`,
          3000
        );
      }
      setTimeout(() => {
        setCopiedId((prev) => (prev === item.id ? null : prev));
      }, 1800);
    } catch {
      notify("Unable to access clipboard in this browser context", {
        tone: "info",
      });
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="codal-drawer-backdrop"
          variants={modalBackdrop}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={onClose}
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-sm"
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Philippine Codal Library"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={springs.sheet}
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-2xl flex-col border-l border-border-default bg-canvas shadow-2xl"
          >
            {/* Frosted Top Header */}
            <div className="apple-chrome border-b border-border-default px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-accent-soft text-accent-primary">
                    {locked ? <Lock size={16} /> : <BookMarked size={17} />}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-ink">
                        Philippine Codal Library
                      </h2>
                      <span className="rounded-full bg-subtle px-2 py-0.5 font-mono text-[10.5px] font-medium text-ink-muted">
                        {PH_CODALS.length} provisions
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-ink-secondary">
                      Philippine statutes, codes, and rules reference ·{" "}
                      <a
                        href="https://www.ecodalplus.com/ecodals"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 font-medium text-accent-primary hover:underline"
                      >
                        eCodal+ Full Library <ExternalLink size={10} />
                      </a>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!locked && (
                    <div className="hidden items-center rounded-[8px] border border-border-default bg-surface p-0.5 sm:flex">
                      <button
                        type="button"
                        onClick={() =>
                          setFontSize((s) => (s === 17 ? 15 : 14))
                        }
                        aria-label="Smaller codal font"
                        className="rounded-[5px] p-1 text-ink-secondary hover:bg-subtle hover:text-ink"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="px-1.5 font-mono text-[10.5px] text-ink-muted">
                        Aa
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFontSize((s) => (s === 14 ? 15 : 17))
                        }
                        aria-label="Larger codal font"
                        className="rounded-[5px] p-1 text-ink-secondary hover:bg-subtle hover:text-ink"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close codal drawer"
                    className="rounded-[8px] border border-border-default bg-surface p-1.5 text-ink-muted transition hover:border-border-strong hover:text-ink"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {!locked && (
                <>
                  {/* Search + Pure Law / Takeaways Toggle */}
                  <div className="mt-3.5 flex flex-wrap items-center gap-2">
                    <div className="relative flex-1">
                      <Search
                        size={14}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
                      />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search article, code, or doctrine (e.g. Art. 1544, CPRA, Rule 65)..."
                        className="h-9 w-full rounded-[10px] border border-border-default bg-surface pl-9 pr-8 text-base text-ink placeholder:text-ink-muted focus:border-accent-primary focus:outline-none sm:text-xs"
                      />
                      {query && (
                        <button
                          type="button"
                          onClick={() => setQuery("")}
                          aria-label="Clear search"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowTakeaways((v) => !v)}
                      className={`h-9 shrink-0 rounded-[10px] border px-3 text-[11.5px] font-medium transition ${
                        showTakeaways
                          ? "border-accent-primary/40 bg-accent-soft text-accent-primary"
                          : "border-border-default bg-surface text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {showTakeaways ? "Notes: On" : "Pure Law"}
                    </button>
                  </div>

                  {/* Subject Filter Pills */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSubject("all");
                        setSelectedCode("all");
                      }}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                        selectedSubject === "all"
                          ? "bg-accent-primary text-white"
                          : "bg-surface text-ink-secondary hover:text-ink"
                      }`}
                    >
                      All Codes
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSubject("saved");
                        setSelectedCode("all");
                      }}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                        selectedSubject === "saved"
                          ? "bg-accent-primary text-white"
                          : "bg-surface text-ink-secondary hover:text-ink"
                      }`}
                    >
                      <Bookmark size={10} />
                      Saved ({bookmarkedIds.length})
                    </button>
                    {spjiBarSubjects.map((subject) => {
                      const active = selectedSubject === subject.id;
                      return (
                        <button
                          key={subject.id}
                          type="button"
                          onClick={() => {
                            setSelectedSubject(subject.id);
                            setSelectedCode("all");
                          }}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                            active
                              ? "bg-accent-primary text-white"
                              : "bg-surface text-ink-secondary hover:text-ink"
                          }`}
                        >
                          {subject.shortTitle}
                        </button>
                      );
                    })}
                  </div>

                  {/* Specific Code / Book Sub-filter */}
                  {availableCodes.length > 1 && (
                    <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                      <button
                        type="button"
                        onClick={() => setSelectedCode("all")}
                        className={`shrink-0 rounded-[7px] border px-2 py-0.5 font-mono text-[10.5px] transition ${
                          selectedCode === "all"
                            ? "border-accent-primary/40 bg-accent-soft font-semibold text-accent-primary"
                            : "border-border-default bg-subtle text-ink-muted hover:text-ink"
                        }`}
                      >
                        All Books ({availableCodes.length})
                      </button>
                      {availableCodes.map((codeName) => (
                        <button
                          key={codeName}
                          type="button"
                          onClick={() => setSelectedCode(codeName)}
                          className={`shrink-0 rounded-[7px] border px-2 py-0.5 font-mono text-[10.5px] transition ${
                            selectedCode === codeName
                              ? "border-accent-primary/40 bg-accent-soft font-semibold text-accent-primary"
                              : "border-border-default bg-subtle text-ink-muted hover:text-ink"
                          }`}
                        >
                          {codeName}
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5">
              {locked ? (
                <div className="apple-card flex flex-col items-center justify-center p-8 text-center">
                  <div className="grid h-12 w-12 place-items-center rounded-[12px] bg-[var(--status-caution-bg)] text-status-caution">
                    <ShieldAlert size={22} />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-ink">
                    Codals locked in strict Bar mode
                  </h3>
                  <p className="mt-2 max-w-sm text-xs leading-relaxed text-ink-secondary">
                    Supreme Court Examplify simulations enforce closed-book
                    conditions. Switch to{" "}
                    <strong className="text-ink">Practice Mode</strong> in the
                    exam header to unlock the Philippine Codal Library.
                  </p>
                </div>
              ) : groupedByCode.length === 0 ? (
                <div className="apple-card p-8 text-center">
                  <p className="text-sm font-semibold text-ink">
                    No matching codal provisions
                  </p>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {selectedSubject === "saved"
                      ? "Bookmark any provision with the ribbon icon to build your quick-review codal shelf."
                      : "Try another article number, statute name, or browse full books on eCodal+."}
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {groupedByCode.map(([codeName, items]) => (
                    <section key={codeName} className="space-y-3">
                      <div className="flex items-center justify-between border-b border-border-default pb-1.5">
                        <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-secondary">
                          {codeName}
                        </h3>
                        <span className="font-mono text-[11px] text-ink-muted">
                          {items.length}{" "}
                          {items.length === 1 ? "article" : "articles"}
                        </span>
                      </div>

                      {items.map((item) => {
                        const isBookmarked = bookmarkedSet.has(item.id);
                        const isCopied = copiedId === item.id;
                        const summary = isSummaryProvision(item);
                        const displayBody = summary
                          ? item.content.slice(SUMMARY_PREFIX.length).trim()
                          : item.content;

                        return (
                          <article
                            key={item.id}
                            className="apple-card p-4 sm:p-5"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-[11px] font-semibold text-accent-primary">
                                    {item.articleNumber}
                                  </span>
                                  {summary && (
                                    <span className="rounded-full border border-[var(--status-caution)]/30 bg-[var(--status-caution-bg)] px-2 py-0.5 text-[10px] font-semibold text-status-caution">
                                      Summary
                                    </span>
                                  )}
                                </div>
                                <h4 className="mt-0.5 text-[14.5px] font-semibold leading-snug text-ink">
                                  {item.title}
                                </h4>
                              </div>

                              <div className="flex shrink-0 items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => toggleBookmark(item.id)}
                                  aria-label={
                                    isBookmarked
                                      ? "Remove codal bookmark"
                                      : "Bookmark codal provision"
                                  }
                                  title={
                                    isBookmarked
                                      ? "Saved to bookmarks"
                                      : "Save provision"
                                  }
                                  className={`rounded-[7px] border p-1.5 transition active:scale-[0.95] ${
                                    isBookmarked
                                      ? "border-accent-primary/40 bg-accent-soft text-accent-primary"
                                      : "border-border-default bg-surface text-ink-muted hover:text-ink"
                                  }`}
                                >
                                  <Bookmark
                                    size={13}
                                    fill={isBookmarked ? "currentColor" : "none"}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCopyCitation(item)}
                                  className="apple-btn-secondary inline-flex h-7 items-center gap-1 px-2.5 text-[11px] font-medium text-ink"
                                >
                                  {isCopied ? (
                                    <>
                                      <Check
                                        size={12}
                                        className="text-status-pass"
                                      />
                                      Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy size={12} />
                                      Copy
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>

                            {summary ? (
                              <div className="mt-3 rounded-[9px] border border-border-default bg-subtle px-3.5 py-2.5">
                                <p className="text-[11px] font-medium text-ink-muted">
                                  Provision summary, not verbatim statutory text.
                                </p>
                                <p
                                  style={{ fontSize: `${fontSize}px` }}
                                  className="mt-1.5 whitespace-pre-wrap leading-[1.7] text-ink"
                                >
                                  {displayBody}
                                </p>
                              </div>
                            ) : (
                              <p
                                style={{ fontSize: `${fontSize}px` }}
                                className="serif mt-3 whitespace-pre-wrap leading-[1.78] text-ink"
                              >
                                {displayBody}
                              </p>
                            )}

                            {showTakeaways && item.keyTakeaway && (
                              <div className="mt-3 rounded-[9px] border border-border-default bg-subtle px-3.5 py-2.5 text-xs leading-relaxed text-ink-secondary">
                                <strong className="font-semibold text-ink">
                                  Bar Note:{" "}
                                </strong>
                                {item.keyTakeaway}
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </section>
                  ))}
                </div>
              )}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
