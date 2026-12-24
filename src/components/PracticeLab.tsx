"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  FolderOpen,
  Layers,
  Loader2,
  RotateCcw,
  Trash2,
  XCircle,
} from "lucide-react";
import { useAppFeedback } from "@/components/AppShell";
import { useUpgrade } from "@/components/billing/UpgradeProvider";
import { CodalCat } from "@/components/mascot/CodalCat";
import { useMascot } from "@/components/mascot/MascotProvider";
import { useSession } from "@/components/session/SessionProvider";
import {
  ALL_LAW_SUBJECTS,
  GENERATING_STATUS_LINES,
  LAW_SUBJECT_GROUPS,
  QUICK_FILL_CHIPS,
  inferSubjectBucket,
} from "@/components/study/practice-lab-data";
import {
  buildPracticeLabExamQuestion,
  consumeLegacyPracticeLabPacks,
  emptyStudyPackProgress,
} from "@/components/study/study-helpers";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { PageShell } from "@/components/ui/PageShell";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import { fadeUpItem, springs, staggerContainer, tapScale } from "@/lib/motion";
import { ApiError, api } from "@/lib/api/client";
import { useStudyStore } from "@/lib/store";
import type { StudyPack, StudyPackProgress, StudyPackQuestion } from "@/lib/types/domain";

type WorkspaceTab = "doctrines" | "flashcards" | "questions";

function PracticeLabSkeleton() {
  return (
    <SkeletonGroup label="Loading Practice Lab" className="space-y-6">
      <div className="apple-card space-y-4 p-5">
        <div className="grid gap-3 sm:grid-cols-12">
          <Skeleton className="h-10 sm:col-span-5" />
          <Skeleton className="h-10 sm:col-span-3" />
          <Skeleton className="h-10 sm:col-span-4" />
        </div>
        <Skeleton className="h-16 w-full" />
        <div className="flex gap-2">
          <Skeleton className="h-7 w-40 rounded-full" />
          <Skeleton className="h-7 w-48 rounded-full" />
        </div>
      </div>
      <div className="apple-card space-y-4 p-6">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    </SkeletonGroup>
  );
}

