"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Bold,
  BookText,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eraser,
  ExternalLink,
  FilePlus2,
  Flag,
  GripVertical,
  Highlighter,
  Italic,
  ListChecks,
  Loader2,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  PanelLeft,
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
import { useUpgrade } from "@/components/billing/UpgradeProvider";
import { CodalDrawer } from "@/components/CodalDrawer";
import { AlacChecklistBar } from "@/components/exam/AlacChecklistBar";
import {
  deleteExamDraft,
  generateAttemptId,
  loadExamDraft,
  saveAuthResumeDraft,
  saveExamDraft,
} from "@/components/exam/draft-storage";
import {
  buildClientQuestionPayload,
  buildFullQuestionText,
  computeAlacChecklist,
  countWords,
  formatResetTime,
  handlePlainTextPaste,
  readEditorPlainText,
  writeEditorPlainText,
} from "@/components/exam/exam-helpers";
import { GradingLoadingPanel } from "@/components/exam/GradingLoadingPanel";
import { HighlightedFactPattern } from "@/components/exam/HighlightedFactPattern";
import { useMascot } from "@/components/mascot/MascotProvider";
import { useSession } from "@/components/session/SessionProvider";
import { ThemeToggle } from "@/components/ThemeProvider";
import { Dialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import { ApiError, api } from "@/lib/api/client";
import { addHighlight, formatTime, tickTime } from "@/lib/exam-utils";
import { springs } from "@/lib/motion";
import { useStudyStore } from "@/lib/store";
import {
  getQuestionsBySpjiSubject,
  sampleQuestions,
} from "@/lib/syllabus/ph-subjects";
import type {
  ExamMode,
  ExamQuestion,
  Highlight,
  HighlightColor,
} from "@/lib/types/domain";

interface FloatingToolbarPos {
  top: number;
  left: number;
}

interface NavQuestionItem {
  id: string;
  label: string;
}

export default function ExamRoom({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const { notify } = useAppFeedback();
  const { setExamMode } = useMascot();
  const { setUsage } = useSession();
  const { openUpgrade } = useUpgrade();

  useEffect(() => {
    setExamMode(true);
    return () => setExamMode(false);
  }, [setExamMode]);

  const activeUserId = useStudyStore((s) => s.activeUserId);
  const profile = useStudyStore((s) => s.profile);
  const attempts = useStudyStore((s) => s.attempts);
  const customQuestions = useStudyStore((s) => s.customQuestions);
  const flaggedQuestionIds = useStudyStore((s) => s.flaggedQuestionIds);
  const toggleFlagQuestion = useStudyStore((s) => s.toggleFlagQuestion);
  const saveAttempt = useStudyStore((s) => s.saveAttempt);
  const addCustomQuestion = useStudyStore((s) => s.addCustomQuestion);
  const resolveQuestion = useStudyStore((s) => s.resolveQuestion);

  const localQuestion = resolveQuestion(sessionId);

  const [fetchedQuestion, setFetchedQuestion] = useState<ExamQuestion | null>(
    null
  );
  const [questionLoading, setQuestionLoading] = useState(!localQuestion);
  const [questionNotFound, setQuestionNotFound] = useState(false);
  const [questionError, setQuestionError] = useState<ApiError | null>(null);
  const [questionReloadSeq, setQuestionReloadSeq] = useState(0);

  // Resolve question from store/bank first; otherwise fetch from api.question(id).
  useEffect(() => {
    if (localQuestion) {
      setFetchedQuestion(null);
      setQuestionLoading(false);
      setQuestionNotFound(false);
      setQuestionError(null);
      return;
    }

    let cancelled = false;
    setQuestionLoading(true);
    setQuestionNotFound(false);
    setQuestionError(null);

    api
      .question(sessionId)
      .then((res) => {
        if (cancelled) return;
        setFetchedQuestion(res.question);
        setQuestionLoading(false);
      })
      .catch((cause) => {
        if (cancelled) return;
        const apiErr =
          cause instanceof ApiError
            ? cause
            : new ApiError({
                code: "internal",
                message: "Could not load this question. Please try again.",
                status: 0,
                retryable: true,
              });
        if (apiErr.code === "not_found" || apiErr.status === 404) {
          setQuestionNotFound(true);
        } else {
          setQuestionError(apiErr);
        }
        setQuestionLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionId, localQuestion, questionReloadSeq]);

  const question = localQuestion ?? fetchedQuestion;

  // Navigation neighbors: bank questions for bundled problems, or corpus list via api.questions for corpus problems.
  const isBundledBankQuestion = useMemo(
    () => Boolean(question && sampleQuestions.some((q) => q.id === question.id)),
    [question]
  );

  const [corpusNeighbors, setCorpusNeighbors] = useState<NavQuestionItem[] | null>(
    null
  );

  useEffect(() => {
    if (!question || isBundledBankQuestion) {
      setCorpusNeighbors(null);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    async function loadCorpusNeighbors() {
      if (!question) return;
      try {
        const primary = await api.questions(
          {
            subject: question.spjiSubjectId,
            source: question.sourceType,
            year: question.barYear,
            limit: 50,
          },
          controller.signal
        );
        if (cancelled) return;

        let list = primary.questions;
        if (!list.some((item) => item.id === question.id)) {
          const broader = await api.questions(
            {
              subject: question.spjiSubjectId,
              limit: 50,
            },
            controller.signal
          );
          if (cancelled) return;
          if (broader.questions.some((item) => item.id === question.id)) {
            list = broader.questions;
          }
        }

        if (list.some((item) => item.id === question.id)) {
          setCorpusNeighbors(
            list.map((item, idx) => ({
              id: item.id,
              label:
                item.questionNumber != null
                  ? `Question ${item.questionNumber}`
                  : `Question ${idx + 1}`,
            }))
          );
        } else {
          setCorpusNeighbors([
            {
              id: question.id,
              label:
                question.questionNumber != null
                  ? `Question ${question.questionNumber}`
                  : "Question 1",
            },
          ]);
        }
      } catch {
        if (!cancelled) {
          setCorpusNeighbors([
            {
              id: question.id,
              label:
                question.questionNumber != null
                  ? `Question ${question.questionNumber}`
                  : "Question 1",
            },
          ]);
        }
      }
    }

    void loadCorpusNeighbors();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [question, isBundledBankQuestion]);

  const navQuestions: NavQuestionItem[] = useMemo(() => {
    if (!question) return [];
    if (isBundledBankQuestion) {
      return getQuestionsBySpjiSubject(question.spjiSubjectId, customQuestions).map(
        (q, idx) => ({
          id: q.id,
          label: `Question ${idx + 1}`,
        })
      );
    }
    if (corpusNeighbors && corpusNeighbors.length > 0) {
      return corpusNeighbors;
    }
    return [
      {
        id: question.id,
        label:
          question.questionNumber != null
            ? `Question ${question.questionNumber}`
            : "Question 1",
      },
    ];
  }, [question, isBundledBankQuestion, customQuestions, corpusNeighbors]);

  const subjectIndex = Math.max(
    0,
    navQuestions.findIndex((q) => q.id === question?.id)
  );
  const prevQuestion =
    subjectIndex > 0 ? navQuestions[subjectIndex - 1] : null;
  const nextQuestion =
    subjectIndex < navQuestions.length - 1
      ? navQuestions[subjectIndex + 1]
      : null;

  const gradedQuestionIds = useMemo(
    () => new Set(attempts.filter((a) => a.evaluation).map((a) => a.questionId)),
    [attempts]
  );
  const flaggedSet = useMemo(
    () => new Set(flaggedQuestionIds),
    [flaggedQuestionIds]
  );

  const initialSeconds = Math.max(
    60,
    (Number(profile?.timerMinutes) || 12) * 60
  );

  const [mode, setMode] = useState<ExamMode>(profile.defaultMode);
  const [seconds, setSeconds] = useState(initialSeconds);
  const [paused, setPaused] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarFilter, setSidebarFilter] = useState<"all" | "flagged">("all");
  const [isCompactViewport, setIsCompactViewport] = useState(false);
  const [mobilePane, setMobilePane] = useState<"facts" | "answer">("facts");
  const [answer, setAnswer] = useState("");
  const [scratchpad, setScratchpad] = useState("");
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [scratchOpen, setScratchOpen] = useState(false);
  const [codalsOpen, setCodalsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [timeUpTriggered, setTimeUpTriggered] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<ApiError | null>(null);
  const [fontSize, setFontSize] = useState<16 | 18 | 20>(18);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle"
  );
  const [savedAt, setSavedAt] = useState<string>("Not saved yet");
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
  const hydratedDraftRef = useRef(false);
  const clearedAfterGradeRef = useRef(false);
  const pendingAttemptIdRef = useRef<string | undefined>(undefined);
  const latestStateRef = useRef({
    answer: "",
    scratchpad: "",
    highlights: [] as Highlight[],
    seconds: initialSeconds,
    userId: activeUserId,
    targetId: sessionId,
  });
  const lastTimerCheckpointRef = useRef<number>(initialSeconds);

  useEffect(() => {
    latestStateRef.current = {
      answer,
      scratchpad,
      highlights,
      seconds,
      userId: activeUserId,
      targetId: sessionId,
    };
  }, [answer, scratchpad, highlights, seconds, activeUserId, sessionId]);

  const persistDraftNow = useCallback((overrideAttemptId?: string) => {
    if (!hydratedDraftRef.current || clearedAfterGradeRef.current) return false;
    const snap = latestStateRef.current;
    const attemptId = overrideAttemptId ?? pendingAttemptIdRef.current;
    const ok = saveExamDraft(snap.userId, snap.targetId, {
      answer: snap.answer,
      scratchpad: snap.scratchpad,
      highlights: snap.highlights,
      remainingSeconds: snap.seconds,
      attemptId,
    });
    if (ok) {
      lastTimerCheckpointRef.current = snap.seconds;
      setSavedAt(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
      setSaveState("saved");
    }
    return ok;
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const update = () => {
      setIsCompactViewport(mq.matches);
      if (mq.matches) setSidebarOpen(false);
    };
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Preserve editor content if viewport crosses the 1024px breakpoint
  useEffect(() => {
    if (editorRef.current && readEditorPlainText(editorRef.current) !== answer) {
      writeEditorPlainText(editorRef.current, answer);
    }
  }, [isCompactViewport, answer]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey) {
        const key = e.key.toLowerCase();
        if (key === "f") {
          e.preventDefault();
          setFocusMode((v) => !v);
        } else if (key === "s") {
          e.preventDefault();
          setScratchOpen((v) => !v);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramMode = params.get("mode");
    if (paramMode === "LAW_SCHOOL" || paramMode === "SC_BAR") {
      setMode(paramMode);
      if (paramMode === "LAW_SCHOOL") setGuideOpen(true);
    }
  }, []);

  // Restore saved draft (including remainingSeconds and pending attemptId).
  useEffect(() => {
    if (!question) return;
    hydratedDraftRef.current = false;
    clearedAfterGradeRef.current = false;
    setSubmitError(null);
    setTimeUpTriggered(false);

    const draft = loadExamDraft(activeUserId, sessionId);
    if (draft) {
      setAnswer(draft.answer);
      setScratchpad(draft.scratchpad);
      setHighlights(draft.highlights);
      pendingAttemptIdRef.current = draft.attemptId;
      const restoredSeconds =
        typeof draft.remainingSeconds === "number"
          ? Math.min(initialSeconds, Math.max(0, draft.remainingSeconds))
          : initialSeconds;
      setSeconds(restoredSeconds);
      lastTimerCheckpointRef.current = restoredSeconds;
      writeEditorPlainText(editorRef.current, draft.answer);
      setSavedAt("Restored draft");
      setSaveState("saved");
    } else {
      setAnswer("");
      setScratchpad("");
      setHighlights([]);
      pendingAttemptIdRef.current = undefined;
      setSeconds(initialSeconds);
      lastTimerCheckpointRef.current = initialSeconds;
      writeEditorPlainText(editorRef.current, "");
      setSavedAt("Not saved yet");
      setSaveState("idle");
    }
    hydratedDraftRef.current = true;
  }, [sessionId, activeUserId, question, initialSeconds]);

  // Countdown timer
  useEffect(() => {
    if (!question || paused || confirmOpen || submitting) return;
    const id = setInterval(() => setSeconds((s) => tickTime(s)), 1000);
    return () => clearInterval(id);
  }, [question, paused, confirmOpen, submitting]);

  // Auto-open Time is up dialog at 0:00 while keeping text intact.
  useEffect(() => {
    if (!question) return;
    if (seconds === 0 && !timeUpTriggered && !submitting) {
      setTimeUpTriggered(true);
      setConfirmOpen(true);
      persistDraftNow();
      notify("Time is up. Your answer is saved and ready to submit.", {
        tone: "info",
      });
    }
  }, [question, seconds, timeUpTriggered, submitting, persistDraftNow, notify]);

  // Debounced autosave on answer, scratchpad, or highlight changes.
  useEffect(() => {
    if (!question || !hydratedDraftRef.current || clearedAfterGradeRef.current) {
      return;
    }
    setSaveState("saving");
    const id = setTimeout(() => {
      persistDraftNow();
    }, 600);
    return () => clearTimeout(id);
  }, [answer, scratchpad, highlights, question, persistDraftNow]);

  // Periodic timer checkpoint every 5 seconds so refreshes resume the clock.
  useEffect(() => {
    if (!question || !hydratedDraftRef.current || clearedAfterGradeRef.current) {
      return;
    }
    if (
      seconds % 5 === 0 &&
      seconds !== lastTimerCheckpointRef.current
    ) {
      persistDraftNow();
    }
  }, [seconds, question, persistDraftNow]);

  // Save on visibilitychange, pagehide, and unmount.
  useEffect(() => {
    if (!question) return;
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        persistDraftNow();
      }
    };
    const handlePageHide = () => {
      persistDraftNow();
    };
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      persistDraftNow();
    };
  }, [question, persistDraftNow]);

  const wordCount = useMemo(() => countWords(answer), [answer]);
  const alacChecklist = useMemo(() => computeAlacChecklist(answer), [answer]);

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
        rect.top - containerRect.top + factPaneRef.current.scrollTop - 46
      ),
      left: Math.min(
        containerRect.width - 150,
        Math.max(16, rect.left - containerRect.left + rect.width / 2 - 96)
      ),
    });
  }

  function selectHighlight(color: HighlightColor) {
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
    setHighlights((prev) =>
      addHighlight(prev, { start, end: start + text.length, color, text })
    );
    selection.removeAllRanges();
    setFloatingPos(null);
  }

  function clearAllHighlights() {
    if (!highlights.length) return;
    const backup = highlights;
    setHighlights([]);
    notify("Highlights cleared", {
      tone: "info",
      actionLabel: "Undo",
      onAction: () => setHighlights(backup),
    });
  }

  function clearEditorDraft() {
    if (!answer.trim()) return;
    const backup = answer;
    setAnswer("");
    writeEditorPlainText(editorRef.current, "");
    notify("Draft cleared", {
      tone: "info",
      actionLabel: "Undo",
      onAction: () => {
        setAnswer(backup);
        writeEditorPlainText(editorRef.current, backup);
      },
    });
  }

  function appendScratchpadToDraft() {
    if (!scratchpad.trim()) {
      notify("Write an outline in your scratchpad first", { tone: "info" });
      return;
    }
    const next = answer.trim()
      ? `${answer.trim()}\n\n${scratchpad.trim()}`
      : scratchpad.trim();
    setAnswer(next);
    writeEditorPlainText(editorRef.current, next);
    setScratchOpen(false);
    notify("Outline appended to your essay draft");
  }

  function handleModeChange(nextMode: ExamMode) {
    setMode(nextMode);
    if (nextMode === "SC_BAR") {
      setPaused(false);
      setGuideOpen(false);
      notify("Strict SC Bar Mode active. Examplify rules enforced.", {
        tone: "info",
      });
    } else {
      setGuideOpen(true);
      notify("Practice Mode active. ALAC checklist and Codals unlocked.");
    }
  }

  const handleSubmitGrade = useCallback(async () => {
    if (!question || submitting) return;

    const currentText = editorRef.current
      ? readEditorPlainText(editorRef.current)
      : answer;
    if (currentText !== answer) {
      setAnswer(currentText);
    }

    // Generate the attemptId once, persist it in the draft BEFORE the request,
    // and reuse it on every retry so the server can de-duplicate.
    const attemptId = pendingAttemptIdRef.current ?? generateAttemptId();
    pendingAttemptIdRef.current = attemptId;

    const latestSeconds = latestStateRef.current.seconds;
    saveExamDraft(activeUserId, sessionId, {
      answer: currentText,
      scratchpad: latestStateRef.current.scratchpad,
      highlights: latestStateRef.current.highlights,
      remainingSeconds: latestSeconds,
      attemptId,
    });

    setConfirmOpen(false);
    setSubmitError(null);
    setSubmitting(true);

    try {
      const response = await api.grade({
        attemptId,
        questionId: question.id,
        question: buildClientQuestionPayload(question),
        answer: currentText,
        scratchpad: latestStateRef.current.scratchpad,
        highlights: latestStateRef.current.highlights,
        timeSpentSeconds: Math.max(1, initialSeconds - latestSeconds),
        mode,
      });

      if (!isBundledBankQuestion) {
        addCustomQuestion(question);
      }
      saveAttempt(response.attempt);
      clearedAfterGradeRef.current = true;
      pendingAttemptIdRef.current = undefined;
      deleteExamDraft(activeUserId, sessionId);
      setUsage(response.usage);
      router.push(`/review/${response.attempt.id}`);
    } catch (cause) {
      const apiErr =
        cause instanceof ApiError
          ? cause
          : new ApiError({
              code: "internal",
              message:
                "Could not grade your answer. Your draft is safe on this device.",
              status: 0,
              retryable: true,
            });
      setSubmitError(apiErr);
      setSubmitting(false);

      if (apiErr.code === "quota_exceeded") {
        openUpgrade(apiErr);
      } else if (apiErr.code === "unauthenticated") {
        saveAuthResumeDraft(sessionId, {
          answer: currentText,
          scratchpad: latestStateRef.current.scratchpad,
          highlights: latestStateRef.current.highlights,
          remainingSeconds: latestSeconds,
          attemptId,
        });
      }
    }
  }, [
    question,
    submitting,
    answer,
    activeUserId,
    sessionId,
    initialSeconds,
    mode,
    isBundledBankQuestion,
    addCustomQuestion,
    saveAttempt,
    setUsage,
    router,
    openUpgrade,
  ]);

  const fullQuestionText = useMemo(
    () => (question ? buildFullQuestionText(question) : ""),
    [question]
  );

  // Loading skeleton while fetching a non-bank question
  if (questionLoading) {
    return (
      <main className="flex h-screen h-[100dvh] flex-col overflow-hidden bg-canvas text-ink">
        <header className="apple-chrome safe-pt flex h-14 shrink-0 items-center justify-between border-b border-border-default px-4 sm:px-6">
          <Skeleton className="h-6 w-48" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-24" />
          </div>
        </header>
        <SkeletonGroup
          label="Loading exam question"
          className="grid flex-1 gap-4 p-5 lg:grid-cols-2 lg:p-8"
        >
          <div className="apple-card space-y-4 p-6">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-4/6" />
          </div>
          <div className="apple-card space-y-4 p-6">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </SkeletonGroup>
      </main>
    );
  }

  // Clear not-found state (never substitute another question)
  if (questionNotFound) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-4 py-12 text-ink">
        <div className="apple-card w-full max-w-lg p-6 sm:p-8">
          <EmptyState
            title="Question not found"
            mascot="idle"
            action={
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
                <Link
                  href="/subjects"
                  className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 text-xs font-semibold sm:min-h-[36px]"
                >
                  Browse subjects
                </Link>
                <Link
                  href="/"
                  className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 text-xs font-semibold sm:min-h-[36px]"
                >
                  Back to overview
                </Link>
              </div>
            }
          >
            No Bar question matches &ldquo;{sessionId}&rdquo;. It may have been
            removed or the link is incomplete.
          </EmptyState>
        </div>
      </main>
    );
  }

  // Question fetch failure
  if (questionError || !question) {
    const loginHref = `/login?next=${encodeURIComponent(`/exam/${sessionId}`)}`;
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-4 py-12 text-ink">
        <div className="apple-card w-full max-w-lg space-y-4 p-6 sm:p-8">
          <h1 className="text-lg font-semibold text-ink">
            Could not load this question
          </h1>
          <Notice
            tone="error"
            onRetry={
              questionError?.retryable
                ? () => setQuestionReloadSeq((n) => n + 1)
                : undefined
            }
            action={
              questionError?.code === "unauthenticated" ? (
                <Link
                  href={loginHref}
                  className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center px-3.5 text-xs font-semibold sm:min-h-[34px]"
                >
                  Sign in
                </Link>
              ) : undefined
            }
          >
            {questionError?.message ?? "We could not load this exam question."}
          </Notice>
          <div className="flex items-center gap-3 text-xs">
            <Link
              href="/subjects"
              className="font-medium text-accent-primary hover:underline"
            >
              Back to subject library
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const timerStateClass =
    seconds < 60
      ? "timer-danger border-status-alert bg-[var(--status-alert-bg)] text-status-alert"
      : seconds < 180
        ? "border-status-caution bg-[var(--status-caution-bg)] text-status-caution"
        : "border-border-default bg-canvas text-ink";

  const subjectFlaggedCount = navQuestions.filter((q) =>
    flaggedSet.has(q.id)
  ).length;
  const isCurrentFlagged = flaggedSet.has(question.id);

  function handleToggleFlag() {
    if (!question) return;
    const willFlag = !isCurrentFlagged;
    toggleFlagQuestion(question.id);
    notify(
      willFlag
        ? `Flagged Question ${subjectIndex + 1} to revisit later`
        : `Removed flag from Question ${subjectIndex + 1}`,
      { tone: "info" }
    );
  }

  function goToQuestion(targetId: string) {
    persistDraftNow();
    router.push(
      `/exam/${encodeURIComponent(targetId)}${mode === "LAW_SCHOOL" ? "?mode=LAW_SCHOOL" : ""}`
    );
  }

  const savedStatusText =
    saveState === "saving"
      ? "Saving..."
      : savedAt === "Not saved yet" || savedAt === "Restored draft"
        ? savedAt
        : `Saved ${savedAt}`;

  const resetLabel = formatResetTime(submitError?.resetAt);
  const loginNextHref = `/login?next=${encodeURIComponent(`/exam/${sessionId}`)}`;

  return (
    <main className="flex h-screen h-[100dvh] flex-col overflow-hidden bg-canvas text-ink">
      {/* FROSTED APPLE EXAM TOP BAR */}
      <header className="apple-chrome safe-pt flex min-h-[56px] shrink-0 items-center justify-between gap-2 border-b border-border-default px-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {!focusMode && (
            <>
              <Link
                href="/subjects"
                className="flex shrink-0 items-center gap-1.5 rounded-[4px] px-2 py-1 text-xs font-medium text-ink-secondary transition hover:bg-subtle hover:text-ink"
                title="Exit to subject library"
              >
                <ArrowLeft size={14} />
                <span className="hidden items-center gap-1.5 sm:inline-flex">
                  <Scale size={14} className="text-accent-legal" />
                  <span className="font-semibold text-ink">JurisForge</span>
                </span>
              </Link>
              <div className="h-5 w-px bg-border-default" />
            </>
          )}
          <div className="flex min-w-0 items-center gap-2.5">
            {!focusMode && navQuestions.length > 1 && (
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                aria-label="Toggle questions sidebar"
                title="Toggle questions sidebar"
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border px-2.5 text-xs font-medium transition ${
                  sidebarOpen
                    ? "border-accent-primary/40 bg-accent-soft text-accent-primary"
                    : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                }`}
              >
                <PanelLeft size={14} />
                <span className="hidden md:inline">Questions</span>
              </button>
            )}
            <div className="min-w-0">
              <p className="truncate font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                {question.subject}
                {focusMode ? " · FOCUS" : ""}
              </p>
              <p className="truncate font-mono-tabular text-xs font-semibold text-ink sm:text-sm">
                Question {subjectIndex + 1} of {navQuestions.length}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!focusMode && (
            <div className="apple-segmented hidden items-center gap-0.5 text-xs lg:flex">
              {(
                [
                  { id: "SC_BAR", label: "Bar Mode" },
                  { id: "LAW_SCHOOL", label: "Practice" },
                ] as const
              ).map((opt) => {
                const active = mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleModeChange(opt.id)}
                    className={`relative rounded-[7px] px-2.5 py-1 text-[11px] transition-colors ${
                      active
                        ? "font-semibold text-ink"
                        : "font-medium text-ink-muted hover:text-ink"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="exam-mode-thumb"
                        transition={springs.snappy}
                        className="apple-segmented-thumb absolute inset-0"
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Auto-save status indicator */}
          <span
            aria-live="polite"
            data-testid="draft-save-status"
            className="hidden items-center gap-1.5 font-mono text-[11px] text-ink-muted xl:inline-flex"
          >
            <span
              className={`h-1.5 w-1.5 rounded-[2px] ${
                saveState === "saving"
                  ? "bg-status-caution"
                  : saveState === "saved"
                    ? "bg-status-pass"
                    : "bg-border-strong"
              }`}
            />
            {savedStatusText}
          </span>

          {/* Countdown Timer */}
          <div
            data-testid="exam-timer"
            className={`font-mono-tabular flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-semibold ${timerStateClass}`}
          >
            <Clock3 size={13} />
            <span>{formatTime(seconds)}</span>
            {mode === "LAW_SCHOOL" && (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? "Resume timer" : "Pause timer"}
                className="ml-0.5 rounded-[4px] p-0.5 hover:bg-subtle"
              >
                {paused ? <Play size={11} /> : <Pause size={11} />}
              </button>
            )}
          </div>

          {!focusMode && (
            <>
              <div className="hidden sm:block">
                <ThemeToggle compact />
              </div>

              <button
                type="button"
                onClick={() => setCodalsOpen(true)}
                className={`inline-flex h-9 items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium transition sm:h-8 ${
                  mode === "SC_BAR"
                    ? "border-border-default bg-subtle/60 text-ink-muted hover:text-ink"
                    : codalsOpen
                      ? "border-accent-legal bg-subtle text-ink"
                      : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                }`}
                title={
                  mode === "SC_BAR"
                    ? "Codals locked in Bar Mode"
                    : "Open Philippine Codal Library"
                }
              >
                {mode === "SC_BAR" ? <Lock size={12} /> : <BookText size={13} />}
                <span className="hidden md:inline">Codals</span>
              </button>

              <button
                type="button"
                onClick={() => setScratchOpen((v) => !v)}
                title="Toggle Scratchpad (⌘⇧S)"
                className={`hidden h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium transition sm:inline-flex ${
                  scratchOpen
                    ? "border-accent-legal bg-subtle text-ink"
                    : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                }`}
              >
                <PanelRight size={13} />
                <span className="hidden md:inline">Scratchpad</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setFocusMode((v) => !v)}
            title={focusMode ? "Exit Focus Mode (⌘⇧F)" : "Focus Mode (⌘⇧F)"}
            aria-label={focusMode ? "Exit focus mode" : "Enter focus mode"}
            className={`hidden h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium transition lg:inline-flex ${
              focusMode
                ? "border-accent-legal bg-subtle text-ink"
                : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
            }`}
          >
            {focusMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            <span className="hidden xl:inline">
              {focusMode ? "Exit Focus" : "Focus"}
            </span>
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => setConfirmOpen(true)}
            className="apple-btn-primary inline-flex min-h-[44px] items-center gap-1.5 px-3 text-xs font-semibold disabled:opacity-60 sm:min-h-[32px] sm:px-3.5"
          >
            {submitting ? (
              <Loader2 size={13} className="animate-spin" />
            ) : (
              <Send size={13} />
            )}
            {submitting ? "Grading..." : "Submit"}
          </button>
        </div>
      </header>

      {/* SUBMIT FAILURE NOTICE (KEEPS USER IN EXAM ROOM WITH DRAFT INTACT) */}
      {submitError && (
        <div className="shrink-0 border-b border-border-default bg-surface px-3 py-2.5 sm:px-6">
          <Notice
            tone="error"
            onRetry={submitError.retryable ? handleSubmitGrade : undefined}
            retrying={submitting}
            retryLabel="Retry grading"
            action={
              submitError.code === "quota_exceeded" ? (
                <button
                  type="button"
                  onClick={() => openUpgrade(submitError)}
                  className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-semibold sm:min-h-[34px]"
                >
                  Upgrade plan
                </button>
              ) : submitError.code === "unauthenticated" ? (
                <Link
                  href={loginNextHref}
                  onClick={() =>
                    saveAuthResumeDraft(sessionId, {
                      answer: latestStateRef.current.answer,
                      scratchpad: latestStateRef.current.scratchpad,
                      highlights: latestStateRef.current.highlights,
                      remainingSeconds: latestStateRef.current.seconds,
                      attemptId: pendingAttemptIdRef.current,
                    })
                  }
                  className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-semibold sm:min-h-[34px]"
                >
                  Sign in to grade
                </Link>
              ) : undefined
            }
          >
            <p>{submitError.message}</p>
            {submitError.code === "quota_exceeded" && resetLabel && (
              <p className="mt-1 text-xs text-ink-secondary">
                Your daily limit resets on {resetLabel}. Your answer remains
                saved on this device.
              </p>
            )}
            {submitError.code === "unauthenticated" && (
              <p className="mt-1 text-xs text-ink-secondary">
                Sign in and you will return right here with your draft intact.
              </p>
            )}
          </Notice>
        </div>
      )}

      {/* MOBILE / PORTRAIT TABLET (< 1024px) STICKY VIEW SWITCHER */}
      {isCompactViewport && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border-default bg-surface px-3 py-2">
          <div className="apple-segmented grid flex-1 grid-cols-2">
            <button
              type="button"
              onClick={() => setMobilePane("facts")}
              className={`min-h-[44px] rounded-[7px] px-2 text-xs transition-colors sm:min-h-[36px] ${
                mobilePane === "facts"
                  ? "apple-segmented-thumb font-semibold text-ink"
                  : "font-medium text-ink-secondary"
              }`}
            >
              Fact Pattern
            </button>
            <button
              type="button"
              onClick={() => setMobilePane("answer")}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[7px] px-2 text-xs transition-colors sm:min-h-[36px] ${
                mobilePane === "answer"
                  ? "apple-segmented-thumb font-semibold text-ink"
                  : "font-medium text-ink-secondary"
              }`}
            >
              <span>Write Answer</span>
              <span className="font-mono-tabular text-[10.5px] text-ink-muted">
                ({wordCount}w)
              </span>
            </button>
          </div>
          <span
            aria-live="polite"
            className="shrink-0 font-mono text-[10.5px] text-ink-muted"
          >
            {savedStatusText}
          </span>
        </div>
      )}

      {/* WORKSPACE: QUESTIONS SIDEBAR + SPLIT-SCREEN / TABBED EXAM */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false}>
          {!focusMode && sidebarOpen && navQuestions.length > 1 && (
            <motion.aside
              key="questions-sidebar"
              aria-label="Subject questions"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 224, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={springs.sheet}
              className="flex shrink-0 flex-col overflow-hidden border-r border-border-default bg-surface"
            >
              <div className="flex w-56 items-center justify-between border-b border-border-default px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    {question.subject}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-ink">
                    {navQuestions.length} Questions
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close questions sidebar"
                  className="rounded-[6px] p-1 text-ink-muted hover:bg-subtle hover:text-ink"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="w-56 border-b border-border-default px-2.5 py-2">
                <div className="apple-segmented grid grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSidebarFilter("all")}
                    className={`rounded-[7px] py-1 text-[11px] transition-colors ${
                      sidebarFilter === "all"
                        ? "apple-segmented-thumb font-semibold"
                        : "font-medium text-ink-muted hover:text-ink"
                    }`}
                  >
                    All ({navQuestions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidebarFilter("flagged")}
                    className={`inline-flex items-center justify-center gap-1 rounded-[7px] py-1 text-[11px] transition-colors ${
                      sidebarFilter === "flagged"
                        ? "apple-segmented-thumb font-semibold"
                        : "font-medium text-ink-muted hover:text-ink"
                    }`}
                  >
                    <Flag
                      size={10}
                      className={
                        subjectFlaggedCount > 0 ? "text-status-caution" : ""
                      }
                    />
                    Flagged ({subjectFlaggedCount})
                  </button>
                </div>
              </div>

              <div className="w-56 flex-1 space-y-1 overflow-y-auto p-2.5">
                {navQuestions
                  .filter(
                    (q) => sidebarFilter === "all" || flaggedSet.has(q.id)
                  )
                  .map((q) => {
                    const isCurrent = q.id === question.id;
                    const isGraded = gradedQuestionIds.has(q.id);
                    const isFlagged = flaggedSet.has(q.id);
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => goToQuestion(q.id)}
                        className={`relative flex w-full items-center justify-between gap-2 rounded-[8px] px-3 py-2 text-left text-xs transition-colors ${
                          isCurrent
                            ? "font-semibold text-accent-primary"
                            : "text-ink-secondary hover:bg-subtle hover:text-ink"
                        }`}
                      >
                        {isCurrent && (
                          <motion.span
                            layoutId="exam-sidebar-active"
                            transition={springs.snappy}
                            className="absolute inset-0 rounded-[8px] border border-accent-primary/40 bg-accent-soft"
                          />
                        )}
                        <span className="relative z-10 font-mono-tabular">
                          {q.label}
                        </span>
                        <span className="relative z-10 flex items-center gap-1.5">
                          {isFlagged && (
                            <Flag
                              size={11}
                              fill="currentColor"
                              className="shrink-0 text-status-caution"
                            />
                          )}
                          {isGraded && (
                            <Check
                              size={12}
                              className="shrink-0 text-status-pass"
                            />
                          )}
                        </span>
                      </button>
                    );
                  })}
                {sidebarFilter === "flagged" && subjectFlaggedCount === 0 && (
                  <p className="px-2 py-6 text-center text-[11.5px] text-ink-muted">
                    No flagged questions yet. Use &ldquo;Flag for later&rdquo;
                    on any question you want to revisit.
                  </p>
                )}
              </div>

              <div className="grid w-56 grid-cols-2 gap-1.5 border-t border-border-default p-2.5">
                <button
                  type="button"
                  disabled={!prevQuestion}
                  onClick={() => prevQuestion && goToQuestion(prevQuestion.id)}
                  className="apple-btn-secondary inline-flex h-8 items-center justify-center gap-1 text-xs font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <ChevronLeft size={13} /> Prev
                </button>
                <button
                  type="button"
                  disabled={!nextQuestion}
                  onClick={() => nextQuestion && goToQuestion(nextQuestion.id)}
                  className="apple-btn-primary inline-flex h-8 items-center justify-center gap-1 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-35"
                >
                  Next <ChevronRight size={13} />
                </button>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        <PanelGroup direction="horizontal" className="h-full min-w-0 flex-1">
          {/* LEFT PANE: JUDICIAL FACT PATTERN */}
          <Panel
            defaultSize={48}
            minSize={isCompactViewport ? 0 : 28}
            className={`relative overflow-hidden ${
              isCompactViewport
                ? mobilePane === "facts"
                  ? "!basis-full !flex-1"
                  : "hidden"
                : ""
            }`}
          >
            <div
              ref={factPaneRef}
              onMouseUp={handleFactSelection}
              onKeyUp={handleFactSelection}
              className="relative h-full overflow-y-auto px-5 py-6 sm:px-10 sm:py-8"
            >
              {/* Floating selection highlighter bar */}
              <AnimatePresence>
                {floatingPos && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.95 }}
                    transition={springs.snappy}
                    style={{ top: floatingPos.top, left: floatingPos.left }}
                    className="absolute z-20 flex items-center gap-1 rounded-[8px] border border-border-strong bg-accent-primary px-1.5 py-1 text-accent-primary-fg shadow-md"
                  >
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectHighlight("yellow")}
                      className="flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-[11px] font-medium hover:opacity-80"
                    >
                      <span className="h-2 w-2 rounded-[2px] bg-[var(--hl-yellow-border)]" />
                      Fact
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectHighlight("green")}
                      className="flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-[11px] font-medium hover:opacity-80"
                    >
                      <span className="h-2 w-2 rounded-[2px] bg-[var(--hl-green-border)]" />
                      Party
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectHighlight("pink")}
                      className="flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-[11px] font-medium hover:opacity-80"
                    >
                      <span className="h-2 w-2 rounded-[2px] bg-[var(--hl-pink-border)]" />
                      Issue
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="mx-auto max-w-[65ch]">
                {/* Source provenance strip */}
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-[6px] border border-border-default bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
                      {question.sourceLabel}
                    </span>
                    {question.sourceType === "SC_BAR" && question.sourceUrl && (
                      <a
                        href={question.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-accent-primary hover:underline"
                      >
                        Official SC PDF <ExternalLink size={11} />
                      </a>
                    )}
                  </div>
                </div>

                {/* Utility strip */}
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-[6px] border border-border-default bg-surface px-2.5 py-1 font-mono text-[11px] font-medium text-ink-secondary">
                      <ShieldCheck size={12} /> {profile.timerMinutes}m
                    </span>
                    <button
                      type="button"
                      onClick={handleToggleFlag}
                      className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-[11px] font-semibold transition active:scale-[0.98] ${
                        isCurrentFlagged
                          ? "border-status-caution/40 bg-[var(--status-caution-bg)] text-status-caution"
                          : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                      }`}
                    >
                      <Flag
                        size={11}
                        fill={isCurrentFlagged ? "currentColor" : "none"}
                      />
                      {isCurrentFlagged ? "Flagged for later" : "Flag for later"}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center rounded-[6px] border border-border-default bg-surface p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setFontSize((s) => (s === 20 ? 18 : 16))}
                        aria-label="Decrease reading size"
                        className="rounded-[4px] p-1 text-ink-secondary hover:bg-subtle hover:text-ink"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="px-1.5 font-mono text-[11px] text-ink-muted">
                        Aa
                      </span>
                      <button
                        type="button"
                        onClick={() => setFontSize((s) => (s === 16 ? 18 : 20))}
                        aria-label="Increase reading size"
                        className="rounded-[4px] p-1 text-ink-secondary hover:bg-subtle hover:text-ink"
                      >
                        <Plus size={12} />
                      </button>
                    </div>

                    <div className="flex items-center gap-0.5 rounded-[6px] border border-border-default bg-surface p-0.5">
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => selectHighlight("yellow")}
                        className="rounded-[4px] p-1.5 text-status-caution hover:bg-subtle"
                        title="Highlight Facts (Amber)"
                      >
                        <Highlighter size={13} />
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => selectHighlight("green")}
                        className="rounded-[4px] p-1.5 text-status-pass hover:bg-subtle"
                        title="Highlight Dates & Parties (Sage)"
                      >
                        <Highlighter size={13} />
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => selectHighlight("pink")}
                        className="rounded-[4px] p-1.5 text-status-alert hover:bg-subtle"
                        title="Highlight Issues & Exceptions (Rose)"
                      >
                        <Highlighter size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={clearAllHighlights}
                        disabled={highlights.length === 0}
                        className="rounded-[4px] p-1.5 text-ink-muted hover:bg-subtle hover:text-ink disabled:opacity-35"
                        title="Clear highlights"
                      >
                        <Eraser size={13} />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Judicial Fact Pattern Card */}
                <div className="apple-card p-6 sm:p-8">
                  <HighlightedFactPattern
                    text={fullQuestionText}
                    highlights={highlights}
                    fontSize={fontSize}
                    factRef={factRef}
                  />

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border-default pt-3.5 text-[11px] text-ink-muted">
                    <span>
                      Select text to mark Facts (Amber), Parties (Sage), or
                      Issues (Rose)
                    </span>
                    {highlights.length > 0 && (
                      <span className="font-mono font-medium text-ink-secondary">
                        {highlights.length} highlight
                        {highlights.length > 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                </div>

                {!focusMode && navQuestions.length > 1 && (
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={!prevQuestion}
                      onClick={() =>
                        prevQuestion && goToQuestion(prevQuestion.id)
                      }
                      className="apple-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 px-3.5 text-xs font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-35 sm:min-h-[36px]"
                    >
                      <ChevronLeft size={14} /> Previous Question
                    </button>
                    <span className="font-mono-tabular text-xs font-medium text-ink-muted">
                      {subjectIndex + 1} / {navQuestions.length}
                    </span>
                    <button
                      type="button"
                      disabled={!nextQuestion}
                      onClick={() =>
                        nextQuestion && goToQuestion(nextQuestion.id)
                      }
                      className="apple-btn-primary inline-flex min-h-[44px] items-center gap-1.5 px-4 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-35 sm:min-h-[36px]"
                    >
                      Next Question <ChevronRight size={14} />
                    </button>
                  </div>
                )}

                {!focusMode && (
                  <div className="mt-4 rounded-[6px] border border-border-default bg-surface px-4 py-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                      Examiner&apos;s Instruction
                    </p>
                    <p className="serif mt-1 text-sm italic leading-relaxed text-ink-secondary">
                      Follow strict ALAC discipline: begin with a categorical
                      Yes or No, cite the controlling Philippine law or
                      doctrine, apply it directly to the material facts, and
                      conclude concisely.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </Panel>

          {/* ERGONOMIC HAIRLINE RESIZE HANDLE (Desktop / Landscape Tablet only) */}
          <PanelResizeHandle
            aria-label="Resize fact pattern and essay editor panes"
            className={`group flex items-center justify-center bg-border-default transition-colors hover:bg-border-strong ${
              isCompactViewport ? "hidden" : "h-full w-2.5"
            }`}
          >
            <span className="grid place-items-center rounded-[3px] bg-surface p-0.5 text-ink-muted transition group-hover:text-ink">
              <GripVertical size={11} />
            </span>
          </PanelResizeHandle>

          {/* RIGHT PANE: EXAMPLIFY ESSAY EDITOR */}
          <Panel
            defaultSize={52}
            minSize={isCompactViewport ? 0 : 30}
            className={`overflow-hidden bg-surface ${
              isCompactViewport
                ? mobilePane === "answer"
                  ? "!basis-full !flex-1"
                  : "hidden"
                : ""
            }`}
          >
            <div className="flex h-full flex-col">
              {/* Formatting Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-default px-5 py-2.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyFormat("bold")}
                    aria-label="Bold (⌘B)"
                    title="Bold (⌘B)"
                    className={`rounded-[4px] p-1.5 transition ${
                      activeFormats.bold
                        ? "border border-border-strong bg-subtle text-ink"
                        : "border border-transparent text-ink-secondary hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    <Bold size={14} />
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyFormat("italic")}
                    aria-label="Italic (⌘I)"
                    title="Italic (⌘I)"
                    className={`rounded-[4px] p-1.5 transition ${
                      activeFormats.italic
                        ? "border border-border-strong bg-subtle text-ink"
                        : "border border-transparent text-ink-secondary hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    <Italic size={14} />
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => applyFormat("underline")}
                    aria-label="Underline (⌘U)"
                    title="Underline (⌘U)"
                    className={`rounded-[4px] p-1.5 transition ${
                      activeFormats.underline
                        ? "border border-border-strong bg-subtle text-ink"
                        : "border border-transparent text-ink-secondary hover:bg-subtle hover:text-ink"
                    }`}
                  >
                    <Underline size={14} />
                  </button>

                  <div className="mx-1.5 h-4 w-px bg-border-default" />

                  <button
                    type="button"
                    onClick={clearEditorDraft}
                    disabled={!answer.trim()}
                    title="Clear essay draft"
                    className="inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-xs font-medium text-ink-muted transition hover:bg-subtle hover:text-ink disabled:opacity-35"
                  >
                    <RotateCcw size={12} /> Clear
                  </button>

                  {mode === "LAW_SCHOOL" && !focusMode && (
                    <button
                      type="button"
                      onClick={() => setGuideOpen((v) => !v)}
                      className={`ml-1 inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-xs font-medium transition ${
                        guideOpen
                          ? "border-accent-legal bg-subtle text-ink"
                          : "border-border-default bg-canvas text-ink-secondary hover:text-ink"
                      }`}
                    >
                      <ListChecks size={12} /> ALAC Guide
                    </button>
                  )}
                </div>

                <div className="font-mono-tabular text-xs text-ink-muted">
                  <strong className="text-ink">{wordCount}</strong> words
                </div>
              </div>

              {/* Optional Practice Mode ALAC Live Checklist */}
              {mode === "LAW_SCHOOL" && guideOpen && !focusMode && (
                <AlacChecklistBar items={alacChecklist} />
              )}

              {/* Writing Area: plain-text paste only, never renders stored draft as HTML */}
              <div
                ref={editorRef}
                role="textbox"
                aria-multiline="true"
                aria-label="Essay answer editor"
                contentEditable
                suppressContentEditableWarning
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="off"
                onInput={(e) => setAnswer(readEditorPlainText(e.currentTarget))}
                onPaste={(e) => {
                  const nextText = handlePlainTextPaste(e, editorRef.current);
                  if (nextText !== null) setAnswer(nextText);
                }}
                onKeyUp={refreshFormatStates}
                onMouseUp={refreshFormatStates}
                style={{ fontSize: `${fontSize}px` }}
                className="serif flex-1 overflow-y-auto whitespace-pre-wrap px-6 py-7 text-base leading-[1.85] text-ink outline-none sm:px-10 sm:py-9"
                data-placeholder="No. Under Article ... (Begin with a categorical Yes or No, cite the controlling Philippine law, apply it to the material facts, and conclude.)"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-default bg-canvas px-5 py-2 text-[11px] text-ink-muted">
                <span>
                  Examplify mode · Spellcheck disabled ·{" "}
                  <kbd className="rounded-[3px] border border-border-default bg-surface px-1 py-0.5 font-mono text-[10px]">
                    ⌘⇧F
                  </kbd>{" "}
                  Focus ·{" "}
                  <kbd className="rounded-[3px] border border-border-default bg-surface px-1 py-0.5 font-mono text-[10px]">
                    ⌘⇧S
                  </kbd>{" "}
                  Scratchpad
                </span>
                <span className="font-mono">{savedStatusText}</span>
              </div>
            </div>
          </Panel>
        </PanelGroup>
      </div>

      {/* SCRATCHPAD PANEL */}
      <AnimatePresence>
        {scratchOpen && (
          <motion.aside
            initial={{ opacity: 0, x: 20, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 16, scale: 0.97 }}
            transition={springs.sheet}
            className="apple-card fixed right-5 top-[68px] z-30 w-[336px] max-w-[calc(100vw-2.5rem)] p-4 shadow-xl"
          >
            <div className="mb-3 flex items-center justify-between border-b border-border-default pb-2.5">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-ink">
                  Issue Scratchpad
                </h2>
                <p className="text-[11px] text-ink-muted">
                  Not graded · Outline ALAC before typing
                </p>
              </div>
              <button
                type="button"
                aria-label="Close scratchpad"
                onClick={() => setScratchOpen(false)}
                className="rounded-[4px] p-1 text-ink-muted hover:bg-subtle hover:text-ink"
              >
                <X size={15} />
              </button>
            </div>
            <textarea
              value={scratchpad}
              onChange={(e) => setScratchpad(e.target.value)}
              placeholder="A: Yes/No&#10;L: Civil Code Art. ...&#10;A: Material facts ...&#10;C: Remedy ..."
              className="h-56 w-full resize-none rounded-[6px] border border-border-default bg-canvas p-3 text-base leading-relaxed text-ink outline-none focus:border-accent-legal sm:text-xs"
            />
            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setScratchpad("")}
                className="text-xs font-medium text-ink-muted hover:text-ink"
              >
                Clear notes
              </button>
              <button
                type="button"
                onClick={appendScratchpadToDraft}
                className="apple-btn-primary inline-flex h-8 items-center gap-1.5 px-3 text-xs font-medium"
              >
                <FilePlus2 size={13} /> Append to essay
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* SUBMISSION CONFIRMATION DIALOG */}
      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        busy={submitting}
        title={seconds === 0 ? "Time is up" : "Submit for ALAC grading?"}
        description={
          seconds === 0
            ? "Your countdown reached 00:00. Your draft is intact and ready to grade."
            : "Your response will be graded across all four ALAC pillars."
        }
        icon={<Scale size={18} />}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 divide-x divide-border-default rounded-[10px] border border-border-default bg-canvas py-3 text-center">
            <div>
              <p className="font-mono-tabular text-base font-semibold text-ink">
                {wordCount}
              </p>
              <p className="text-[11px] text-ink-muted">words</p>
            </div>
            <div>
              <p className="font-mono-tabular text-base font-semibold text-ink">
                {formatTime(seconds)}
              </p>
              <p className="text-[11px] text-ink-muted">time left</p>
            </div>
            <div>
              <p className="font-mono-tabular text-base font-semibold text-ink">
                {highlights.length}
              </p>
              <p className="text-[11px] text-ink-muted">highlights</p>
            </div>
          </div>

          {wordCount === 0 && (
            <Notice tone="caution" title="Blank answer">
              Your answer is empty. Submitting a blank response scores 0 with no
              examiner feedback.
            </Notice>
          )}

          {wordCount > 0 && wordCount < 25 && (
            <div className="flex items-start gap-2 rounded-[10px] border border-[var(--status-caution)]/30 bg-[var(--status-caution-bg)] px-3 py-2.5 text-xs text-ink">
              <AlertTriangle
                size={15}
                className="mt-0.5 shrink-0 text-status-caution"
              />
              <span>
                Your answer is very short ({wordCount} words). Consider adding
                your legal basis, fact application, and conclusion before
                submitting.
              </span>
            </div>
          )}

          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setConfirmOpen(false)}
              className="apple-btn-secondary min-h-[44px] px-4 text-xs font-semibold sm:min-h-[36px]"
            >
              Keep writing
            </button>
            <button
              type="button"
              data-autofocus=""
              disabled={submitting}
              onClick={handleSubmitGrade}
              className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-60 sm:min-h-[36px]"
            >
              <Send size={13} />
              Grade answer
            </button>
          </div>
        </div>
      </Dialog>

      {/* CODAL CAT LOADING OVERLAY WHILE GRADING */}
      {submitting && <GradingLoadingPanel />}

      <CodalDrawer
        open={codalsOpen}
        onClose={() => setCodalsOpen(false)}
        initialSubjectId={question.spjiSubjectId}
        locked={mode === "SC_BAR"}
      />
    </main>
  );
}
