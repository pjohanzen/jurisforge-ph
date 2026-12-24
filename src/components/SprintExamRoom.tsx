"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Bold,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eraser,
  FilePlus2,
  Flag,
  Gavel,
  GripHorizontal,
  GripVertical,
  Highlighter,
  Italic,
  Layers,
  ListChecks,
  Maximize2,
  Minimize2,
  Minus,
  PanelRight,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Scale,
  Send,
  ShieldCheck,
  Underline,
  X,
} from "lucide-react";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { useAppFeedback } from "@/components/AppShell";
import { useMascot } from "@/components/mascot/MascotProvider";
import { ThemeToggle } from "@/components/ThemeProvider";
import {
  addHighlight,
  formatTime,
  getFallbackEvaluation,
  tickTime,
} from "@/lib/exam-utils";
import {
  modalBackdrop,
  modalSurface,
  springs,
  subtleLift,
  tapScale,
} from "@/lib/motion";
import { useStudyStore } from "@/lib/store";
import { getQuestion, getSpjiMeta } from "@/lib/syllabus/ph-subjects";
import type {
  AlacEvaluation,
  ExamAttempt,
  ExamQuestion,
  HighlightColor,
  SprintItemDraft,
} from "@/types/exam";

interface FloatingToolbarPos {
  top: number;
  left: number;
}

function createEmptyDraft(questionId: string): SprintItemDraft {
  return {
    questionId,
    answer: "",
    scratchpad: "",
    highlights: [],
    flagged: false,
  };
}

function normalizeEditorText(raw: string): string {
  return raw === "\n" ? "" : raw;
}

function isAlacEvaluation(value: unknown): value is AlacEvaluation {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.total_score === "number" &&
    typeof candidate.categorical_answer === "object" &&
    candidate.categorical_answer !== null &&
    typeof candidate.legal_basis === "object" &&
    candidate.legal_basis !== null &&
    typeof candidate.application === "object" &&
    candidate.application !== null &&
    typeof candidate.conclusion === "object" &&
    candidate.conclusion !== null
  );
}