export function PracticeLab() {
  const router = useRouter();
  const { notify } = useAppFeedback();
  const { openUpgrade } = useUpgrade();
  const {
    status: sessionStatus,
    error: sessionError,
    refresh: refreshSession,
    setUsage,
  } = useSession();

  const {
    setMascotState,
    react,
    setInlineVisible,
    addEnergy,
    showCompanion,
    hydrated: mascotHydrated,
  } = useMascot();
  const showCat = !mascotHydrated || showCompanion;

  const hasHydrated = useStudyStore((s) => s.hasHydrated);
  const profile = useStudyStore((s) => s.profile);
  const packs = useStudyStore((s) => s.packs);
  const savePack = useStudyStore((s) => s.savePack);
  const updatePackProgress = useStudyStore((s) => s.updatePackProgress);
  const deletePack = useStudyStore((s) => s.deletePack);
  const addCustomQuestion = useStudyStore((s) => s.addCustomQuestion);

  const [subject, setSubject] = useState<string>("Obligations and Contracts");
  const [subjectMenuOpen, setSubjectMenuOpen] = useState(false);
  const subjectBoxRef = useRef<HTMLDivElement>(null);
  const coverageInputRef = useRef<HTMLTextAreaElement>(null);

  const [coverage, setCoverage] = useState("");
  const [questionCount, setQuestionCount] = useState<number>(3);
  const [generating, setGenerating] = useState(false);
  const [genStatusIndex, setGenStatusIndex] = useState(0);
  const [genError, setGenError] = useState<ApiError | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const celebratedDoctrinesRef = useRef<string | null>(null);
  const celebratedFlashcardsRef = useRef<string | null>(null);
  const importedLegacyRef = useRef(false);

  const [activePackId, setActivePackId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("doctrines");
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<StudyPack | null>(null);

  // Tab 1: Doctrines & Recall state
  const [doctrineMode, setDoctrineMode] = useState<"study" | "test">("study");
  const [revealedDoctrineIds, setRevealedDoctrineIds] = useState<
    Record<string, boolean>
  >({});
  const [missedByPack, setMissedByPack] = useState<Record<string, string[]>>(
    {}
  );
  const [prioritizeMissed, setPrioritizeMissed] = useState(false);

  // Tab 2: Flashcards session state
  const [cardQueue, setCardQueue] = useState<string[]>([]);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [sessionDoneCount, setSessionDoneCount] = useState(0);

  // Tab 3: Practice Questions collapsible outlines
  const [openOutlineIds, setOpenOutlineIds] = useState<Record<string, boolean>>(
    {}
  );

  // One-time migration of legacy localStorage study packs into the store
  useEffect(() => {
    if (!hasHydrated || importedLegacyRef.current) return;
    importedLegacyRef.current = true;
    const legacyPacks = consumeLegacyPracticeLabPacks();
    if (legacyPacks.length === 0) return;

    const existingIds = new Set(packs.map((p) => p.id));
    for (let i = legacyPacks.length - 1; i >= 0; i -= 1) {
      const legacy = legacyPacks[i];
      if (!existingIds.has(legacy.id)) {
        savePack(legacy);
      }
    }
    setActivePackId((curr) => curr ?? legacyPacks[0]?.id ?? null);
  }, [hasHydrated, packs, savePack]);

  const activePack = useMemo(
    () => packs.find((p) => p.id === activePackId) ?? packs[0] ?? null,
    [packs, activePackId]
  );

  const activeProgress: StudyPackProgress = useMemo(() => {
    if (!activePack?.progress) return emptyStudyPackProgress();
    return {
      masteredDoctrineIds: activePack.progress.masteredDoctrineIds ?? [],
      flashcardRatings: activePack.progress.flashcardRatings ?? {},
      completedQuestionIds: activePack.progress.completedQuestionIds ?? [],
    };
  }, [activePack]);

  const activeMissedIds = useMemo(
    () => (activePack ? missedByPack[activePack.id] ?? [] : []),
    [activePack, missedByPack]
  );

  // Reset per-pack interactive states when switching active pack
  const activePackKey = activePack?.id ?? null;
  useEffect(() => {
    if (!activePack) {
      setCardQueue([]);
      setCardFlipped(false);
      setSessionDoneCount(0);
      return;
    }
    setCardQueue(activePack.flashcards.map((c) => c.id));
    setCardFlipped(false);
    setSessionDoneCount(0);
    setRevealedDoctrineIds({});
    setOpenOutlineIds({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePackKey]);

  const currentCard = useMemo(() => {
    if (!activePack || cardQueue.length === 0) return null;
    return activePack.flashcards.find((c) => c.id === cardQueue[0]) ?? null;
  }, [activePack, cardQueue]);

  const handleRateCard = useCallback(
    (rating: "again" | "hard" | "got_it") => {
      if (!activePack || !currentCard) return;
      const currentId = currentCard.id;

      setCardQueue((prev) => {
        const rest = prev.slice(1);
        if (rating === "got_it") {
          return rest;
        }
        if (rating === "again") {
          const insertAt = Math.min(2, rest.length);
          return [
            ...rest.slice(0, insertAt),
            currentId,
            ...rest.slice(insertAt),
          ];
        }
        return [...rest, currentId];
      });
      setCardFlipped(false);

      const storedRating: StudyPackProgress["flashcardRatings"][string] =
        rating === "got_it" ? "good" : rating;

      const nextProgress: StudyPackProgress = {
        ...activeProgress,
        flashcardRatings: {
          ...activeProgress.flashcardRatings,
          [currentId]: storedRating,
        },
      };
      updatePackProgress(activePack.id, nextProgress);

      if (rating === "got_it") {
        setSessionDoneCount((c) => c + 1);
        addEnergy(1, false);
        react(
          "passed",
          "Sharp recall. One card closer to clearing the deck.",
          2800
        );
      } else if (rating === "again") {
        react(
          "analyzing",
          "Re-queued soon. Focus on the codal requisites on the next pass.",
          3000
        );
      }
    },
    [activePack, activeProgress, currentCard, updatePackProgress, addEnergy, react]
  );

  // Flashcard keyboard shortcuts (Space, 1, 2, 3) — ignored in form fields
  useEffect(() => {
    if (activeTab !== "flashcards" || !currentCard) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      // Space on a focused button or link must keep doing what that control does.
      if (e.code === "Space" && target?.closest("button, a, [role='dialog']")) return;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        setCardFlipped((f) => !f);
      } else if (e.key === "1") {
        e.preventDefault();
        handleRateCard("again");
      } else if (e.key === "2") {
        e.preventDefault();
        handleRateCard("hard");
      } else if (e.key === "3") {
        e.preventDefault();
        handleRateCard("got_it");
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, currentCard, handleRateCard]);

  async function submitGeneratePack() {
    const cleanSubject = subject.trim();
    const trimmed = coverage.trim();
    if (cleanSubject.length < 2) {
      setValidationError("Enter or choose a law subject first.");
      return;
    }
    if (trimmed.length < 3) {
      setValidationError(
        "Enter your topic coverage or choose a quick-fill chip below."
      );
      return;
    }

    setGenerating(true);
    setValidationError(null);
    setGenError(null);

    try {
      const response = await api.generateStudyPack({
        subject: cleanSubject,
        coverage: trimmed,
        questionCount,
      });

      setUsage(response.usage);
      savePack(response.pack);
      setActivePackId(response.pack.id);
      setActiveTab("doctrines");
      setDoctrineMode("study");
      notify(
        `Study pack created: ${response.pack.doctrines.length} doctrines, ${response.pack.flashcards.length} flashcards, ${response.pack.practiceQuestions.length} questions.`
      );
    } catch (cause) {
      const apiErr =
        cause instanceof ApiError
          ? cause
          : new ApiError({
              code: "internal",
              message:
                "Could not build your study pack right now. Your coverage text is still here.",
              status: 0,
              retryable: true,
            });
      setGenError(apiErr);
      if (apiErr.code === "quota_exceeded") {
        openUpgrade(apiErr);
      }
    } finally {
      setGenerating(false);
    }
  }

  function handleGeneratePack(e: React.FormEvent) {
    e.preventDefault();
    if (generating) return;
    void submitGeneratePack();
  }

  function handleDeletePack(packId: string) {
    const remaining = packs.filter((p) => p.id !== packId);
    deletePack(packId);
    if (activePack?.id === packId) {
      setActivePackId(remaining[0]?.id ?? null);
    }
    notify("Study pack removed.", { tone: "info" });
  }

  function setDoctrineMark(
    doctrineId: string,
    status: "remembered" | "missed"
  ) {
    if (!activePack) return;
    const masteredSet = new Set(activeProgress.masteredDoctrineIds);
    if (status === "remembered") {
      masteredSet.add(doctrineId);
      setMissedByPack((prev) => ({
        ...prev,
        [activePack.id]: (prev[activePack.id] ?? []).filter(
          (id) => id !== doctrineId
        ),
      }));
      addEnergy(1, false);
      react("passed", "Locked in. Strong doctrinal recall.", 3000);
    } else {
      masteredSet.delete(doctrineId);
      setMissedByPack((prev) => {
        const list = prev[activePack.id] ?? [];
        if (list.includes(doctrineId)) return prev;
        return { ...prev, [activePack.id]: [...list, doctrineId] };
      });
      react("analyzing", "Flagged for review. Re-test this one next.", 3600);
    }

    updatePackProgress(activePack.id, {
      ...activeProgress,
      masteredDoctrineIds: Array.from(masteredSet),
    });
  }

  function handleOpenInExamRoom(q: StudyPackQuestion) {
    if (!activePack) return;
    const examQuestion = buildPracticeLabExamQuestion(
      activePack,
      q,
      profile.timerMinutes
    );
    addCustomQuestion(examQuestion);

    if (!activeProgress.completedQuestionIds.includes(q.id)) {
      updatePackProgress(activePack.id, {
        ...activeProgress,
        completedQuestionIds: [...activeProgress.completedQuestionIds, q.id],
      });
    }

    router.push(`/exam/${examQuestion.id}`);
  }

  const orderedDoctrines = useMemo(() => {
    if (!activePack) return [];
    if (!prioritizeMissed) return activePack.doctrines;
    const masteredSet = new Set(activeProgress.masteredDoctrineIds);
    const missedSet = new Set(activeMissedIds);
    return [...activePack.doctrines].sort((a, b) => {
      const rank = (id: string) =>
        missedSet.has(id) ? 0 : !masteredSet.has(id) ? 1 : 2;
      return rank(a.id) - rank(b.id);
    });
  }, [
    activePack,
    activeProgress.masteredDoctrineIds,
    activeMissedIds,
    prioritizeMissed,
  ]);

  const masteredDoctrineCount = useMemo(() => {
    if (!activePack) return 0;
    const masteredSet = new Set(activeProgress.masteredDoctrineIds);
    return activePack.doctrines.filter((d) => masteredSet.has(d.id)).length;
  }, [activePack, activeProgress.masteredDoctrineIds]);

  const missedDoctrineCount = activeMissedIds.length;

  useEffect(() => {
    if (!generating) return;
    let line = 0;
    setGenStatusIndex(line);
    setMascotState("generating", { message: GENERATING_STATUS_LINES[line] });
    const id = window.setInterval(() => {
      line = (line + 1) % GENERATING_STATUS_LINES.length;
      setGenStatusIndex(line);
      setMascotState("generating", { message: GENERATING_STATUS_LINES[line] });
    }, 1500);
    return () => {
      window.clearInterval(id);
      setMascotState(null);
    };
  }, [generating, setMascotState]);

  const allDoctrinesMastered = Boolean(
    activePack &&
      doctrineMode === "test" &&
      activePack.doctrines.length > 0 &&
      masteredDoctrineCount === activePack.doctrines.length
  );

  const hasInlinePracticeCat = Boolean(
    showCat &&
      (generating ||
        !activePack ||
        (activeTab === "flashcards" && !currentCard) ||
        (activeTab === "doctrines" && allDoctrinesMastered))
  );

  useEffect(() => {
    setInlineVisible("practice-lab-inline", hasInlinePracticeCat);
    return () => setInlineVisible("practice-lab-inline", false);
  }, [hasInlinePracticeCat, setInlineVisible]);

  useEffect(() => {
    if (!activePack || !allDoctrinesMastered) return;
    if (celebratedDoctrinesRef.current === activePack.id) return;
    celebratedDoctrinesRef.current = activePack.id;
    setMascotState("passed", {
      message: `All ${activePack.doctrines.length} doctrines mastered.`,
      durationMs: 4500,
    });
  }, [activePack, allDoctrinesMastered, setMascotState]);

  useEffect(() => {
    if (
      !activePack ||
      activeTab !== "flashcards" ||
      activePack.flashcards.length === 0 ||
      cardQueue.length > 0
    ) {
      return;
    }
    const key = `${activePack.id}:${sessionDoneCount}`;
    if (celebratedFlashcardsRef.current === key) return;
    celebratedFlashcardsRef.current = key;
    setMascotState("passed", {
      message: "Deck cleared. Solid doctrinal recall.",
      durationMs: 4500,
    });
  }, [
    activePack,
    activeTab,
    cardQueue.length,
    sessionDoneCount,
    setMascotState,
  ]);

  useEffect(() => {
    if (!subjectMenuOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (
        subjectBoxRef.current &&
        !subjectBoxRef.current.contains(e.target as Node)
      ) {
        setSubjectMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSubjectMenuOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [subjectMenuOpen]);

  const filteredSubjectGroups = useMemo(() => {
    const q = subject.trim().toLowerCase();
    if (!q || ALL_LAW_SUBJECTS.some((s) => s.toLowerCase() === q)) {
      return LAW_SUBJECT_GROUPS;
    }
    return LAW_SUBJECT_GROUPS.map((group) => ({
      ...group,
      subjects: group.subjects.filter(
        (s) =>
          s.toLowerCase().includes(q) || group.label.toLowerCase().includes(q)
      ),
    })).filter((group) => group.subjects.length > 0);
  }, [subject]);

  const isExactCustomSubject = useMemo(() => {
    const q = subject.trim();
    if (!q) return false;
    return !ALL_LAW_SUBJECTS.some((s) => s.toLowerCase() === q.toLowerCase());
  }, [subject]);

  const quickChips = QUICK_FILL_CHIPS[inferSubjectBucket(subject)];
  const isLoading = sessionStatus === "loading" || !hasHydrated;

  return (
    <PageShell
      eyebrow="Active recall studio"
      title="Practice Lab"
      description="Turn your syllabus or recit coverage into doctrines, active-recall flashcards, and practice essay drills."
      actions={
        packs.length > 0 ? (
          <button
            type="button"
            onClick={() => setSavedDrawerOpen((v) => !v)}
            className="apple-btn-secondary inline-flex min-h-[44px] shrink-0 items-center gap-2 px-3.5 text-xs font-medium text-ink sm:h-9 sm:min-h-0"
          >
            <FolderOpen
              size={14}
              aria-hidden="true"
              className="text-accent-primary"
            />
            Saved packs ({packs.length})
            {savedDrawerOpen ? (
              <ChevronUp size={13} aria-hidden="true" />
            ) : (
              <ChevronDown size={13} aria-hidden="true" />
            )}
          </button>
        ) : undefined
      }
    >
      {isLoading ? (
        <PracticeLabSkeleton />
      ) : sessionStatus === "error" && sessionError ? (
        <Notice
          tone="error"
          title="Could not load Practice Lab"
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
          {/* Collapsible Saved Packs Switcher */}
          <AnimatePresence initial={false}>
            {savedDrawerOpen && packs.length > 0 && (
              <motion.section
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={springs.smooth}
                className="overflow-hidden"
              >
                <div className="apple-card divide-y divide-border-default">
                  {packs.map((pack) => {
                    const isActive = activePack?.id === pack.id;
                    const prog = pack.progress ?? emptyStudyPackProgress();
                    const docDone = prog.masteredDoctrineIds.length;
                    const cardsMastered = Object.values(
                      prog.flashcardRatings
                    ).filter((r) => r === "good" || r === "easy").length;
                    return (
                      <div
                        key={pack.id}
                        className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                          isActive ? "bg-accent-soft/50" : "hover:bg-subtle/60"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActivePackId(pack.id);
                            setSavedDrawerOpen(false);
                          }}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[13px] font-semibold text-ink">
                              {pack.subject}
                            </span>
                            {pack.source === "local_demo" && (
                              <span className="rounded-[4px] bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-ink-secondary">
                                Demo pack
                              </span>
                            )}
                            <span className="font-mono text-[11px] text-ink-muted">
                              {docDone}/{pack.doctrines.length} doctrines
                              &middot; {cardsMastered}/{pack.flashcards.length}{" "}
                              cards
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-ink-secondary">
                            {pack.coverage}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPendingDelete(pack)}
                          aria-label={`Delete ${pack.subject} study pack`}
                          className="grid h-10 w-10 place-items-center rounded-[7px] text-ink-muted transition hover:bg-[var(--status-alert-bg)] hover:text-status-alert sm:h-8 sm:w-8"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* Compact Coverage Bar */}
          <motion.form
            variants={fadeUpItem}
            onSubmit={handleGeneratePack}
            className="apple-card p-5"
          >
            <div className="grid gap-3 sm:grid-cols-12">
              <div ref={subjectBoxRef} className="relative sm:col-span-5">
                <label
                  htmlFor="practice-lab-subject"
                  className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted"
                >
                  Law subject
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="practice-lab-subject"
                    type="text"
                    autoComplete="off"
                    disabled={generating}
                    value={subject}
                    onFocus={() => setSubjectMenuOpen(true)}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      setSubjectMenuOpen(true);
                      if (validationError) setValidationError(null);
                      if (genError) setGenError(null);
                    }}
                    placeholder="Search or type any law subject..."
                    className="h-11 w-full rounded-[10px] border border-border-default bg-subtle pl-3.5 pr-9 text-base font-medium text-ink placeholder:text-ink-muted transition focus:border-accent-primary focus:bg-surface focus:outline-none disabled:opacity-60 sm:h-10 sm:text-[13px]"
                  />
                  <button
                    type="button"
                    tabIndex={-1}
                    disabled={generating}
                    aria-label="Toggle law subject menu"
                    onClick={() => setSubjectMenuOpen((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[6px] p-1 text-ink-muted transition hover:text-ink"
                  >
                    {subjectMenuOpen ? (
                      <ChevronUp size={15} />
                    ) : (
                      <ChevronDown size={15} />
                    )}
                  </button>
                </div>

                <AnimatePresence>
                  {subjectMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.98 }}
                      transition={springs.snappy}
                      className="apple-chrome absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-72 overflow-y-auto rounded-[12px] border border-border-strong p-1.5 shadow-xl"
                    >
                      {isExactCustomSubject && (
                        <button
                          type="button"
                          onClick={() => setSubjectMenuOpen(false)}
                          className="mb-1 flex w-full items-center justify-between rounded-[8px] bg-accent-soft px-2.5 py-2 text-left text-xs font-semibold text-accent-primary"
                        >
                          <span>Use &ldquo;{subject.trim()}&rdquo;</span>
                          <Check size={13} />
                        </button>
                      )}

                      {filteredSubjectGroups.map((group, gIdx) => (
                        <div
                          key={group.label}
                          className={
                            gIdx > 0
                              ? "mt-1.5 border-t border-border-default pt-1.5"
                              : ""
                          }
                        >
                          <p className="px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                            {group.label}
                          </p>
                          {group.subjects.map((item) => {
                            const selected =
                              item.toLowerCase() ===
                              subject.trim().toLowerCase();
                            return (
                              <button
                                key={item}
                                type="button"
                                onClick={() => {
                                  setSubject(item);
                                  setSubjectMenuOpen(false);
                                  if (validationError) setValidationError(null);
                                }}
                                className={`flex w-full items-center justify-between rounded-[8px] px-2.5 py-1.5 text-left text-[13px] transition-colors ${
                                  selected
                                    ? "bg-accent-primary font-semibold text-accent-primary-fg"
                                    : "text-ink hover:bg-subtle"
                                }`}
                              >
                                <span>{item}</span>
                                {selected && <Check size={13} />}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <div className="sm:col-span-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                  Practice questions
                </span>
                <div className="apple-segmented mt-1.5 grid h-11 grid-cols-5 items-center sm:h-10">
                  {[1, 2, 3, 4, 5].map((n) => {
                    const active = questionCount === n;
                    return (
                      <button
                        key={n}
                        type="button"
                        disabled={generating}
                        aria-pressed={active}
                        onClick={() => setQuestionCount(n)}
                        className={`relative flex h-full items-center justify-center rounded-[7px] font-mono text-xs transition-colors ${
                          active
                            ? "font-semibold text-ink"
                            : "font-medium text-ink-secondary hover:text-ink"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="practice-count-thumb"
                            transition={springs.snappy}
                            className="apple-segmented-thumb absolute inset-0"
                          />
                        )}
                        <span className="relative z-10">{n}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-end sm:col-span-4">
                <motion.button
                  type="submit"
                  disabled={generating}
                  whileTap={tapScale}
                  transition={springs.snappy}
                  className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-4 text-[13px] font-semibold disabled:opacity-60 sm:h-10 sm:min-h-0"
                >
                  {generating ? (
                    <>
                      <Loader2
                        size={14}
                        className="animate-spin"
                        aria-hidden="true"
                      />
                      Building study pack…
                    </>
                  ) : (
                    <>
                      <Layers size={14} aria-hidden="true" />
                      Generate study pack
                    </>
                  )}
                </motion.button>
              </div>
            </div>

            <div className="mt-3.5">
              <label
                htmlFor="practice-lab-coverage"
                className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted"
              >
                Topic or recit coverage
              </label>
              <textarea
                ref={coverageInputRef}
                id="practice-lab-coverage"
                rows={2}
                disabled={generating}
                value={coverage}
                onChange={(e) => {
                  setCoverage(e.target.value);
                  if (validationError) setValidationError(null);
                  if (genError) setGenError(null);
                }}
                placeholder="Paste your syllabus topics, codal articles, or recit coverage..."
                className="mt-1.5 w-full resize-none rounded-[10px] border border-border-default bg-subtle px-3.5 py-2.5 text-base leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent-primary focus:bg-surface focus:outline-none disabled:opacity-60 sm:text-[13px]"
              />
            </div>

            {/* Quick-Fill Syllabus Chips */}
            <div className="no-scrollbar mt-3 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
              <span className="mr-1 shrink-0 text-[11px] font-medium text-ink-muted">
                Quick fill:
              </span>
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={generating}
                  onClick={() => {
                    setCoverage(chip);
                    setValidationError(null);
                    setGenError(null);
                  }}
                  className="shrink-0 whitespace-nowrap rounded-full border border-border-default bg-subtle px-3 py-1.5 text-[11.5px] font-medium text-ink-secondary transition hover:border-border-strong hover:bg-surface hover:text-ink active:scale-[0.98] disabled:opacity-60 sm:whitespace-normal sm:px-2.5 sm:py-1"
                >
                  {chip}
                </button>
              ))}
            </div>

            {validationError && (
              <p role="alert" className="mt-3 text-xs font-medium text-status-alert">
                {validationError}
              </p>
            )}

            {genError && (
              <div className="mt-3">
                <Notice
                  tone="error"
                  onRetry={
                    genError.retryable
                      ? () => void submitGeneratePack()
                      : undefined
                  }
                  retrying={generating}
                >
                  {genError.message}
                </Notice>
              </div>
            )}
          </motion.form>

          {/* Study Workspace */}
          {generating ? (
            <motion.section
              variants={fadeUpItem}
              className="apple-card flex flex-col items-center justify-center px-6 py-12 text-center"
            >
              {showCat ? (
                <CodalCat
                  state="generating"
                  size={124}
                  sizeClassName="h-[88px] w-[88px] sm:h-[108px] sm:w-[108px] lg:h-[124px] lg:w-[124px]"
                  autoLateNight={false}
                />
              ) : (
                <Loader2
                  size={28}
                  className="animate-spin text-accent-primary"
                  aria-hidden="true"
                />
              )}
              <h2 className="mt-3 text-base font-semibold text-ink">
                Building your {subject.trim() || "law"} study pack
              </h2>
              <p className="mt-1.5 text-xs font-medium text-ink-secondary">
                {GENERATING_STATUS_LINES[genStatusIndex]}
              </p>
            </motion.section>
          ) : activePack ? (
            <motion.section
              variants={fadeUpItem}
              className="apple-card overflow-hidden"
            >
              {/* Workspace Header + 3 Segmented Tabs */}
              <div className="flex flex-col gap-3 border-b border-border-default px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-accent-primary">
                      Practice Lab &middot; Generated from coverage
                    </span>
                    <span className="text-xs font-semibold text-ink">
                      {activePack.subject}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-ink-secondary">
                    {activePack.coverage}
                  </p>
                  <p className="mt-1 text-[11.5px] font-medium text-ink-muted">
                    {activePack.source === "local_demo"
                      ? "Demo pack from the built-in question bank"
                      : "Written by AI. Check every citation against the official text before you rely on it."}
                  </p>
                </div>

                <div className="apple-segmented grid w-full grid-cols-3 sm:inline-flex sm:w-auto sm:shrink-0 sm:self-start">
                  {(
                    [
                      {
                        id: "doctrines",
                        label: `Doctrines & Recall (${activePack.doctrines.length})`,
                        shortLabel: `Doctrines (${activePack.doctrines.length})`,
                        Icon: BookOpen,
                      },
                      {
                        id: "flashcards",
                        label: `Flashcards (${activePack.flashcards.length})`,
                        shortLabel: `Cards (${activePack.flashcards.length})`,
                        Icon: Layers,
                      },
                      {
                        id: "questions",
                        label: `Practice Questions (${activePack.practiceQuestions.length})`,
                        shortLabel: `Essays (${activePack.practiceQuestions.length})`,
                        Icon: FileText,
                      },
                    ] as const
                  ).map(({ id, label, shortLabel, Icon }) => {
                    const active = activeTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setActiveTab(id)}
                        className={`relative inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[7px] px-2 py-1.5 text-[11.5px] transition-colors active:scale-[0.98] sm:min-h-[36px] sm:px-3 sm:text-xs ${
                          active
                            ? "font-semibold text-ink"
                            : "font-medium text-ink-secondary hover:text-ink"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="practice-lab-tab"
                            transition={springs.snappy}
                            className="apple-segmented-thumb absolute inset-0"
                          />
                        )}
                        <Icon
                          size={13}
                          aria-hidden="true"
                          className="relative z-10 hidden sm:inline"
                        />
                        <span className="relative z-10 sm:hidden">
                          {shortLabel}
                        </span>
                        <span className="relative z-10 hidden sm:inline">
                          {label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* TAB 1: DOCTRINES & RECALL */}
              {activeTab === "doctrines" && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-default bg-subtle/40 px-5 py-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="apple-segmented inline-flex">
                        {(
                          [
                            { id: "study", label: "Study" },
                            { id: "test", label: "Test mode" },
                          ] as const
                        ).map((m) => {
                          const active = doctrineMode === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => setDoctrineMode(m.id)}
                              className={`relative min-h-[36px] rounded-[7px] px-3 py-1 text-xs transition-colors sm:min-h-0 ${
                                active
                                  ? "font-semibold text-ink"
                                  : "font-medium text-ink-secondary hover:text-ink"
                              }`}
                            >
                              {active && (
                                <motion.span
                                  layoutId="doctrine-mode-thumb"
                                  transition={springs.snappy}
                                  className="apple-segmented-thumb absolute inset-0"
                                />
                              )}
                              <span className="relative z-10">{m.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      <span className="font-mono-tabular text-xs font-medium text-ink-secondary">
                        <strong className="text-ink">
                          {masteredDoctrineCount} /{" "}
                          {activePack.doctrines.length}
                        </strong>{" "}
                        mastered
                      </span>
                    </div>

                    {missedDoctrineCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setPrioritizeMissed((v) => !v)}
                        className={`rounded-[8px] border px-2.5 py-1 text-xs font-medium transition ${
                          prioritizeMissed
                            ? "border-status-alert/40 bg-[var(--status-alert-bg)] text-status-alert"
                            : "border-border-default bg-surface text-ink-secondary hover:text-ink"
                        }`}
                      >
                        {prioritizeMissed
                          ? `Showing missed first (${missedDoctrineCount})`
                          : `Sort missed first (${missedDoctrineCount})`}
                      </button>
                    )}
                  </div>

                  {allDoctrinesMastered && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-default bg-[var(--status-pass-bg)]/40 px-5 py-4">
                      <div className="flex items-center gap-3.5">
                        {showCat && (
                          <CodalCat
                            state="passed"
                            size={96}
                            sizeClassName="h-[68px] w-[68px] sm:h-[84px] sm:w-[84px] lg:h-[96px] lg:w-[96px]"
                            autoLateNight={false}
                            ariaLabel="Codal Cat celebrating mastered doctrines"
                          />
                        )}
                        <div>
                          <p className="text-sm font-semibold text-status-pass">
                            All {activePack.doctrines.length} doctrines mastered
                          </p>
                          <p className="mt-0.5 text-xs text-ink-secondary">
                            Move to Flashcards or timed Practice Questions to
                            apply these rules.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab("flashcards")}
                        className="apple-btn-primary inline-flex min-h-[44px] items-center gap-1.5 px-3.5 text-xs font-semibold sm:h-9 sm:min-h-0"
                      >
                        Open flashcards
                        <ArrowRight size={12} aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <div className="divide-y divide-border-default">
                    {orderedDoctrines.map((doc) => {
                      const isMastered =
                        activeProgress.masteredDoctrineIds.includes(doc.id);
                      const isMissed = activeMissedIds.includes(doc.id);
                      const isRevealed = Boolean(revealedDoctrineIds[doc.id]);

                      return (
                        <div key={doc.id} className="px-5 py-5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <h3 className="text-[15px] font-semibold text-ink">
                                {doc.title}
                              </h3>
                              <span className="mt-1 inline-block font-mono text-[11px] font-semibold text-accent-primary">
                                {doc.legalBasis}
                              </span>
                            </div>

                            {isMastered && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-pass-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-status-pass">
                                <Check size={11} aria-hidden="true" />{" "}
                                Remembered
                              </span>
                            )}
                            {!isMastered && isMissed && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--status-alert-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-status-alert">
                                <XCircle size={11} aria-hidden="true" /> Missed
                              </span>
                            )}
                          </div>

                          {doctrineMode === "study" ? (
                            <div className="mt-3 space-y-2.5">
                              <p className="serif text-[15px] leading-relaxed text-ink">
                                {doc.coreRule}
                              </p>
                              {doc.elements.length > 0 && (
                                <ul className="list-disc space-y-1 pl-5 text-[13px] text-ink-secondary">
                                  {doc.elements.map((el, i) => (
                                    <li key={i}>{el}</li>
                                  ))}
                                </ul>
                              )}
                              {doc.exception && (
                                <p className="text-[12.5px] leading-relaxed text-ink-secondary">
                                  <strong className="font-semibold text-ink">
                                    Exception:{" "}
                                  </strong>
                                  {doc.exception}
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="mt-3 space-y-3">
                              <p className="serif text-[15px] font-medium leading-relaxed text-ink">
                                {doc.testPrompt}
                              </p>

                              {!isRevealed ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedDoctrineIds((prev) => ({
                                      ...prev,
                                      [doc.id]: true,
                                    }))
                                  }
                                  className="apple-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 px-3 text-xs font-semibold text-ink sm:h-8 sm:min-h-0"
                                >
                                  <Eye size={13} aria-hidden="true" /> Reveal
                                  answer
                                </button>
                              ) : (
                                <div className="space-y-3 border-l-2 border-accent-primary/40 pl-4">
                                  <p className="serif text-[14.5px] leading-relaxed text-ink">
                                    {doc.testAnswer}
                                  </p>
                                  {doc.elements.length > 0 && (
                                    <ul className="list-disc space-y-1 pl-5 text-[12.5px] text-ink-secondary">
                                      {doc.elements.map((el, i) => (
                                        <li key={i}>{el}</li>
                                      ))}
                                    </ul>
                                  )}
                                  <div className="flex flex-wrap items-center gap-2 pt-1">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDoctrineMark(doc.id, "remembered")
                                      }
                                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-status-pass/40 bg-[var(--status-pass-bg)] px-3 text-xs font-semibold text-status-pass transition active:scale-[0.98] sm:h-8 sm:min-h-0"
                                    >
                                      <CheckCircle2
                                        size={13}
                                        aria-hidden="true"
                                      />
                                      Remembered
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDoctrineMark(doc.id, "missed")
                                      }
                                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-status-alert/40 bg-[var(--status-alert-bg)] px-3 text-xs font-semibold text-status-alert transition active:scale-[0.98] sm:h-8 sm:min-h-0"
                                    >
                                      <XCircle size={13} aria-hidden="true" />
                                      Missed
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: FLASHCARDS */}
              {activeTab === "flashcards" && (
                <div className="px-5 py-8">
                  {currentCard ? (
                    <div className="mx-auto max-w-xl space-y-5">
                      <div className="flex items-center justify-between text-xs text-ink-secondary">
                        <span className="font-mono-tabular font-semibold text-ink">
                          Card{" "}
                          {Math.min(
                            sessionDoneCount + 1,
                            activePack.flashcards.length
                          )}{" "}
                          of {activePack.flashcards.length}
                        </span>
                        <span className="font-mono text-[11px] text-ink-muted">
                          {cardQueue.length} remaining
                          <span className="hidden sm:inline">
                            {" "}
                            in session &middot; Space to flip
                          </span>
                        </span>
                      </div>

                      <motion.button
                        key={`${currentCard.id}-${cardFlipped ? "back" : "front"}`}
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={springs.snappy}
                        onClick={() => setCardFlipped((f) => !f)}
                        className="flex min-h-[250px] w-full flex-col justify-between rounded-[14px] border border-border-strong bg-subtle/50 p-6 text-left transition hover:bg-subtle active:scale-[0.99]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-accent-primary">
                            {currentCard.category}
                          </span>
                          <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                            {cardFlipped ? "Answer" : "Prompt"}
                          </span>
                        </div>

                        <div className="my-5">
                          {!cardFlipped ? (
                            <p className="serif text-[19px] font-medium leading-relaxed text-ink">
                              {currentCard.front}
                            </p>
                          ) : (
                            <div className="space-y-3">
                              <p className="serif text-[16px] leading-relaxed text-ink">
                                {currentCard.back}
                              </p>
                              <p className="font-mono text-xs font-semibold text-accent-primary">
                                Basis: {currentCard.legalBasis}
                              </p>
                            </div>
                          )}
                        </div>

                        <p className="text-[11px] text-ink-muted">
                          {cardFlipped
                            ? "Rate your recall below"
                            : "Tap card to reveal answer"}
                        </p>
                      </motion.button>

                      <div className="grid grid-cols-3 gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleRateCard("again")}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-status-alert/35 bg-[var(--status-alert-bg)] text-xs font-semibold text-status-alert transition active:scale-[0.98]"
                        >
                          Again{" "}
                          <kbd className="hidden font-mono opacity-75 sm:inline">
                            (1)
                          </kbd>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRateCard("hard")}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-status-caution/35 bg-[var(--status-caution-bg)] text-xs font-semibold text-status-caution transition active:scale-[0.98]"
                        >
                          Hard{" "}
                          <kbd className="hidden font-mono opacity-75 sm:inline">
                            (2)
                          </kbd>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRateCard("got_it")}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-status-pass/35 bg-[var(--status-pass-bg)] text-xs font-semibold text-status-pass transition active:scale-[0.98]"
                        >
                          Got it{" "}
                          <kbd className="hidden font-mono opacity-75 sm:inline">
                            (3)
                          </kbd>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mx-auto max-w-md py-8 text-center">
                      <div className="flex justify-center">
                        {showCat ? (
                          <CodalCat
                            state="passed"
                            size={124}
                            sizeClassName="h-[88px] w-[88px] sm:h-[108px] sm:w-[108px] lg:h-[124px] lg:w-[124px]"
                            autoLateNight={false}
                            ariaLabel="Codal Cat celebrating completed flashcard deck"
                          />
                        ) : (
                          <div className="grid h-11 w-11 place-items-center rounded-[12px] bg-[var(--status-pass-bg)] text-status-pass">
                            <CheckCircle2 size={22} />
                          </div>
                        )}
                      </div>
                      <h3 className="mt-3 text-base font-semibold text-ink">
                        All {activePack.flashcards.length} flashcards completed
                      </h3>
                      <p className="mt-1 text-xs text-ink-secondary">
                        You cleared every card in this deck. Move to Practice
                        Questions to apply these doctrines in timed essays.
                      </p>
                      <div className="mt-5 flex items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setCardQueue(
                              activePack.flashcards.map((c) => c.id)
                            );
                            setSessionDoneCount(0);
                            setCardFlipped(false);
                          }}
                          className="apple-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 px-3.5 text-xs font-semibold text-ink sm:h-9 sm:min-h-0"
                        >
                          <RotateCcw size={13} aria-hidden="true" /> Restart
                          deck
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab("questions")}
                          className="apple-btn-primary inline-flex min-h-[44px] items-center gap-1.5 px-4 text-xs font-semibold sm:h-9 sm:min-h-0"
                        >
                          Practice questions
                          <ArrowRight size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: PRACTICE QUESTIONS */}
              {activeTab === "questions" && (
                <div className="divide-y divide-border-default">
                  {activePack.practiceQuestions.map((q, idx) => {
                    const outlineOpen = Boolean(openOutlineIds[q.id]);
                    const openedBefore =
                      activeProgress.completedQuestionIds.includes(q.id);
                    return (
                      <div key={q.id} className="px-5 py-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-accent-primary">
                                Question {idx + 1}
                              </span>
                              <span className="text-xs font-medium text-ink-muted">
                                &middot; {q.topic}
                              </span>
                              {openedBefore && (
                                <span className="rounded-full bg-[var(--status-pass-bg)] px-2 py-0.5 font-mono text-[10px] font-semibold text-status-pass">
                                  Opened in Exam Room
                                </span>
                              )}
                            </div>
                            <p className="serif mt-2.5 text-[15.5px] leading-[1.78] text-ink">
                              {q.prompt}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleOpenInExamRoom(q)}
                            className="apple-btn-primary inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 px-4 text-xs font-semibold sm:h-9 sm:min-h-0"
                          >
                            Answer in Exam Room
                            <ArrowRight size={13} aria-hidden="true" />
                          </button>
                        </div>

                        <div className="mt-3.5">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenOutlineIds((prev) => ({
                                ...prev,
                                [q.id]: !prev[q.id],
                              }))
                            }
                            className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-medium text-ink-secondary transition hover:text-ink sm:min-h-0"
                          >
                            {outlineOpen ? (
                              <ChevronUp size={14} aria-hidden="true" />
                            ) : (
                              <ChevronDown size={14} aria-hidden="true" />
                            )}
                            {outlineOpen
                              ? "Hide key issues and ALAC outline"
                              : "Key issues and ALAC outline"}
                          </button>

                          <AnimatePresence initial={false}>
                            {outlineOpen && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={springs.smooth}
                                className="overflow-hidden"
                              >
                                <div className="mt-3 space-y-3 border-l-2 border-border-strong pl-4">
                                  <div>
                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                                      Key issues
                                    </p>
                                    <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-secondary">
                                      {q.keyIssues.map((issue, i) => (
                                        <li key={i}>{issue}</li>
                                      ))}
                                    </ul>
                                  </div>
                                  <div>
                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                                      AI study outline (not an official Court
                                      answer)
                                    </p>
                                    <p className="serif mt-1 text-[14px] leading-relaxed text-ink">
                                      {q.suggestedAlacSummary}
                                    </p>
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.section>
          ) : (
            <motion.section variants={fadeUpItem} className="apple-card">
              <EmptyState
                title="Build your first study pack"
                mascot="idle"
                action={
                  <button
                    type="button"
                    onClick={() => {
                      if (!coverage.trim() && quickChips[0]) {
                        setCoverage(quickChips[0]);
                      }
                      coverageInputRef.current?.focus();
                    }}
                    className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 px-5 text-xs font-semibold sm:h-10 sm:min-h-0"
                  >
                    Fill sample coverage
                  </button>
                }
              >
                Doctrines, active-recall flashcards, and practice essay
                questions generated from your syllabus coverage will appear
                here.
              </EmptyState>
            </motion.section>
          )}
        </motion.div>
      )}

      <Dialog
        open={pendingDelete !== null}
        onClose={() => setPendingDelete(null)}
        icon={<Trash2 size={18} aria-hidden="true" />}
        title="Delete this study pack"
        description={pendingDelete?.subject}
      >
        <p className="text-[13.5px] leading-relaxed text-ink-secondary">
          Its doctrines, flashcards, questions, and your recall progress will be
          deleted. This action cannot be undone. Essays you already wrote stay in
          your history.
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
            onClick={() => {
              if (pendingDelete) handleDeletePack(pendingDelete.id);
              setPendingDelete(null);
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] bg-[var(--danger)] px-4 text-[13px] font-semibold text-white transition hover:opacity-90 sm:h-10 sm:min-h-0"
          >
            Delete study pack
          </button>
        </div>
      </Dialog>
    </PageShell>
  );
}