export default function SprintExamRoom({ sprintId }: { sprintId: string }) {
  const router = useRouter();
  const { notify } = useAppFeedback();
  const { setExamMode } = useMascot();

  useEffect(() => {
    setExamMode(true);
    return () => setExamMode(false);
  }, [setExamMode]);

  const hasHydrated = useStudyStore((s) => s.hasHydrated);
  const sprint = useStudyStore((s) =>
    s.sprints.find((item) => item.id === sprintId)
  );
  const customQuestions = useStudyStore((s) => s.customQuestions);
  const createSprintSession = useStudyStore((s) => s.createSprintSession);
  const updateSprintSession = useStudyStore((s) => s.updateSprintSession);
  const saveAttempt = useStudyStore((s) => s.saveAttempt);

  const [activeIndex, setActiveIndex] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, SprintItemDraft>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [initializedId, setInitializedId] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [isMobileLayout, setIsMobileLayout] = useState(false);
  const [scratchOpen, setScratchOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [gradingProgressText, setGradingProgressText] = useState(
    "Evaluating all booklet essays in parallel…"
  );
  const [fontSize, setFontSize] = useState<16 | 18 | 20>(18);
  const [savedAt, setSavedAt] = useState<string>("Auto-saved");
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
  });
  const [floatingPos, setFloatingPos] = useState<FloatingToolbarPos | null>(
    null
  );

  const editorRef = useRef<HTMLDivElement>(null);
  const factRef = useRef<HTMLParagraphElement>(null);
  const factPaneRef = useRef<HTMLDivElement>(null);
  const draftsRef = useRef<Record<string, SprintItemDraft>>({});
  const remainingRef = useRef<number>(0);
  const lastCheckpointedSecondsRef = useRef<number | null>(null);
  const activeQuestionIdRef = useRef<string>("");
  const submittedRef = useRef<boolean>(false);

  // Responsive PanelGroup orientation below 768px
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobileLayout(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Keyboard shortcut: Cmd/Ctrl + Shift + F toggles Focus Mode
  useEffect(() => {
    function handleFocusShortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setFocusMode((prev) => {
          const next = !prev;
          notify(
            next
              ? "Focus Mode enabled (⌘⇧F to exit)"
              : "Focus Mode disabled",
            { tone: "info" }
          );
          return next;
        });
      }
    }
    window.addEventListener("keydown", handleFocusShortcut);
    return () => window.removeEventListener("keydown", handleFocusShortcut);
  }, [notify]);

  // Initialize local session state once per sprintId
  useEffect(() => {
    if (!sprint) return;
    if (initializedId === sprint.id) return;

    const initialDrafts: Record<string, SprintItemDraft> = {};
    sprint.questionIds.forEach((qid) => {
      const existing = sprint.drafts[qid];
      initialDrafts[qid] = existing
        ? {
            questionId: qid,
            answer: existing.answer ?? "",
            scratchpad: existing.scratchpad ?? "",
            highlights: Array.isArray(existing.highlights)
              ? existing.highlights
              : [],
            flagged: Boolean(existing.flagged),
            attemptId: existing.attemptId,
          }
        : createEmptyDraft(qid);
    });

    draftsRef.current = initialDrafts;
    remainingRef.current = sprint.remainingSeconds;
    lastCheckpointedSecondsRef.current = sprint.remainingSeconds;
    submittedRef.current = sprint.status === "SUBMITTED";

    setDrafts(initialDrafts);
    setRemainingSeconds(sprint.remainingSeconds);
    setActiveIndex(0);
    setPaused(false);
    setGuideOpen(sprint.mode === "LAW_SCHOOL");
    setInitializedId(sprint.id);
    setSavedAt("Booklet ready");
  }, [sprint, initializedId]);

  const questions: ExamQuestion[] = useMemo(() => {
    if (!sprint) return [];
    return sprint.questionIds.map((qid) => getQuestion(qid, customQuestions));
  }, [sprint, customQuestions]);

  const safeIndex =
    questions.length > 0
      ? Math.min(Math.max(activeIndex, 0), questions.length - 1)
      : 0;
  const activeQuestion: ExamQuestion | undefined = questions[safeIndex];
  const activeQuestionId = activeQuestion?.id ?? "";
  activeQuestionIdRef.current = activeQuestionId;

  const activeDraft: SprintItemDraft = useMemo(() => {
    if (!activeQuestionId) return createEmptyDraft("");
    return drafts[activeQuestionId] ?? createEmptyDraft(activeQuestionId);
  }, [drafts, activeQuestionId]);

  const isSessionActive =
    Boolean(sprint) &&
    sprint?.status === "IN_PROGRESS" &&
    initializedId === sprint.id;

  // Keep contentEditable cleanly synced whenever activeQuestionId changes or initializes
  useEffect(() => {
    if (!isSessionActive || !activeQuestionId) return;
    const targetAnswer = draftsRef.current[activeQuestionId]?.answer ?? "";
    if (editorRef.current && editorRef.current.innerText !== targetAnswer) {
      editorRef.current.innerText = targetAnswer;
    }
    setFloatingPos(null);
    setActiveFormats({ bold: false, italic: false, underline: false });
    if (factPaneRef.current) {
      factPaneRef.current.scrollTop = 0;
    }
  }, [isSessionActive, activeQuestionId]);

  // Unified countdown timer
  useEffect(() => {
    if (!isSessionActive || paused || confirmOpen || submitting) return;
    const id = setInterval(() => {
      setRemainingSeconds((prev) => {
        const next = tickTime(prev);
        remainingRef.current = next;
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isSessionActive, paused, confirmOpen, submitting]);

  // Auto-open confirmation modal when unified timer reaches 00:00
  useEffect(() => {
    if (!isSessionActive) return;
    if (remainingSeconds === 0 && !confirmOpen && !submitting) {
      setConfirmOpen(true);
      notify("Booklet time is up — ready to submit for ALAC X-Ray", {
        tone: "info",
      });
    }
  }, [isSessionActive, remainingSeconds, confirmOpen, submitting, notify]);

  const activeSprintId = sprint?.id;

  // Smooth debounced auto-save of drafts & remainingSeconds to Zustand store
  useEffect(() => {
    if (!isSessionActive || !activeSprintId || submittedRef.current) return;
    const id = setTimeout(() => {
      if (submittedRef.current) return;
      lastCheckpointedSecondsRef.current = remainingRef.current;
      updateSprintSession(activeSprintId, {
        drafts: draftsRef.current,
        remainingSeconds: remainingRef.current,
      });
      setSavedAt(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    }, 700);
    return () => clearTimeout(id);
  }, [drafts, isSessionActive, activeSprintId, updateSprintSession]);

  // Checkpoint remainingSeconds periodically so reloads preserve accurate countdown
  useEffect(() => {
    if (!isSessionActive || !activeSprintId || submittedRef.current) return;
    if (
      remainingSeconds % 5 === 0 &&
      lastCheckpointedSecondsRef.current !== remainingSeconds
    ) {
      lastCheckpointedSecondsRef.current = remainingSeconds;
      updateSprintSession(activeSprintId, { remainingSeconds });
    }
  }, [remainingSeconds, isSessionActive, activeSprintId, updateSprintSession]);

  // Flush unsaved changes on unmount
  useEffect(() => {
    const currentId = sprint?.id;
    return () => {
      if (currentId && !submittedRef.current && Object.keys(draftsRef.current).length > 0) {
        updateSprintSession(currentId, {
          drafts: draftsRef.current,
          remainingSeconds: remainingRef.current,
        });
      }
    };
  }, [sprint?.id, updateSprintSession]);

  const updateQuestionDraft = useCallback(
    (
      questionId: string,
      updater: (current: SprintItemDraft) => SprintItemDraft
    ) => {
      setDrafts((prev) => {
        const current = prev[questionId] ?? createEmptyDraft(questionId);
        const updated = updater(current);
        const next = { ...prev, [questionId]: updated };
        draftsRef.current = next;
        return next;
      });
    },
    []
  );

  const flushActiveEditorToDrafts = useCallback((): Record<
    string,
    SprintItemDraft
  > => {
    const qid = activeQuestionIdRef.current;
    if (!qid || !editorRef.current) return draftsRef.current;
    const liveText = normalizeEditorText(editorRef.current.innerText);
    const current = draftsRef.current[qid] ?? createEmptyDraft(qid);
    if (current.answer === liveText) return draftsRef.current;

    const next = {
      ...draftsRef.current,
      [qid]: { ...current, answer: liveText },
    };
    draftsRef.current = next;
    setDrafts(next);
    return next;
  }, []);

  const switchToQuestion = useCallback(
    (nextIndex: number) => {
      if (!sprint) return;
      if (nextIndex < 0 || nextIndex >= sprint.questionIds.length) return;
      if (nextIndex === safeIndex) return;

      const flushed = flushActiveEditorToDrafts();
      updateSprintSession(sprint.id, {
        drafts: flushed,
        remainingSeconds: remainingRef.current,
      });

      window.getSelection()?.removeAllRanges();
      setFloatingPos(null);
      setActiveIndex(nextIndex);
    },
    [sprint, safeIndex, flushActiveEditorToDrafts, updateSprintSession]
  );

  const refreshFormatStates = useCallback(() => {
    try {
      setActiveFormats({
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        underline: document.queryCommandState("underline"),
      });
    } catch {
      // Ignore unsupported command state queries
    }
  }, []);

  function applyFormat(command: "bold" | "italic" | "underline") {
    editorRef.current?.focus();
    document.execCommand(command);
    refreshFormatStates();
  }

  function handleFactSelection() {
    const selection = window.getSelection();
    if (
      !selection ||
      selection.rangeCount === 0 ||
      selection.isCollapsed ||
      !factRef.current?.contains(selection.anchorNode) ||
      !factPaneRef.current
    ) {
      setFloatingPos(null);
      return;
    }

    const text = selection.toString().trim();
    if (!text) {
      setFloatingPos(null);
      return;
    }

    const rect = selection.getRangeAt(0).getBoundingClientRect();
    const containerRect = factPaneRef.current.getBoundingClientRect();
    setFloatingPos({
      top: Math.max(
        12,
        rect.top - containerRect.top + factPaneRef.current.scrollTop - 52
      ),
      left: Math.min(
        containerRect.width - 150,
        Math.max(16, rect.left - containerRect.left + rect.width / 2 - 96)
      ),
    });
  }

  function selectHighlight(color: HighlightColor) {
    if (!activeQuestionId) return;
    const selection = window.getSelection();
    if (
      !selection ||
      selection.rangeCount === 0 ||
      selection.isCollapsed ||
      !factRef.current?.contains(selection.anchorNode)
    ) {
      notify("Select text in the fact pattern first to highlight", {
        tone: "info",
      });
      return;
    }

    const range = selection.getRangeAt(0);
    const pre = document.createRange();
    pre.selectNodeContents(factRef.current);
    pre.setEnd(range.startContainer, range.startOffset);
    const start = pre.toString().length;
    const text = selection.toString();

    if (!text.trim()) return;
    updateQuestionDraft(activeQuestionId, (curr) => ({
      ...curr,
      highlights: addHighlight(curr.highlights, {
        start,
        end: start + text.length,
        color,
        text,
      }),
    }));
    selection.removeAllRanges();
    setFloatingPos(null);
  }

  function clearAllHighlights() {
    if (!activeQuestionId || activeDraft.highlights.length === 0) return;
    const targetId = activeQuestionId;
    const backup = activeDraft.highlights;
    updateQuestionDraft(targetId, (curr) => ({ ...curr, highlights: [] }));
    notify("Highlights cleared", {
      tone: "info",
      actionLabel: "Undo",
      onAction: () => {
        updateQuestionDraft(targetId, (curr) => ({
          ...curr,
          highlights: backup,
        }));
      },
    });
  }

  function clearEditorDraft() {
    if (!activeQuestionId || !activeDraft.answer.trim()) return;
    const targetId = activeQuestionId;
    const backup = activeDraft.answer;
    updateQuestionDraft(targetId, (curr) => ({ ...curr, answer: "" }));
    if (editorRef.current) editorRef.current.innerText = "";
    notify("Question draft cleared", {
      tone: "info",
      actionLabel: "Undo",
      onAction: () => {
        updateQuestionDraft(targetId, (curr) => ({ ...curr, answer: backup }));
        if (activeQuestionIdRef.current === targetId && editorRef.current) {
          editorRef.current.innerText = backup;
        }
      },
    });
  }

  function appendScratchpadToDraft() {
    if (!activeQuestionId) return;
    const notes = activeDraft.scratchpad.trim();
    if (!notes) {
      notify("Write an outline in this question's scratchpad first", {
        tone: "info",
      });
      return;
    }
    const nextText = activeDraft.answer.trim()
      ? `${activeDraft.answer.trim()}\n\n${notes}`
      : notes;
    updateQuestionDraft(activeQuestionId, (curr) => ({
      ...curr,
      answer: nextText,
    }));
    if (editorRef.current) editorRef.current.innerText = nextText;
    setScratchOpen(false);
    notify("Outline appended to Q" + (safeIndex + 1) + " draft");
  }

  function toggleFlagActiveQuestion() {
    if (!activeQuestionId) return;
    const nextFlagged = !activeDraft.flagged;
    updateQuestionDraft(activeQuestionId, (curr) => ({
      ...curr,
      flagged: nextFlagged,
    }));
    notify(
      nextFlagged
        ? `Q${safeIndex + 1} flagged for review`
        : `Flag removed from Q${safeIndex + 1}`,
      { tone: "info" }
    );
  }

  function handleLaunchNewSession(kind: "SPRINT_3" | "MOCK_BAR_6") {
    const next = createSprintSession(kind);
    router.push(`/sprint/${next.id}`);
  }

  async function handleSubmitBooklet() {
    if (!sprint || submitting) return;
    const finalDrafts = flushActiveEditorToDrafts();
    const finalRemaining = remainingRef.current;

    setSubmitting(true);
    setGradingProgressText(
      `Grading all ${sprint.questionIds.length} essays in parallel with ALAC X-Ray…`
    );

    const submittedAt = new Date().toISOString();
    const elapsedTotal = Math.max(1, sprint.totalTimeSeconds - finalRemaining);
    const perQuestionSeconds = Math.max(
      1,
      Math.round(elapsedTotal / Math.max(1, sprint.questionIds.length))
    );
    const baseTimestamp = Date.now();

    const gradedResults = await Promise.all(
      sprint.questionIds.map(async (qid, index) => {
        const question = getQuestion(qid, customQuestions);
        const draft = finalDrafts[qid] ?? createEmptyDraft(qid);
        const attemptId = `attempt-${sprint.id}-q${index + 1}-${baseTimestamp}`;

        let evaluation: AlacEvaluation;
        try {
          const response = await fetch("/api/exam/grade", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              questionId: question.id,
              answer: draft.answer,
              question,
            }),
          });
          if (!response.ok) {
            evaluation = getFallbackEvaluation(
              draft.answer,
              question.materialFacts
            );
          } else {
            const payload: unknown = await response.json();
            evaluation = isAlacEvaluation(payload)
              ? payload
              : getFallbackEvaluation(draft.answer, question.materialFacts);
          }
        } catch {
          evaluation = getFallbackEvaluation(
            draft.answer,
            question.materialFacts
          );
        }

        const attempt: ExamAttempt = {
          id: attemptId,
          questionId: question.id,
          answer: draft.answer,
          scratchpad: draft.scratchpad,
          highlights: draft.highlights,
          timeSpentSeconds: perQuestionSeconds,
          evaluation,
          mode: sprint.mode,
          sprintId: sprint.id,
          createdAt: submittedAt,
        };

        return { qid, draft, attempt };
      })
    );

    const updatedDrafts: Record<string, SprintItemDraft> = {};
    gradedResults.forEach(({ qid, draft, attempt }) => {
      saveAttempt(attempt);
      updatedDrafts[qid] = {
        ...draft,
        attemptId: attempt.id,
      };
    });

    submittedRef.current = true;
    draftsRef.current = updatedDrafts;

    updateSprintSession(sprint.id, {
      drafts: updatedDrafts,
      remainingSeconds: finalRemaining,
      status: "SUBMITTED",
      submittedAt,
    });

    notify("Booklet graded — opening consolidated report card");
    router.push(`/sprint/${sprint.id}/review`);
  }

  const wordCount = useMemo(() => {
    const trimmed = activeDraft.answer.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [activeDraft.answer]);

  const alacChecklist = useMemo(() => {
    const trimmed = activeDraft.answer.trim();
    return [
      {
        label: "A · Categorical Answer",
        done: /^(yes|no|it depends|partially|generally)\b/i.test(trimmed),
      },
      {
        label: "L · Philippine Legal Basis",
        done: /(article|art\.|section|sec\.|constitution|civil code|revised penal code|labor code|rules of court|cpra|doctrine)/i.test(
          trimmed
        ),
      },
      {
        label: "A · Fact Application",
        done: wordCount >= 45,
      },
      {
        label: "C · Crisp Conclusion",
        done: /(therefore|thus|hence|accordingly|in conclusion|consequently)/i.test(
          trimmed
        ),
      },
    ];
  }, [activeDraft.answer, wordCount]);

  const displayFacts = useMemo(() => {
    if (!activeQuestion) return null;
    const fullText = `${activeQuestion.factPattern.trim()} ${activeQuestion.questionPrompt.trim()}`;
    let cursor = 0;
    const nodes: React.ReactNode[] = [];
    const sorted = [...activeDraft.highlights].sort((a, b) => a.start - b.start);
    sorted.forEach((h, i) => {
      const safeStart = Math.max(cursor, h.start);
      const safeEnd = Math.min(fullText.length, h.end);
      if (safeEnd <= safeStart) return;
      const before = fullText.slice(cursor, safeStart);
      if (before) nodes.push(before);
      nodes.push(
        <mark key={`${activeQuestion.id}-${safeStart}-${i}`} className={`highlight-${h.color}`}>
          {fullText.slice(safeStart, safeEnd)}
        </mark>
      );
      cursor = safeEnd;
    });
    const tail = fullText.slice(cursor);
    if (tail) nodes.push(tail);
    return nodes;
  }, [activeDraft.highlights, activeQuestion]);

  const answeredCount = useMemo(() => {
    if (!sprint) return 0;
    return sprint.questionIds.filter(
      (qid) => (drafts[qid]?.answer ?? "").trim().length > 0
    ).length;
  }, [sprint, drafts]);

  const flaggedCount = useMemo(() => {
    if (!sprint) return 0;
    return sprint.questionIds.filter((qid) => Boolean(drafts[qid]?.flagged))
      .length;
  }, [sprint, drafts]);

  // 1. Waiting for Zustand persist rehydration
  if (!hasHydrated) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-6 text-ink">
        <div className="w-full max-w-md rounded-[6px] border border-border-default bg-surface p-8 text-center">
          <div className="mx-auto grid h-11 w-11 place-items-center rounded-[6px] border border-border-default bg-subtle text-accent-legal">
            <Scale size={20} className="animate-pulse" />
          </div>
          <h1 className="serif mt-5 text-xl font-semibold text-ink">
            Loading Examplify Booklet…
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Restoring your multi-question session and saved drafts.
          </p>
        </div>
      </main>
    );
  }

  // 2. Graceful fallback when sprint session does not exist
  if (!sprint || questions.length === 0 || !activeQuestion) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-6 py-12 text-ink">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={springs.smooth}
          className="w-full max-w-lg rounded-[6px] border border-border-default bg-surface p-8 text-center sm:p-10"
        >
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-[6px] border border-border-default bg-subtle text-accent-legal">
            <Layers size={22} />
          </div>
          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-legal">
            Examplify Multi-Question Engine
          </p>
          <h1 className="serif mt-2 text-2xl font-semibold tracking-[-0.02em] text-ink">
            Booklet Session Not Found
          </h1>
          <p className="mt-2.5 text-sm leading-6 text-ink-secondary">
            This sprint URL isn&apos;t in your local study workspace yet—it may
            have been cleared or opened directly. Launch a fresh timed booklet
            below to begin immediately.
          </p>

          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <motion.button
              type="button"
              whileHover={subtleLift}
              whileTap={tapScale}
              onClick={() => handleLaunchNewSession("SPRINT_3")}
              className="flex flex-col items-start rounded-[6px] border border-border-default bg-canvas p-4 text-left transition hover:border-border-strong hover:bg-subtle"
            >
              <span className="font-mono-tabular inline-flex items-center gap-1.5 rounded-[4px] border border-border-default bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
                <Clock3 size={11} /> 36 min · 3 Qs
              </span>
              <span className="mt-2.5 text-sm font-semibold text-ink">
                3-Question Bar Sprint
              </span>
              <span className="mt-1 text-xs text-ink-secondary">
                High-weight Remedial, Civil &amp; Commercial set
              </span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={subtleLift}
              whileTap={tapScale}
              onClick={() => handleLaunchNewSession("MOCK_BAR_6")}
              className="flex flex-col items-start rounded-[6px] border border-border-strong bg-subtle p-4 text-left transition hover:border-accent-legal"
            >
              <span className="font-mono-tabular inline-flex items-center gap-1.5 rounded-[4px] bg-accent-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-primary-fg">
                <Gavel size={11} /> 72 min · 6 SPJI
              </span>
              <span className="mt-2.5 text-sm font-semibold text-ink">
                6-Subject Mini Mock Bar
              </span>
              <span className="mt-1 text-xs text-ink-secondary">
                Full weighted SPJI Bar GWA simulation
              </span>
            </motion.button>
          </div>

          <div className="mt-6 flex items-center justify-center gap-4 text-xs font-medium">
            <Link
              href="/subjects"
              className="inline-flex items-center gap-1.5 text-accent-legal hover:underline"
            >
              <ArrowLeft size={13} /> Back to Subject Library
            </Link>
            <span className="text-border-strong">•</span>
            <Link
              href="/"
              className="text-ink-secondary hover:text-ink"
            >
              Dashboard
            </Link>
          </div>
        </motion.div>
      </main>
    );
  }

  // 3. Already-submitted booklet safeguard
  if (sprint.status === "SUBMITTED") {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-6 py-12 text-ink">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={springs.smooth}
          className="w-full max-w-lg rounded-[6px] border border-border-default bg-surface p-8 text-center sm:p-10"
        >
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-[6px] border border-status-pass/30 bg-[var(--status-pass-bg)] text-status-pass">
            <CheckCircle2 size={24} />
          </div>
          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-status-pass">
            Booklet Submitted &amp; Graded
          </p>
          <h1 className="serif mt-2 text-2xl font-semibold tracking-[-0.02em] text-ink">
            {sprint.title}
          </h1>
          <p className="mt-2 text-sm leading-6 text-ink-secondary">
            All {sprint.questionIds.length} essays in this booklet have already
            been graded by ALAC X-Ray. View your consolidated report card or
            start a fresh mock bar booklet.
          </p>

          <div className="mt-7 flex flex-col gap-3">
            <Link
              href={`/sprint/${sprint.id}/review`}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[6px] bg-accent-primary px-6 py-2.5 text-sm font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover"
            >
              Open Consolidated Report Card <ArrowRight size={15} />
            </Link>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleLaunchNewSession("SPRINT_3")}
                className="rounded-[6px] border border-border-default bg-surface px-4 py-2.5 text-xs font-medium text-ink transition hover:border-border-strong hover:bg-subtle"
              >
                New 3-Q Sprint
              </button>
              <button
                type="button"
                onClick={() => handleLaunchNewSession("MOCK_BAR_6")}
                className="rounded-[6px] border border-border-default bg-surface px-4 py-2.5 text-xs font-medium text-accent-legal transition hover:border-border-strong hover:bg-subtle"
              >
                New 6-Subject Mock Bar
              </button>
            </div>
          </div>
        </motion.div>
      </main>
    );
  }

  const spjiMeta = getSpjiMeta(activeQuestion.spjiSubjectId);
  const timerStateClass =
    remainingSeconds < 60
      ? "timer-danger border-status-alert/40 bg-[var(--status-alert-bg)] text-status-alert"
      : remainingSeconds < 300
      ? "border-status-caution/40 bg-[var(--status-caution-bg)] text-status-caution"
      : "border-border-default bg-subtle text-ink";

  return (
    <main className="flex h-screen flex-col overflow-hidden bg-canvas text-ink">
      {/* EXAMPLIFY MULTI-QUESTION TOP BAR */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-2.5 border-b border-border-default bg-surface px-3.5 sm:px-5">
        {/* Left: Exit + Session Title Badge */}
        <div className="flex min-w-0 items-center gap-2.5">
          {!focusMode && (
            <>
              <Link
                href="/subjects"
                className="flex shrink-0 items-center gap-1.5 rounded-[6px] px-2 py-1.5 text-xs font-medium text-ink-secondary transition hover:bg-subtle hover:text-ink"
                title="Exit booklet to subject library"
              >
                <ArrowLeft size={15} />
                <span className="hidden items-center gap-1.5 md:inline-flex">
                  <Scale size={14} className="text-accent-legal" />
                  <span>Exit</span>
                </span>
              </Link>

              <div className="h-5 w-px shrink-0 bg-border-default" />
            </>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`inline-flex shrink-0 items-center rounded-[4px] border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  sprint.kind === "MOCK_BAR_6"
                    ? "border-accent-legal/30 bg-subtle text-accent-legal"
                    : "border-border-default bg-subtle text-ink-secondary"
                }`}
              >
                {sprint.kind === "MOCK_BAR_6" ? "SPJI Mock Bar" : "Bar Sprint"}
              </span>
              {!focusMode && (
                <span className="hidden truncate text-xs font-semibold text-ink xl:inline">
                  {sprint.title}
                </span>
              )}
            </div>
            {!focusMode && (
              <p className="mt-0.5 hidden truncate text-[11px] text-ink-muted sm:block">
                Q{safeIndex + 1} of {questions.length} · {spjiMeta.shortTitle} (
                {spjiMeta.weight}%)
              </p>
            )}
          </div>
        </div>

        {/* Center: Examplify Question Navigator Strip (Desktop) */}
        <nav
          aria-label="Examplify question navigator"
          className="hidden items-center gap-1 rounded-[6px] border border-border-default bg-subtle p-1 lg:flex"
        >
          {sprint.questionIds.map((qid, idx) => {
            const draft = drafts[qid];
            const isAnswered = (draft?.answer ?? "").trim().length > 0;
            const isFlagged = Boolean(draft?.flagged);
            const isActive = idx === safeIndex;
            const qMeta = getQuestion(qid, customQuestions);

            return (
              <button
                key={qid}
                type="button"
                onClick={() => switchToQuestion(idx)}
                title={`Q${idx + 1} · ${qMeta.subject} · ${
                  isAnswered ? "Answered" : "Unanswered"
                }${isFlagged ? " · Flagged" : ""}`}
                className={`relative flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition ${
                  isActive
                    ? "text-accent-primary-fg"
                    : "text-ink-secondary hover:bg-surface hover:text-ink"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="sprint-nav-active-pill"
                    transition={springs.snappy}
                    className="absolute inset-0 rounded-[4px] bg-accent-primary"
                  />
                )}
                <span className="relative z-10 font-mono-tabular">
                  Q{idx + 1}
                </span>
                {isAnswered && (
                  <span
                    aria-label="Answered"
                    className={`relative z-10 h-1.5 w-1.5 rounded-[2px] ${
                      isActive ? "bg-status-pass" : "bg-status-pass"
                    }`}
                  />
                )}
                {isFlagged && (
                  <Flag
                    size={11}
                    aria-label="Flagged"
                    fill="currentColor"
                    className="relative z-10 text-status-caution"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Timer, Theme, Focus Mode, Flag Toggle, Scratchpad Toggle, Submit Booklet */}
        <div className="flex shrink-0 items-center gap-2">
          {/* Unified Countdown Timer */}
          <div
            className={`font-mono-tabular flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-xs font-medium sm:text-sm ${timerStateClass}`}
            title={
              sprint.mode === "LAW_SCHOOL"
                ? "Unified booklet timer (pauseable in Practice mode)"
                : "Strict SC Bar unified booklet countdown"
            }
          >
            <Clock3 size={14} />
            <span>{formatTime(remainingSeconds)}</span>
            {sprint.mode === "LAW_SCHOOL" && (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? "Resume timer" : "Pause timer"}
                className="ml-0.5 rounded-[4px] p-0.5 transition hover:bg-surface"
              >
                {paused ? <Play size={12} /> : <Pause size={12} />}
              </button>
            )}
          </div>

          {!focusMode && (
            <div className="hidden sm:block">
              <ThemeToggle compact layoutGroup="sprint-theme-pill" />
            </div>
          )}

          {/* Focus Mode Toggle */}
          <motion.button
            type="button"
            whileTap={tapScale}
            onClick={() => {
              setFocusMode((prev) => {
                const next = !prev;
                notify(
                  next
                    ? "Focus Mode enabled (⌘⇧F to exit)"
                    : "Focus Mode disabled",
                  { tone: "info" }
                );
                return next;
              });
            }}
            aria-pressed={focusMode}
            title={
              focusMode
                ? "Exit Focus Mode (⌘⇧F)"
                : "Enter Focus Mode (⌘⇧F)"
            }
            className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition ${
              focusMode
                ? "border-accent-legal bg-subtle text-accent-legal"
                : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:bg-subtle hover:text-ink"
            }`}
          >
            {focusMode ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span className="hidden xl:inline">
              {focusMode ? "Exit Focus" : "Focus"}
            </span>
          </motion.button>

          {/* Flag Question Toggle */}
          {!focusMode && (
            <motion.button
              type="button"
              whileTap={tapScale}
              onClick={toggleFlagActiveQuestion}
              aria-pressed={activeDraft.flagged}
              title={
                activeDraft.flagged
                  ? "Unflag this question"
                  : "Flag this question to revisit before submitting"
              }
              className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition ${
                activeDraft.flagged
                  ? "border-status-caution/40 bg-[var(--status-caution-bg)] text-status-caution"
                  : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:bg-subtle hover:text-ink"
              }`}
            >
              <Flag
                size={14}
                fill={activeDraft.flagged ? "currentColor" : "none"}
              />
              <span className="hidden sm:inline">
                {activeDraft.flagged ? "Flagged" : "Flag"}
              </span>
            </motion.button>
          )}

          {/* Scratchpad Toggle */}
          {!focusMode && (
            <motion.button
              type="button"
              whileTap={tapScale}
              onClick={() => setScratchOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition ${
                scratchOpen
                  ? "border-accent-legal bg-subtle text-accent-legal"
                  : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:bg-subtle hover:text-ink"
              }`}
            >
              <PanelRight size={14} />
              <span className="hidden md:inline">Scratchpad</span>
            </motion.button>
          )}

          {/* Submit Booklet */}
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={tapScale}
            transition={springs.snappy}
            onClick={() => {
              flushActiveEditorToDrafts();
              setConfirmOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-accent-primary px-3 py-1.5 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover sm:px-3.5"
          >
            <Send size={13} />
            <span className="hidden sm:inline">Submit Booklet</span>
            <span className="sm:hidden">Submit</span>
          </motion.button>
        </div>
      </header>

      {/* Mobile / Tablet Question Navigator Strip */}
      <div className="flex shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-border-default bg-surface px-4 py-2 lg:hidden">
        <div className="flex items-center gap-1.5">
          {sprint.questionIds.map((qid, idx) => {
            const draft = drafts[qid];
            const isAnswered = (draft?.answer ?? "").trim().length > 0;
            const isFlagged = Boolean(draft?.flagged);
            const isActive = idx === safeIndex;

            return (
              <button
                key={qid}
                type="button"
                onClick={() => switchToQuestion(idx)}
                className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition ${
                  isActive
                    ? "bg-accent-primary text-accent-primary-fg"
                    : "border border-border-default bg-subtle text-ink-secondary hover:text-ink"
                }`}
              >
                <span className="font-mono-tabular">Q{idx + 1}</span>
                {isAnswered && (
                  <span className="h-1.5 w-1.5 rounded-[2px] bg-status-pass" />
                )}
                {isFlagged && (
                  <Flag
                    size={10}
                    fill="currentColor"
                    className="text-status-caution"
                  />
                )}
              </button>
            );
          })}
        </div>
        <span className="font-mono-tabular shrink-0 text-[11px] font-medium text-ink-muted">
          {answeredCount}/{questions.length} answered
        </span>
      </div>

      {/* SPLIT-SCREEN EXAMPLIFY WORKSPACE */}
      <PanelGroup
        direction={isMobileLayout ? "vertical" : "horizontal"}
        className="min-h-0 flex-1"
      >
        {/* LEFT PANE: FACT PATTERN, CALL OF THE QUESTION & QUESTION NAV FOOTER */}
        <Panel
          defaultSize={48}
          minSize={30}
          className="relative flex flex-col overflow-hidden"
        >
          <div
            ref={factPaneRef}
            onMouseUp={handleFactSelection}
            onKeyUp={handleFactSelection}
            className="relative flex-1 overflow-y-auto px-6 py-7 sm:px-10 sm:py-9"
          >
            {/* Floating selection highlighter popover */}
            <AnimatePresence>
              {floatingPos && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.94, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: 4 }}
                  transition={springs.snappy}
                  style={{ top: floatingPos.top, left: floatingPos.left }}
                  className="absolute z-20 flex items-center gap-1 rounded-[6px] border border-border-strong bg-surface px-1.5 py-1 shadow-sm"
                >
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectHighlight("yellow")}
                    className="flex items-center gap-1.5 rounded-[4px] px-2 py-1 text-[11px] font-medium text-ink transition hover:bg-subtle"
                  >
                    <span className="h-2 w-2 rounded-[2px] bg-[var(--hl-yellow-border)]" />
                    Fact
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectHighlight("green")}
                    className="flex items-center gap-1.5 rounded-[4px] px-2 py-1 text-[11px] font-medium text-ink transition hover:bg-subtle"
                  >
                    <span className="h-2 w-2 rounded-[2px] bg-[var(--hl-green-border)]" />
                    Party
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectHighlight("pink")}
                    className="flex items-center gap-1.5 rounded-[4px] px-2 py-1 text-[11px] font-medium text-ink transition hover:bg-subtle"
                  >
                    <span className="h-2 w-2 rounded-[2px] bg-[var(--hl-pink-border)]" />
                    Issue
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mx-auto max-w-[64ch]">
              {/* Top Utility Strip: Subject Badge + Reading Size + Highlighter */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-border-default bg-surface px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink">
                    <span className={`h-2 w-2 rounded-[2px] ${spjiMeta.dot}`} />
                    Q{safeIndex + 1} · {spjiMeta.shortTitle} ({spjiMeta.weight}
                    %)
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Reading Size Aa -/+ */}
                  <div className="flex items-center rounded-[6px] border border-border-default bg-surface p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setFontSize((s) => (s === 20 ? 18 : 16))}
                      aria-label="Decrease reading size"
                      className="rounded-[4px] p-1.5 text-ink-secondary transition hover:bg-subtle hover:text-ink"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="px-1.5 text-[11px] font-medium text-ink-muted">
                      Aa
                    </span>
                    <button
                      type="button"
                      onClick={() => setFontSize((s) => (s === 16 ? 18 : 20))}
                      aria-label="Increase reading size"
                      className="rounded-[4px] p-1.5 text-ink-secondary transition hover:bg-subtle hover:text-ink"
                    >
                      <Plus size={12} />
                    </button>
                  </div>

                  {/* Yellow / Green / Pink Highlighter Controls */}
                  <div className="flex items-center gap-0.5 rounded-[6px] border border-border-default bg-surface p-0.5">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectHighlight("yellow")}
                      className="rounded-[4px] p-1.5 transition hover:bg-subtle"
                      title="Highlight Facts (Yellow)"
                    >
                      <Highlighter size={14} className="text-status-caution" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectHighlight("green")}
                      className="rounded-[4px] p-1.5 transition hover:bg-subtle"
                      title="Highlight Dates & Parties (Green)"
                    >
                      <Highlighter size={14} className="text-status-pass" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectHighlight("pink")}
                      className="rounded-[4px] p-1.5 transition hover:bg-subtle"
                      title="Highlight Issues & Exceptions (Pink)"
                    >
                      <Highlighter size={14} className="text-status-alert" />
                    </button>
                    <button
                      type="button"
                      onClick={clearAllHighlights}
                      disabled={activeDraft.highlights.length === 0}
                      className="rounded-[4px] p-1.5 text-ink-muted transition hover:bg-subtle hover:text-ink disabled:opacity-35"
                      title="Clear highlights on this question"
                    >
                      <Eraser size={14} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Judicial Fact Pattern Card — Single Paragraph, Blind Issue Spotting */}
              <div className="rounded-[6px] border border-border-default bg-surface p-7 sm:p-9">
                {activeDraft.flagged && (
                  <div className="mb-4 flex justify-end">
                    <span className="inline-flex items-center gap-1 rounded-[4px] border border-status-caution/40 bg-[var(--status-caution-bg)] px-2 py-0.5 text-[10px] font-semibold text-status-caution">
                      <Flag size={10} fill="currentColor" /> Flagged
                    </span>
                  </div>
                )}

                <p
                  ref={factRef}
                  style={{ fontSize: `${fontSize}px` }}
                  className="serif whitespace-pre-wrap leading-[1.85] text-ink"
                >
                  {displayFacts}
                </p>

                {!focusMode && (
                  <div className="mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-border-default pt-4 text-xs text-ink-muted">
                    <span>
                      Select text above to highlight Facts, Parties, or Issues
                    </span>
                    {activeDraft.highlights.length > 0 && (
                      <span className="font-mono-tabular font-medium text-accent-legal">
                        {activeDraft.highlights.length} highlight
                        {activeDraft.highlights.length > 1 ? "s" : ""} on Q
                        {safeIndex + 1}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {!focusMode && (
                <div className="mt-5 rounded-[6px] border border-border-default bg-subtle px-5 py-4">
                  <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-accent-legal">
                    <ShieldCheck size={12} /> Examiner&apos;s Instruction ·{" "}
                    {spjiMeta.daySchedule}
                  </p>
                  <p className="serif mt-1 text-sm italic leading-relaxed text-ink-secondary">
                    Follow strict ALAC discipline: begin with a categorical Yes or
                    No, cite the controlling Philippine law or doctrine, apply it
                    directly to every material fact, and conclude concisely.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* LEFT PANE FOOTER: PREVIOUS / NEXT QUESTION NAVIGATION */}
          {!focusMode && (
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border-default bg-surface px-5 py-3">
              <motion.button
                type="button"
                whileTap={tapScale}
                disabled={safeIndex === 0}
                onClick={() => switchToQuestion(safeIndex - 1)}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-border-strong hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={14} /> Previous Question
              </motion.button>

              <span className="font-mono-tabular text-xs font-medium text-ink-muted">
                Question {safeIndex + 1} of {questions.length}
              </span>

              {safeIndex < questions.length - 1 ? (
                <motion.button
                  type="button"
                  whileTap={tapScale}
                  onClick={() => switchToQuestion(safeIndex + 1)}
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-accent-primary px-3.5 py-1.5 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover"
                >
                  Next Question <ChevronRight size={14} />
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  whileTap={tapScale}
                  onClick={() => {
                    flushActiveEditorToDrafts();
                    setConfirmOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-accent-primary px-3.5 py-1.5 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover"
                >
                  Review &amp; Submit <Send size={13} />
                </motion.button>
              )}
            </div>
          )}
        </Panel>

        <PanelResizeHandle
          className={`group flex items-center justify-center border-border-default bg-subtle transition hover:bg-border-strong ${
            isMobileLayout ? "h-2.5 w-full border-y" : "w-2.5 border-x"
          }`}
        >
          {isMobileLayout ? (
            <GripHorizontal
              size={14}
              className="text-ink-muted transition group-hover:text-ink"
            />
          ) : (
            <GripVertical
              size={14}
              className="text-ink-muted transition group-hover:text-ink"
            />
          )}
        </PanelResizeHandle>

        {/* RIGHT PANE: EXAMPLIFY ESSAY EDITOR */}
        <Panel
          defaultSize={52}
          minSize={32}
          className="overflow-hidden bg-surface"
        >
          <div className="flex h-full flex-col">
            {/* Formatting Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-default px-6 py-2.5">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormat("bold")}
                  aria-label="Bold"
                  className={`rounded-[4px] p-1.5 transition ${
                    activeFormats.bold
                      ? "bg-subtle text-accent-legal"
                      : "text-ink-secondary hover:bg-subtle hover:text-ink"
                  }`}
                >
                  <Bold size={15} />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormat("italic")}
                  aria-label="Italic"
                  className={`rounded-[4px] p-1.5 transition ${
                    activeFormats.italic
                      ? "bg-subtle text-accent-legal"
                      : "text-ink-secondary hover:bg-subtle hover:text-ink"
                  }`}
                >
                  <Italic size={15} />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormat("underline")}
                  aria-label="Underline"
                  className={`rounded-[4px] p-1.5 transition ${
                    activeFormats.underline
                      ? "bg-subtle text-accent-legal"
                      : "text-ink-secondary hover:bg-subtle hover:text-ink"
                  }`}
                >
                  <Underline size={15} />
                </button>

                <div className="mx-2 h-4 w-px bg-border-default" />

                <button
                  type="button"
                  onClick={clearEditorDraft}
                  disabled={!activeDraft.answer.trim()}
                  title="Clear current question draft"
                  className="inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-xs font-medium text-ink-muted transition hover:bg-subtle hover:text-ink disabled:opacity-35"
                >
                  <RotateCcw size={13} /> Clear
                </button>

                {sprint.mode === "LAW_SCHOOL" && !focusMode && (
                  <button
                    type="button"
                    onClick={() => setGuideOpen((v) => !v)}
                    className={`ml-1 inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-xs font-medium transition ${
                      guideOpen
                        ? "border-accent-legal bg-subtle text-accent-legal"
                        : "border-border-default bg-surface text-ink-secondary hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    <ListChecks size={13} /> ALAC Guide
                  </button>
                )}
              </div>

              <div className="font-mono-tabular flex items-center gap-3 text-xs text-ink-muted">
                <span className="hidden rounded-[4px] border border-border-default bg-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary sm:inline">
                  {answeredCount}/{questions.length} answered
                </span>
                <span>
                  <strong className="text-ink">{wordCount}</strong> words
                </span>
              </div>
            </div>

            {/* Optional Practice Mode Live ALAC Checklist */}
            <AnimatePresence initial={false}>
              {sprint.mode === "LAW_SCHOOL" && guideOpen && !focusMode && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={springs.smooth}
                  className="overflow-hidden border-b border-border-default bg-canvas"
                >
                  <div className="flex flex-wrap items-center gap-2 px-6 py-2.5">
                    {alacChecklist.map((item) => (
                      <span
                        key={item.label}
                        className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-[11px] font-medium transition ${
                          item.done
                            ? "border-status-pass/30 bg-[var(--status-pass-bg)] text-status-pass"
                            : "border-border-default bg-surface text-ink-muted"
                        }`}
                      >
                        {item.done ? (
                          <Check size={11} />
                        ) : (
                          <span className="h-1.5 w-1.5 rounded-[2px] bg-border-strong" />
                        )}
                        {item.label}
                      </span>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* ContentEditable Examplify Writing Area */}
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              onInput={(e) => {
                const nextText = normalizeEditorText(e.currentTarget.innerText);
                updateQuestionDraft(activeQuestionId, (curr) => ({
                  ...curr,
                  answer: nextText,
                }));
              }}
              onKeyUp={refreshFormatStates}
              onMouseUp={refreshFormatStates}
              style={{ fontSize: `${fontSize}px` }}
              className="serif flex-1 overflow-y-auto whitespace-pre-wrap px-7 py-8 leading-[1.85] text-ink outline-none sm:px-11 sm:py-10"
              data-placeholder={`Answer Q${safeIndex + 1} (${activeQuestion.subject}) here… Begin with a categorical Yes or No, cite controlling Philippine law, apply it to the material facts, and conclude.`}
            />

            {!focusMode && (
              <div className="flex items-center justify-between border-t border-border-default bg-canvas px-6 py-2 text-[11px] text-ink-muted">
                <span>
                  Examplify booklet · Q{safeIndex + 1} draft isolated · Spellcheck
                  disabled
                </span>
                <span className="font-mono-tabular">
                  {savedAt === "Booklet ready" || savedAt === "Auto-saved"
                    ? savedAt
                    : `Saved · ${savedAt}`}
                </span>
              </div>
            )}
          </div>
        </Panel>
      </PanelGroup>

      {/* PER-QUESTION SPRING SCRATCHPAD DRAWER */}
      <AnimatePresence>
        {scratchOpen && (
          <motion.aside
            initial={{ opacity: 0, x: 32, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.96 }}
            transition={springs.sheet}
            className="fixed right-3 top-[68px] z-30 w-[340px] max-w-[calc(100vw-1.5rem)] rounded-[12px] border border-border-strong bg-surface p-4 shadow-md sm:right-5 sm:p-5"
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  Q{safeIndex + 1} Issue Scratchpad
                </h2>
                <p className="text-[11px] text-ink-muted">
                  {spjiMeta.shortTitle} · Not graded · Saved per question
                </p>
              </div>
              <button
                type="button"
                onClick={() => setScratchOpen(false)}
                aria-label="Close scratchpad"
                className="rounded-[4px] p-1.5 text-ink-muted transition hover:bg-subtle hover:text-ink"
              >
                <X size={16} />
              </button>
            </div>
            <textarea
              value={activeDraft.scratchpad}
              onChange={(e) => {
                const value = e.target.value;
                updateQuestionDraft(activeQuestionId, (curr) => ({
                  ...curr,
                  scratchpad: value,
                }));
              }}
              placeholder="A: Yes/No&#10;L: Codal article / SC doctrine&#10;A: Material facts ...&#10;C: Legal remedy ..."
              className="h-60 w-full resize-none rounded-[6px] border border-border-default bg-canvas p-3.5 text-sm leading-relaxed text-ink outline-none placeholder:text-ink-muted focus:border-accent-legal"
            />
            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  updateQuestionDraft(activeQuestionId, (curr) => ({
                    ...curr,
                    scratchpad: "",
                  }))
                }
                className="text-xs font-medium text-ink-muted transition hover:text-ink"
              >
                Clear notes
              </button>
              <motion.button
                type="button"
                whileTap={tapScale}
                onClick={appendScratchpadToDraft}
                className="inline-flex items-center gap-1.5 rounded-[6px] bg-accent-primary px-3.5 py-2 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover"
              >
                <FilePlus2 size={13} /> Append to Q{safeIndex + 1}
              </motion.button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* SUBMIT BOOKLET CONFIRMATION MODAL */}
      <AnimatePresence>
        {confirmOpen && (
          <motion.div
            variants={modalBackdrop}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => !submitting && setConfirmOpen(false)}
            className="fixed inset-0 z-40 grid place-items-center bg-black/45 p-5"
          >
            <motion.div
              variants={modalSurface}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-[6px] border border-border-strong bg-surface p-7 shadow-lg"
            >
              <div className="inline-flex items-center gap-2 rounded-[4px] border border-border-default bg-subtle px-2.5 py-1 text-xs font-medium text-ink-secondary">
                <CheckCircle2 size={14} className="text-accent-legal" /> {sprint.title}
              </div>
              <h2 className="serif mt-3 text-2xl font-semibold tracking-[-0.02em] text-ink">
                Submit entire exam booklet?
              </h2>
              <p className="mt-2 text-sm leading-6 text-ink-secondary">
                All{" "}
                <strong className="text-ink">
                  {questions.length} questions
                </strong>{" "}
                will be graded in parallel across all 4 ALAC pillars
                {sprint.kind === "MOCK_BAR_6"
                  ? " and combined into your official weighted SPJI Bar GWA."
                  : " and compiled into your consolidated sprint report card."}
              </p>

              {/* Booklet Summary Stats */}
              <div className="mt-5 grid grid-cols-3 gap-2.5 rounded-[6px] border border-border-default bg-canvas p-3.5 text-center">
                <div>
                  <p className="font-mono-tabular text-lg font-semibold text-ink">
                    {answeredCount} of {questions.length}
                  </p>
                  <p className="text-[11px] text-ink-muted">answered</p>
                </div>
                <div>
                  <p
                    className={`font-mono-tabular text-lg font-semibold ${
                      flaggedCount > 0 ? "text-status-caution" : "text-ink"
                    }`}
                  >
                    {flaggedCount}
                  </p>
                  <p className="text-[11px] text-ink-muted">flagged</p>
                </div>
                <div>
                  <p className="font-mono-tabular text-lg font-semibold text-ink">
                    {formatTime(remainingSeconds)}
                  </p>
                  <p className="text-[11px] text-ink-muted">remaining</p>
                </div>
              </div>

              {/* Per-Question Quick Jump Checklist */}
              <div className="mt-4 max-h-44 space-y-1.5 overflow-y-auto pr-1">
                {sprint.questionIds.map((qid, idx) => {
                  const q = getQuestion(qid, customQuestions);
                  const d = drafts[qid];
                  const hasAnswer = (d?.answer ?? "").trim().length > 0;
                  const isFlagged = Boolean(d?.flagged);
                  const words = (d?.answer ?? "").trim()
                    ? (d?.answer ?? "").trim().split(/\s+/).length
                    : 0;

                  return (
                    <button
                      key={qid}
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setConfirmOpen(false);
                        switchToQuestion(idx);
                      }}
                      className="flex w-full items-center justify-between rounded-[6px] border border-border-default bg-canvas px-3 py-2 text-left text-xs transition hover:border-border-strong hover:bg-subtle disabled:opacity-60"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="font-mono-tabular font-semibold text-accent-legal">
                          Q{idx + 1}
                        </span>
                        <span className="truncate font-medium text-ink">
                          {q.subject}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {isFlagged && (
                          <span className="inline-flex items-center gap-1 rounded-[4px] border border-status-caution/30 bg-[var(--status-caution-bg)] px-2 py-0.5 text-[10px] font-semibold text-status-caution">
                            <Flag size={9} fill="currentColor" /> Flagged
                          </span>
                        )}
                        <span
                          className={`font-mono-tabular rounded-[4px] px-2 py-0.5 text-[10px] font-semibold ${
                            hasAnswer
                              ? "bg-[var(--status-pass-bg)] text-status-pass"
                              : "bg-[var(--status-alert-bg)] text-status-alert"
                          }`}
                        >
                          {hasAnswer ? `${words}w` : "Unanswered"}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {submitting && (
                <div className="mt-4 flex items-center gap-2.5 rounded-[6px] border border-border-default bg-subtle px-4 py-3 text-xs font-medium text-ink">
                  <Scale
                    size={15}
                    className="shrink-0 animate-pulse text-accent-legal"
                  />
                  <span>{gradingProgressText}</span>
                </div>
              )}

              <div className="mt-6 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmOpen(false)}
                  className="rounded-[6px] border border-border-default bg-surface px-4 py-2 text-xs font-medium text-ink transition hover:bg-subtle disabled:opacity-50"
                >
                  Return to Booklet
                </button>
                <motion.button
                  type="button"
                  whileTap={tapScale}
                  disabled={submitting}
                  onClick={handleSubmitBooklet}
                  className="inline-flex items-center gap-2 rounded-[6px] bg-accent-primary px-5 py-2 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover disabled:opacity-60"
                >
                  <Send size={13} />
                  {submitting
                    ? "Grading Booklet…"
                    : `Grade All ${questions.length} Answers`}
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
