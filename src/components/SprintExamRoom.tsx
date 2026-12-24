"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bold,
  BookText,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eraser,
  ExternalLink,
  FilePlus2,
  Flag,
  Gavel,
  GripVertical,
  Highlighter,
  Italic,
  Layers,
  ListChecks,
  Loader2,
  Lock,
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
import { useUpgrade } from "@/components/billing/UpgradeProvider";
import { CodalDrawer } from "@/components/CodalDrawer";
import { AlacChecklistBar } from "@/components/exam/AlacChecklistBar";
import {
  generateAttemptId,
  getExamDraftKey,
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
import { HighlightedFactPattern } from "@/components/exam/HighlightedFactPattern";
import { useMascot } from "@/components/mascot/MascotProvider";
import { useSession } from "@/components/session/SessionProvider";
import { ThemeToggle } from "@/components/ThemeProvider";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import { ApiError, api } from "@/lib/api/client";
import { buildSessionReportFromAttempts } from "@/lib/exam/session-report";
import { addHighlight, formatTime, tickTime } from "@/lib/exam-utils";
import { springs, subtleLift, tapScale } from "@/lib/motion";
import { useStudyStore } from "@/lib/store";
import { getSpjiMeta } from "@/lib/syllabus/ph-subjects";
import type {
  ExamAttempt,
  ExamQuestion,
  HighlightColor,
  SprintItemDraft,
} from "@/lib/types/domain";

interface FloatingToolbarPos {
  top: number;
  left: number;
}

interface QuestionGradeState {
  status: "idle" | "grading" | "graded" | "failed";
  attemptId?: string;
  score?: number;
  error?: ApiError;
}

interface PersistedSprintDraft {
  drafts: Record<string, SprintItemDraft>;
  remainingSeconds: number;
  updatedAt: string;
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

function saveSprintDraftRecord(
  userId: string | null,
  sprintId: string,
  payload: Omit<PersistedSprintDraft, "updatedAt">
): boolean {
  if (typeof window === "undefined") return false;
  try {
    const record: PersistedSprintDraft = {
      ...payload,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(
      getExamDraftKey(userId, sprintId),
      JSON.stringify(record)
    );
    return true;
  } catch {
    return false;
  }
}

function loadSprintDraftRecord(
  userId: string | null,
  sprintId: string
): PersistedSprintDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(getExamDraftKey(userId, sprintId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSprintDraft>;
    if (!parsed || typeof parsed !== "object" || !parsed.drafts) return null;
    return {
      drafts: parsed.drafts,
      remainingSeconds:
        typeof parsed.remainingSeconds === "number" &&
        Number.isFinite(parsed.remainingSeconds) &&
        parsed.remainingSeconds >= 0
          ? Math.floor(parsed.remainingSeconds)
          : 0,
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date(0).toISOString(),
    };
  } catch {
    return null;
  }
}

function deleteSprintDraftRecord(userId: string | null, sprintId: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(getExamDraftKey(userId, sprintId));
  } catch {
    // Ignore storage errors
  }
}

export default function SprintExamRoom({ sprintId }: { sprintId: string }) {
  const router = useRouter();
  const { notify } = useAppFeedback();
  const { setExamMode } = useMascot();
  const { me, isDemo, setUsage } = useSession();
  const { openUpgrade } = useUpgrade();

  useEffect(() => {
    setExamMode(true);
    return () => setExamMode(false);
  }, [setExamMode]);

  const hasHydrated = useStudyStore((s) => s.hasHydrated);
  const activeUserId = useStudyStore((s) => s.activeUserId);
  const profile = useStudyStore((s) => s.profile);
  const sprint = useStudyStore((s) =>
    s.sprints.find((item) => item.id === sprintId)
  );
  const attempts = useStudyStore((s) => s.attempts);
  const addSession = useStudyStore((s) => s.addSession);
  const updateSprintSession = useStudyStore((s) => s.updateSprintSession);
  const saveAttempt = useStudyStore((s) => s.saveAttempt);
  const resolveQuestion = useStudyStore((s) => s.resolveQuestion);

  const [activeIndex, setActiveIndex] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, SprintItemDraft>>({});
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [initializedId, setInitializedId] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(false);
  const [mobilePane, setMobilePane] = useState<"facts" | "answer">("facts");
  const [scratchOpen, setScratchOpen] = useState(false);
  const [codalsOpen, setCodalsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [timeUpTriggered, setTimeUpTriggered] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [finalizeError, setFinalizeError] = useState<ApiError | null>(null);
  const [launchingKind, setLaunchingKind] = useState<
    "SPRINT_3" | "MOCK_BAR_6" | null
  >(null);
  const [launchError, setLaunchError] = useState<ApiError | null>(null);
  const [gradeStates, setGradeStates] = useState<
    Record<string, QuestionGradeState>
  >({});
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
  const draftsRef = useRef<Record<string, SprintItemDraft>>({});
  const remainingRef = useRef<number>(0);
  const lastCheckpointedSecondsRef = useRef<number | null>(null);
  const activeQuestionIdRef = useRef<string>("");
  const submittedRef = useRef<boolean>(false);
  const gradedAttemptsRef = useRef<Record<string, ExamAttempt>>({});

  // Match ExamRoom breakpoint: < 1024px uses Fact Pattern | Write Answer switch
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const sync = () => setIsCompactViewport(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Keyboard shortcuts: Cmd/Ctrl + Shift + F / S
  useEffect(() => {
    function handleShortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey) {
        const key = e.key.toLowerCase();
        if (key === "f") {
          e.preventDefault();
          setFocusMode((prev) => !prev);
        } else if (key === "s") {
          e.preventDefault();
          setScratchOpen((prev) => !prev);
        }
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  // Resolve session questions from session.questions first, then store/bank (never substituting).
  const questions: ExamQuestion[] = useMemo(() => {
    if (!sprint) return [];
    const list: ExamQuestion[] = [];
    for (const qid of sprint.questionIds) {
      const q =
        sprint.questions?.find((item) => item.id === qid) ??
        resolveQuestion(qid);
      if (q) list.push(q);
    }
    return list;
  }, [sprint, resolveQuestion]);

  // Initialize local session state once per sprintId, restoring saved draft & clock.
  useEffect(() => {
    if (!sprint) return;
    if (initializedId === sprint.id) return;

    const storedDraft = loadSprintDraftRecord(activeUserId, sprint.id);
    const initialDrafts: Record<string, SprintItemDraft> = {};
    const initialGradeStates: Record<string, QuestionGradeState> = {};
    const initialGradedAttempts: Record<string, ExamAttempt> = {};

    sprint.questionIds.forEach((qid) => {
      const saved = storedDraft?.drafts?.[qid] ?? sprint.drafts[qid];
      const draft: SprintItemDraft = saved
        ? {
            questionId: qid,
            answer: saved.answer ?? "",
            scratchpad: saved.scratchpad ?? "",
            highlights: Array.isArray(saved.highlights) ? saved.highlights : [],
            flagged: Boolean(saved.flagged),
            attemptId: saved.attemptId,
          }
        : createEmptyDraft(qid);
      initialDrafts[qid] = draft;

      // Detect any already-graded attempts (e.g. from an earlier partial failure) so nothing is graded twice.
      const existingAttempt =
        (draft.attemptId
          ? attempts.find((a) => a.id === draft.attemptId && a.evaluation)
          : undefined) ??
        attempts.find(
          (a) =>
            a.sprintId === sprint.id && a.questionId === qid && a.evaluation
        );

      if (existingAttempt?.evaluation) {
        draft.attemptId = existingAttempt.id;
        initialGradedAttempts[qid] = existingAttempt;
        initialGradeStates[qid] = {
          status: "graded",
          attemptId: existingAttempt.id,
          score: existingAttempt.evaluation.total_score,
        };
      } else {
        initialGradeStates[qid] = {
          status: "idle",
          attemptId: draft.attemptId,
        };
      }
    });

    const restoredRemaining =
      storedDraft && typeof storedDraft.remainingSeconds === "number"
        ? Math.min(sprint.totalTimeSeconds, Math.max(0, storedDraft.remainingSeconds))
        : sprint.remainingSeconds;

    draftsRef.current = initialDrafts;
    remainingRef.current = restoredRemaining;
    lastCheckpointedSecondsRef.current = restoredRemaining;
    submittedRef.current = sprint.status === "SUBMITTED";
    gradedAttemptsRef.current = initialGradedAttempts;

    setDrafts(initialDrafts);
    setGradeStates(initialGradeStates);
    setRemainingSeconds(restoredRemaining);
    setActiveIndex(0);
    setPaused(false);
    setTimeUpTriggered(false);
    setGuideOpen(sprint.mode === "LAW_SCHOOL");
    setInitializedId(sprint.id);
    setSavedAt(storedDraft ? "Restored draft" : "Booklet ready");
    setSaveState("saved");
  }, [sprint, initializedId, activeUserId, attempts]);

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

  // Keep contentEditable synced via textContent (never innerHTML) across question switches and viewport changes.
  useEffect(() => {
    if (!isSessionActive || !activeQuestionId) return;
    const targetAnswer = draftsRef.current[activeQuestionId]?.answer ?? "";
    if (
      editorRef.current &&
      readEditorPlainText(editorRef.current) !== targetAnswer
    ) {
      writeEditorPlainText(editorRef.current, targetAnswer);
    }
    setFloatingPos(null);
    setActiveFormats({ bold: false, italic: false, underline: false });
    if (factPaneRef.current) {
      factPaneRef.current.scrollTop = 0;
    }
  }, [isSessionActive, activeQuestionId, isCompactViewport]);

  const persistSprintNow = useCallback(() => {
    if (!sprint || submittedRef.current || Object.keys(draftsRef.current).length === 0) {
      return;
    }
    lastCheckpointedSecondsRef.current = remainingRef.current;
    updateSprintSession(sprint.id, {
      drafts: draftsRef.current,
      remainingSeconds: remainingRef.current,
    });
    saveSprintDraftRecord(activeUserId, sprint.id, {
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
    setSaveState("saved");
  }, [sprint, activeUserId, updateSprintSession]);

  // Shared countdown timer
  useEffect(() => {
    if (!isSessionActive || paused || confirmOpen || submitting || finalizing) {
      return;
    }
    const id = setInterval(() => {
      setRemainingSeconds((prev) => {
        const next = tickTime(prev);
        remainingRef.current = next;
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isSessionActive, paused, confirmOpen, submitting, finalizing]);

  // Auto-open confirmation dialog at 00:00 while keeping text intact
  useEffect(() => {
    if (!isSessionActive) return;
    if (remainingSeconds === 0 && !timeUpTriggered && !submitting) {
      setTimeUpTriggered(true);
      setConfirmOpen(true);
      persistSprintNow();
      notify("Time is up. Your booklet drafts are saved and ready to submit.", {
        tone: "info",
      });
    }
  }, [
    isSessionActive,
    remainingSeconds,
    timeUpTriggered,
    submitting,
    persistSprintNow,
    notify,
  ]);

  // Debounced autosave per question
  useEffect(() => {
    if (!isSessionActive || !sprint || submittedRef.current) return;
    setSaveState("saving");
    const id = setTimeout(() => {
      persistSprintNow();
    }, 600);
    return () => clearTimeout(id);
  }, [drafts, isSessionActive, sprint, persistSprintNow]);

  // Periodic timer checkpoint every 5 seconds so refreshes resume the clock
  useEffect(() => {
    if (!isSessionActive || !sprint || submittedRef.current) return;
    if (
      remainingSeconds % 5 === 0 &&
      lastCheckpointedSecondsRef.current !== remainingSeconds
    ) {
      persistSprintNow();
    }
  }, [remainingSeconds, isSessionActive, sprint, persistSprintNow]);

  // Save on visibilitychange, pagehide, and unmount
  useEffect(() => {
    if (!isSessionActive) return;
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") persistSprintNow();
    };
    const handlePageHide = () => persistSprintNow();
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      persistSprintNow();
    };
  }, [isSessionActive, persistSprintNow]);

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
    const liveText = readEditorPlainText(editorRef.current);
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
      if (nextIndex < 0 || nextIndex >= questions.length) return;
      if (nextIndex === safeIndex) return;

      flushActiveEditorToDrafts();
      persistSprintNow();

      window.getSelection()?.removeAllRanges();
      setFloatingPos(null);
      setActiveIndex(nextIndex);
    },
    [sprint, questions.length, safeIndex, flushActiveEditorToDrafts, persistSprintNow]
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
    writeEditorPlainText(editorRef.current, "");
    notify("Question draft cleared", {
      tone: "info",
      actionLabel: "Undo",
      onAction: () => {
        updateQuestionDraft(targetId, (curr) => ({ ...curr, answer: backup }));
        if (activeQuestionIdRef.current === targetId) {
          writeEditorPlainText(editorRef.current, backup);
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
    writeEditorPlainText(editorRef.current, nextText);
    setScratchOpen(false);
    notify(`Outline appended to Q${safeIndex + 1} draft`);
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

  async function handleLaunchNewSession(kind: "SPRINT_3" | "MOCK_BAR_6") {
    if (launchingKind) return;
    setLaunchingKind(kind);
    setLaunchError(null);
    try {
      const { session } = await api.createSession({
        kind,
        mode: profile.defaultMode,
      });
      addSession(session);
      router.push(`/sprint/${encodeURIComponent(session.id)}`);
    } catch (cause) {
      const apiErr =
        cause instanceof ApiError
          ? cause
          : new ApiError({
              code: "internal",
              message: "Could not start a new booklet. Please try again.",
              status: 0,
              retryable: true,
            });
      setLaunchError(apiErr);
      if (apiErr.code === "quota_exceeded") {
        openUpgrade(apiErr);
      }
    } finally {
      setLaunchingKind(null);
    }
  }

  const finalizeBooklet = useCallback(async () => {
    if (!sprint || finalizing) return;
    setFinalizing(true);
    setFinalizeError(null);

    const finalRemaining = remainingRef.current;
    const submittedAt = new Date().toISOString();

    // Build final drafts where only graded items carry their graded attemptId.
    const finalDrafts: Record<string, SprintItemDraft> = {};
    for (const qid of sprint.questionIds) {
      const draft = draftsRef.current[qid] ?? createEmptyDraft(qid);
      const gradedAttempt = gradedAttemptsRef.current[qid];
      finalDrafts[qid] = {
        ...draft,
        attemptId: gradedAttempt?.evaluation ? gradedAttempt.id : undefined,
      };
    }

    const localReport = buildSessionReportFromAttempts(
      questions,
      gradedAttemptsRef.current
    );

    const isLiveSession = !isDemo && Boolean(me?.user);

    try {
      if (isLiveSession) {
        const { session: serverSession } = await api.updateSession(sprint.id, {
          drafts: finalDrafts,
          remainingSeconds: finalRemaining,
          status: "SUBMITTED",
        });
        updateSprintSession(sprint.id, {
          ...serverSession,
          questions: serverSession.questions ?? sprint.questions ?? questions,
          report: serverSession.report ?? localReport,
          status: "SUBMITTED",
          submittedAt: serverSession.submittedAt ?? submittedAt,
        });
      } else {
        updateSprintSession(sprint.id, {
          drafts: finalDrafts,
          remainingSeconds: finalRemaining,
          status: "SUBMITTED",
          submittedAt,
          report: localReport,
          questions: sprint.questions ?? questions,
        });
      }

      submittedRef.current = true;
      draftsRef.current = finalDrafts;
      deleteSprintDraftRecord(activeUserId, sprint.id);

      notify("Booklet submitted. Opening report card.");
      router.push(`/sprint/${encodeURIComponent(sprint.id)}/review`);
    } catch (cause) {
      const apiErr =
        cause instanceof ApiError
          ? cause
          : new ApiError({
              code: "internal",
              message:
                "Could not finalize the booklet. Your graded answers are saved.",
              status: 0,
              retryable: true,
            });
      setFinalizeError(apiErr);
      setFinalizing(false);
    }
  }, [
    sprint,
    finalizing,
    questions,
    isDemo,
    me?.user,
    updateSprintSession,
    activeUserId,
    notify,
    router,
  ]);

  const handleGradeUngraded = useCallback(async () => {
    if (!sprint || submitting || finalizing) return;

    const latestDrafts = flushActiveEditorToDrafts();
    const finalRemaining = remainingRef.current;
    const elapsedTotal = Math.max(1, sprint.totalTimeSeconds - finalRemaining);
    const perQuestionSeconds = Math.max(
      1,
      Math.round(elapsedTotal / Math.max(1, questions.length))
    );

    // Identify ONLY questions not yet graded so nothing is ever graded twice.
    const toGrade = questions.filter((q) => {
      const existing = gradedAttemptsRef.current[q.id];
      return !existing?.evaluation;
    });

    if (toGrade.length === 0) {
      await finalizeBooklet();
      return;
    }

    // Assign and persist each ungraded question's attemptId BEFORE any request.
    const nextDrafts: Record<string, SprintItemDraft> = { ...latestDrafts };
    for (const q of toGrade) {
      const current = nextDrafts[q.id] ?? createEmptyDraft(q.id);
      const attemptId = current.attemptId ?? generateAttemptId();
      nextDrafts[q.id] = { ...current, attemptId };
    }
    draftsRef.current = nextDrafts;
    setDrafts(nextDrafts);
    updateSprintSession(sprint.id, {
      drafts: nextDrafts,
      remainingSeconds: finalRemaining,
    });
    saveSprintDraftRecord(activeUserId, sprint.id, {
      drafts: nextDrafts,
      remainingSeconds: finalRemaining,
    });

    setSubmitting(true);
    setFinalizeError(null);
    setGradeStates((prev) => {
      const updated = { ...prev };
      for (const q of toGrade) {
        updated[q.id] = {
          status: "grading",
          attemptId: nextDrafts[q.id].attemptId,
        };
      }
      return updated;
    });

    let quotaErrorSeen: ApiError | null = null;
    let failedCount = 0;

    await Promise.all(
      toGrade.map(async (q) => {
        const draft = nextDrafts[q.id];
        const attemptId = draft.attemptId!;
        try {
          const response = await api.grade({
            attemptId,
            questionId: q.id,
            question: buildClientQuestionPayload(q),
            answer: draft.answer,
            scratchpad: draft.scratchpad,
            highlights: draft.highlights,
            timeSpentSeconds: perQuestionSeconds,
            mode: sprint.mode,
            sessionId: sprint.id,
          });

          const savedAttempt: ExamAttempt = {
            ...response.attempt,
            sprintId: response.attempt.sprintId ?? sprint.id,
          };
          saveAttempt(savedAttempt);
          setUsage(response.usage);
          gradedAttemptsRef.current[q.id] = savedAttempt;

          setGradeStates((prev) => ({
            ...prev,
            [q.id]: {
              status: "graded",
              attemptId: savedAttempt.id,
              score: savedAttempt.evaluation?.total_score,
            },
          }));
        } catch (cause) {
          failedCount += 1;
          const apiErr =
            cause instanceof ApiError
              ? cause
              : new ApiError({
                  code: "internal",
                  message: "Could not grade this answer.",
                  status: 0,
                  retryable: true,
                });
          if (apiErr.code === "quota_exceeded" && !quotaErrorSeen) {
            quotaErrorSeen = apiErr;
          }
          setGradeStates((prev) => ({
            ...prev,
            [q.id]: {
              status: "failed",
              attemptId,
              error: apiErr,
            },
          }));
        }
      })
    );

    setSubmitting(false);

    if (quotaErrorSeen) {
      openUpgrade(quotaErrorSeen);
    }

    if (failedCount === 0) {
      await finalizeBooklet();
    } else {
      notify(
        `${toGrade.length - failedCount} graded, ${failedCount} not graded yet. Retry only the remaining items or finish now.`,
        { tone: "info" }
      );
    }
  }, [
    sprint,
    submitting,
    finalizing,
    flushActiveEditorToDrafts,
    questions,
    updateSprintSession,
    activeUserId,
    saveAttempt,
    setUsage,
    openUpgrade,
    finalizeBooklet,
    notify,
  ]);

  const wordCount = useMemo(
    () => countWords(activeDraft.answer),
    [activeDraft.answer]
  );

  const alacChecklist = useMemo(
    () => computeAlacChecklist(activeDraft.answer),
    [activeDraft.answer]
  );

  const fullActiveQuestionText = useMemo(
    () => (activeQuestion ? buildFullQuestionText(activeQuestion) : ""),
    [activeQuestion]
  );

  const answeredCount = useMemo(() => {
    if (!sprint) return 0;
    return questions.filter(
      (q) => (drafts[q.id]?.answer ?? "").trim().length > 0
    ).length;
  }, [sprint, questions, drafts]);

  const unansweredCount = questions.length - answeredCount;

  const flaggedCount = useMemo(() => {
    if (!sprint) return 0;
    return questions.filter((q) => Boolean(drafts[q.id]?.flagged)).length;
  }, [sprint, questions, drafts]);

  const gradedCount = useMemo(
    () =>
      questions.filter((q) => gradeStates[q.id]?.status === "graded").length,
    [questions, gradeStates]
  );

  const failedItems = useMemo(
    () =>
      questions.filter((q) => gradeStates[q.id]?.status === "failed"),
    [questions, gradeStates]
  );

  const hasPartialFailure = failedItems.length > 0;
  const firstQuotaError = useMemo(
    () =>
      failedItems
        .map((q) => gradeStates[q.id]?.error)
        .find((err) => err?.code === "quota_exceeded") ?? null,
    [failedItems, gradeStates]
  );
  const hasUnauthError = useMemo(
    () =>
      failedItems.some(
        (q) => gradeStates[q.id]?.error?.code === "unauthenticated"
      ),
    [failedItems, gradeStates]
  );
  const hasRetryableFailure = useMemo(
    () =>
      failedItems.some((q) => gradeStates[q.id]?.error?.retryable !== false),
    [failedItems, gradeStates]
  );

  // 1. Waiting for store hydration
  if (!hasHydrated) {
    return (
      <main className="flex h-screen h-[100dvh] flex-col overflow-hidden bg-canvas text-ink">
        <header className="apple-chrome safe-pt flex h-14 shrink-0 items-center justify-between border-b border-border-default px-4 sm:px-6">
          <Skeleton className="h-6 w-48" />
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-8 w-28" />
          </div>
        </header>
        <SkeletonGroup
          label="Loading exam booklet"
          className="grid flex-1 gap-4 p-5 lg:grid-cols-2 lg:p-8"
        >
          <div className="apple-card space-y-4 p-6">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </div>
          <div className="apple-card space-y-4 p-6">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </SkeletonGroup>
      </main>
    );
  }

  // 2. Fallback when sprint session does not exist
  if (!sprint || questions.length === 0 || !activeQuestion) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-6 py-12 text-ink">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={springs.smooth}
          className="apple-card w-full max-w-lg p-7 text-center sm:p-9"
        >
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-[10px] border border-border-default bg-subtle text-accent-legal">
            <Layers size={22} />
          </div>
          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-legal">
            Examplify Multi-Question Engine
          </p>
          <h1 className="serif mt-2 text-2xl font-semibold tracking-[-0.02em] text-ink">
            Booklet session not found
          </h1>
          <p className="mt-2.5 text-sm leading-6 text-ink-secondary">
            This sprint session is not in your current workspace. Launch a new
            timed booklet below.
          </p>

          {launchError && (
            <div className="mt-4 text-left">
              <Notice tone="error">{launchError.message}</Notice>
            </div>
          )}

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <motion.button
              type="button"
              disabled={launchingKind !== null}
              whileHover={subtleLift}
              whileTap={tapScale}
              onClick={() => handleLaunchNewSession("SPRINT_3")}
              className="flex min-h-[44px] flex-col items-start rounded-[10px] border border-border-default bg-canvas p-4 text-left transition hover:border-border-strong hover:bg-subtle disabled:opacity-60"
            >
              <span className="font-mono-tabular inline-flex items-center gap-1.5 rounded-[4px] border border-border-default bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
                <Clock3 size={11} /> 36 min · 3 Qs
              </span>
              <span className="mt-2.5 inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
                {launchingKind === "SPRINT_3" && (
                  <Loader2 size={13} className="animate-spin" />
                )}
                3-Question Bar Sprint
              </span>
              <span className="mt-1 text-xs text-ink-secondary">
                Timed three-problem Bar set
              </span>
            </motion.button>

            <motion.button
              type="button"
              disabled={launchingKind !== null}
              whileHover={subtleLift}
              whileTap={tapScale}
              onClick={() => handleLaunchNewSession("MOCK_BAR_6")}
              className="flex min-h-[44px] flex-col items-start rounded-[10px] border border-border-strong bg-subtle p-4 text-left transition hover:border-accent-legal disabled:opacity-60"
            >
              <span className="font-mono-tabular inline-flex items-center gap-1.5 rounded-[4px] bg-accent-primary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent-primary-fg">
                <Gavel size={11} /> 72 min · 6 SPJI
              </span>
              <span className="mt-2.5 inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
                {launchingKind === "MOCK_BAR_6" && (
                  <Loader2 size={13} className="animate-spin" />
                )}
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
              className="inline-flex items-center gap-1.5 text-accent-primary hover:underline"
            >
              <ArrowLeft size={13} /> Back to subject library
            </Link>
            <span className="text-border-strong">·</span>
            <Link href="/" className="text-ink-secondary hover:text-ink">
              Overview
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
          className="apple-card w-full max-w-lg p-8 text-center sm:p-10"
        >
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-[10px] border border-status-pass/30 bg-[var(--status-pass-bg)] text-status-pass">
            <CheckCircle2 size={24} />
          </div>
          <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-status-pass">
            Booklet submitted
          </p>
          <h1 className="serif mt-2 text-2xl font-semibold tracking-[-0.02em] text-ink">
            {sprint.title}
          </h1>
          <p className="mt-2 text-sm leading-6 text-ink-secondary">
            This booklet has been submitted. Open your report card or start a
            new timed session.
          </p>

          {launchError && (
            <div className="mt-4 text-left">
              <Notice tone="error">{launchError.message}</Notice>
            </div>
          )}

          <div className="mt-7 flex flex-col gap-3">
            <Link
              href={`/sprint/${encodeURIComponent(sprint.id)}/review`}
              className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-6 text-sm font-semibold sm:min-h-[40px]"
            >
              Open report card <ArrowRight size={15} />
            </Link>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={launchingKind !== null}
                onClick={() => handleLaunchNewSession("SPRINT_3")}
                className="apple-btn-secondary min-h-[44px] px-4 text-xs font-semibold sm:min-h-[38px]"
              >
                {launchingKind === "SPRINT_3" ? "Starting..." : "New 3-Q Sprint"}
              </button>
              <button
                type="button"
                disabled={launchingKind !== null}
                onClick={() => handleLaunchNewSession("MOCK_BAR_6")}
                className="apple-btn-secondary min-h-[44px] px-4 text-xs font-semibold text-accent-primary sm:min-h-[38px]"
              >
                {launchingKind === "MOCK_BAR_6"
                  ? "Starting..."
                  : "New 6-Subject Mock Bar"}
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

  const savedStatusText =
    saveState === "saving"
      ? "Saving..."
      : savedAt === "Not saved yet" ||
          savedAt === "Restored draft" ||
          savedAt === "Booklet ready"
        ? savedAt
        : `Saved ${savedAt}`;

  const quotaResetLabel = formatResetTime(firstQuotaError?.resetAt);
  const loginNextHref = `/login?next=${encodeURIComponent(`/sprint/${sprint.id}`)}`;

  return (
    <main className="flex h-screen h-[100dvh] flex-col overflow-hidden bg-canvas text-ink">
      {/* EXAMPLIFY MULTI-QUESTION TOP BAR */}
      <header className="apple-chrome safe-pt flex min-h-[56px] shrink-0 items-center justify-between gap-2.5 border-b border-border-default px-3.5 sm:px-5">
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
          {questions.map((qMeta, idx) => {
            const draft = drafts[qMeta.id];
            const isAnswered = (draft?.answer ?? "").trim().length > 0;
            const isFlagged = Boolean(draft?.flagged);
            const isActive = idx === safeIndex;

            return (
              <button
                key={qMeta.id}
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
                    className="relative z-10 h-1.5 w-1.5 rounded-[2px] bg-status-pass"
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

        {/* Right: Timer, Theme, Codals, Focus, Flag, Scratchpad, Submit */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div
            data-testid="sprint-timer"
            className={`font-mono-tabular flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-xs font-medium sm:text-sm ${timerStateClass}`}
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
            <>
              <div className="hidden sm:block">
                <ThemeToggle compact layoutGroup="sprint-theme-pill" />
              </div>

              <button
                type="button"
                onClick={() => setCodalsOpen(true)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium transition ${
                  sprint.mode === "SC_BAR"
                    ? "border-border-default bg-subtle/60 text-ink-muted hover:text-ink"
                    : codalsOpen
                      ? "border-accent-legal bg-subtle text-ink"
                      : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                }`}
                title={
                  sprint.mode === "SC_BAR"
                    ? "Codals locked in Bar Mode"
                    : "Open Philippine Codal Library"
                }
              >
                {sprint.mode === "SC_BAR" ? (
                  <Lock size={12} />
                ) : (
                  <BookText size={13} />
                )}
                <span className="hidden xl:inline">Codals</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setFocusMode((prev) => !prev)}
            aria-pressed={focusMode}
            title={
              focusMode ? "Exit Focus Mode (⌘⇧F)" : "Enter Focus Mode (⌘⇧F)"
            }
            className={`hidden h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium transition lg:inline-flex ${
              focusMode
                ? "border-accent-legal bg-subtle text-accent-legal"
                : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:bg-subtle hover:text-ink"
            }`}
          >
            {focusMode ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span className="hidden xl:inline">
              {focusMode ? "Exit Focus" : "Focus"}
            </span>
          </button>

          {!focusMode && (
            <button
              type="button"
              onClick={toggleFlagActiveQuestion}
              aria-pressed={activeDraft.flagged}
              title={
                activeDraft.flagged
                  ? "Unflag this question"
                  : "Flag this question to revisit before submitting"
              }
              className={`inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium transition ${
                activeDraft.flagged
                  ? "border-status-caution/40 bg-[var(--status-caution-bg)] text-status-caution"
                  : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:bg-subtle hover:text-ink"
              }`}
            >
              <Flag
                size={13}
                fill={activeDraft.flagged ? "currentColor" : "none"}
              />
              <span className="hidden sm:inline">
                {activeDraft.flagged ? "Flagged" : "Flag"}
              </span>
            </button>
          )}

          {!focusMode && (
            <button
              type="button"
              onClick={() => setScratchOpen((v) => !v)}
              className={`hidden h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium transition sm:inline-flex ${
                scratchOpen
                  ? "border-accent-legal bg-subtle text-accent-legal"
                  : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:bg-subtle hover:text-ink"
              }`}
            >
              <PanelRight size={14} />
              <span className="hidden md:inline">Scratchpad</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              flushActiveEditorToDrafts();
              setConfirmOpen(true);
            }}
            className="apple-btn-primary inline-flex min-h-[44px] items-center gap-1.5 px-3 text-xs font-semibold sm:min-h-[32px] sm:px-3.5"
          >
            <Send size={13} />
            <span className="hidden sm:inline">Submit Booklet</span>
            <span className="sm:hidden">Submit</span>
          </button>
        </div>
      </header>

      {/* Mobile / Portrait Tablet (< 1024px) Question Switcher + Fact Pattern / Write Answer Switch */}
      {isCompactViewport && (
        <div className="shrink-0 space-y-2 border-b border-border-default bg-surface px-3 py-2">
          <div className="flex items-center justify-between gap-2 overflow-x-auto">
            <div className="flex items-center gap-1.5">
              {questions.map((qMeta, idx) => {
                const draft = drafts[qMeta.id];
                const isAnswered = (draft?.answer ?? "").trim().length > 0;
                const isFlagged = Boolean(draft?.flagged);
                const isActive = idx === safeIndex;

                return (
                  <button
                    key={qMeta.id}
                    type="button"
                    onClick={() => switchToQuestion(idx)}
                    className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-[6px] px-2.5 py-1 text-xs font-medium transition ${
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

          <div className="flex items-center justify-between gap-2">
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
            <span className="shrink-0 font-mono text-[10.5px] text-ink-muted">
              {savedStatusText}
            </span>
          </div>
        </div>
      )}

      {/* SPLIT-SCREEN EXAMPLIFY WORKSPACE (>= 1024px) / TABBED (< 1024px) */}
      <PanelGroup direction="horizontal" className="min-h-0 flex-1">
        {/* LEFT PANE: FACT PATTERN & QUESTION NAV FOOTER */}
        <Panel
          defaultSize={48}
          minSize={isCompactViewport ? 0 : 28}
          className={`relative flex flex-col overflow-hidden ${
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
            className="relative flex-1 overflow-y-auto px-5 py-6 sm:px-10 sm:py-8"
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
                  className="absolute z-20 flex items-center gap-1 rounded-[8px] border border-border-strong bg-surface px-1.5 py-1 shadow-sm"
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
              {/* Source label & SC Bar official PDF link */}
              <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center rounded-[6px] border border-border-default bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-secondary">
                  {activeQuestion.sourceLabel}
                </span>
                {activeQuestion.sourceType === "SC_BAR" &&
                  activeQuestion.sourceUrl && (
                    <a
                      href={activeQuestion.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-accent-primary hover:underline"
                    >
                      Official SC PDF <ExternalLink size={11} />
                    </a>
                  )}
              </div>

              {/* Top Utility Strip */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink">
                  <span className={`h-2 w-2 rounded-[2px] ${spjiMeta.dot}`} />
                  Q{safeIndex + 1} · {spjiMeta.shortTitle} ({spjiMeta.weight}%)
                </span>

                <div className="flex items-center gap-2">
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

                  <div className="flex items-center gap-0.5 rounded-[6px] border border-border-default bg-surface p-0.5">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectHighlight("yellow")}
                      className="rounded-[4px] p-1.5 transition hover:bg-subtle"
                      title="Highlight Facts (Amber)"
                    >
                      <Highlighter size={14} className="text-status-caution" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectHighlight("green")}
                      className="rounded-[4px] p-1.5 transition hover:bg-subtle"
                      title="Highlight Dates & Parties (Sage)"
                    >
                      <Highlighter size={14} className="text-status-pass" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectHighlight("pink")}
                      className="rounded-[4px] p-1.5 transition hover:bg-subtle"
                      title="Highlight Issues & Exceptions (Rose)"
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

              {/* Fact Pattern Card */}
              <div className="apple-card p-6 sm:p-8">
                {activeDraft.flagged && (
                  <div className="mb-4 flex justify-end">
                    <span className="inline-flex items-center gap-1 rounded-[4px] border border-status-caution/40 bg-[var(--status-caution-bg)] px-2 py-0.5 text-[10px] font-semibold text-status-caution">
                      <Flag size={10} fill="currentColor" /> Flagged
                    </span>
                  </div>
                )}

                <HighlightedFactPattern
                  text={fullActiveQuestionText}
                  highlights={activeDraft.highlights}
                  fontSize={fontSize}
                  factRef={factRef}
                />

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
                    Follow strict ALAC discipline: begin with a categorical Yes
                    or No, cite the controlling Philippine law or doctrine,
                    apply it directly to every material fact, and conclude
                    concisely.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* LEFT PANE FOOTER: PREVIOUS / NEXT QUESTION NAVIGATION */}
          {!focusMode && (
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border-default bg-surface px-5 py-3">
              <button
                type="button"
                disabled={safeIndex === 0}
                onClick={() => switchToQuestion(safeIndex - 1)}
                className="apple-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 px-3.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[34px]"
              >
                <ChevronLeft size={14} /> Previous Question
              </button>

              <span className="font-mono-tabular text-xs font-medium text-ink-muted">
                Question {safeIndex + 1} of {questions.length}
              </span>

              {safeIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => switchToQuestion(safeIndex + 1)}
                  className="apple-btn-primary inline-flex min-h-[44px] items-center gap-1.5 px-3.5 text-xs font-semibold sm:min-h-[34px]"
                >
                  Next Question <ChevronRight size={14} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    flushActiveEditorToDrafts();
                    setConfirmOpen(true);
                  }}
                  className="apple-btn-primary inline-flex min-h-[44px] items-center gap-1.5 px-3.5 text-xs font-semibold sm:min-h-[34px]"
                >
                  Review &amp; Submit <Send size={13} />
                </button>
              )}
            </div>
          )}
        </Panel>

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

            {sprint.mode === "LAW_SCHOOL" && guideOpen && !focusMode && (
              <AlacChecklistBar items={alacChecklist} />
            )}

            {/* Plain-text-only essay editor */}
            <div
              ref={editorRef}
              role="textbox"
              aria-multiline="true"
              aria-label={`Q${safeIndex + 1} essay answer editor`}
              contentEditable
              suppressContentEditableWarning
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              onInput={(e) => {
                const nextText = readEditorPlainText(e.currentTarget);
                updateQuestionDraft(activeQuestionId, (curr) => ({
                  ...curr,
                  answer: nextText,
                }));
              }}
              onPaste={(e) => {
                const nextText = handlePlainTextPaste(e, editorRef.current);
                if (nextText !== null) {
                  updateQuestionDraft(activeQuestionId, (curr) => ({
                    ...curr,
                    answer: nextText,
                  }));
                }
              }}
              onKeyUp={refreshFormatStates}
              onMouseUp={refreshFormatStates}
              style={{ fontSize: `${fontSize}px` }}
              className="serif flex-1 overflow-y-auto whitespace-pre-wrap px-6 py-7 text-base leading-[1.85] text-ink outline-none sm:px-10 sm:py-9"
              data-placeholder={`Answer Q${safeIndex + 1} (${activeQuestion.subject}) here... Begin with a categorical Yes or No, cite controlling Philippine law, apply it to the material facts, and conclude.`}
            />

            {!focusMode && (
              <div className="flex items-center justify-between border-t border-border-default bg-canvas px-6 py-2 text-[11px] text-ink-muted">
                <span>
                  Examplify booklet · Q{safeIndex + 1} draft isolated ·
                  Spellcheck disabled
                </span>
                <span className="font-mono-tabular">{savedStatusText}</span>
              </div>
            )}
          </div>
        </Panel>
      </PanelGroup>

      {/* PER-QUESTION SCRATCHPAD */}
      <AnimatePresence>
        {scratchOpen && (
          <motion.aside
            initial={{ opacity: 0, x: 32, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.96 }}
            transition={springs.sheet}
            className="apple-card fixed right-3 top-[68px] z-30 w-[340px] max-w-[calc(100vw-1.5rem)] p-4 shadow-md sm:right-5 sm:p-5"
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
              className="h-60 w-full resize-none rounded-[6px] border border-border-default bg-canvas p-3.5 text-base leading-relaxed text-ink outline-none placeholder:text-ink-muted focus:border-accent-legal sm:text-xs"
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
              <button
                type="button"
                onClick={appendScratchpadToDraft}
                className="apple-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
              >
                <FilePlus2 size={13} /> Append to Q{safeIndex + 1}
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* SUBMIT BOOKLET DIALOG WITH PER-QUESTION PROGRESS AND PARTIAL-FAILURE RETRY */}
      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        busy={submitting || finalizing}
        title={
          remainingSeconds === 0
            ? "Time is up"
            : hasPartialFailure
              ? "Some answers are not graded yet"
              : "Submit exam booklet?"
        }
        description={
          hasPartialFailure
            ? `${gradedCount} of ${questions.length} graded. Retry only the remaining answers or finish now with ungraded items excluded.`
            : `Review unanswered and flagged items before grading all ${questions.length} questions.`
        }
        icon={<Gavel size={18} />}
      >
        <div className="space-y-4">
          {/* Summary Stats */}
          <div className="grid grid-cols-3 gap-2.5 rounded-[10px] border border-border-default bg-canvas p-3.5 text-center">
            <div>
              <p className="font-mono-tabular text-base font-semibold text-ink">
                {answeredCount} / {questions.length}
              </p>
              <p className="text-[11px] text-ink-muted">answered</p>
            </div>
            <div>
              <p
                className={`font-mono-tabular text-base font-semibold ${
                  flaggedCount > 0 ? "text-status-caution" : "text-ink"
                }`}
              >
                {flaggedCount}
              </p>
              <p className="text-[11px] text-ink-muted">flagged</p>
            </div>
            <div>
              <p className="font-mono-tabular text-base font-semibold text-ink">
                {formatTime(remainingSeconds)}
              </p>
              <p className="text-[11px] text-ink-muted">time left</p>
            </div>
          </div>

          {!hasPartialFailure && unansweredCount > 0 && (
            <div className="flex items-start gap-2 rounded-[10px] border border-[var(--status-caution)]/30 bg-[var(--status-caution-bg)] px-3 py-2.5 text-xs text-ink">
              <AlertTriangle
                size={15}
                className="mt-0.5 shrink-0 text-status-caution"
              />
              <span>
                {unansweredCount} unanswered question
                {unansweredCount === 1 ? "" : "s"} will be graded as blank (0).
              </span>
            </div>
          )}

          {hasPartialFailure && (
            <Notice
              tone="error"
              action={
                firstQuotaError ? (
                  <button
                    type="button"
                    onClick={() => openUpgrade(firstQuotaError)}
                    className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-semibold sm:min-h-[34px]"
                  >
                    Upgrade plan
                  </button>
                ) : hasUnauthError ? (
                  <Link
                    href={loginNextHref}
                    className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-semibold sm:min-h-[34px]"
                  >
                    Sign in
                  </Link>
                ) : undefined
              }
            >
              <p>
                {failedItems.length} question
                {failedItems.length === 1 ? "" : "s"} could not be graded.
                Already-graded answers are saved and will not be graded again.
              </p>
              {firstQuotaError && quotaResetLabel && (
                <p className="mt-1 text-xs text-ink-secondary">
                  Your daily limit resets on {quotaResetLabel}.
                </p>
              )}
            </Notice>
          )}

          {finalizeError && (
            <Notice
              tone="error"
              onRetry={finalizeError.retryable ? finalizeBooklet : undefined}
              retrying={finalizing}
              retryLabel="Retry finishing"
            >
              {finalizeError.message}
            </Notice>
          )}

          {/* Per-Question List with Live Grading Progress */}
          <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {questions.map((q, idx) => {
              const d = drafts[q.id];
              const hasAnswer = (d?.answer ?? "").trim().length > 0;
              const isFlagged = Boolean(d?.flagged);
              const words = countWords(d?.answer ?? "");
              const gState = gradeStates[q.id];

              return (
                <button
                  key={q.id}
                  type="button"
                  disabled={submitting || finalizing}
                  onClick={() => {
                    if (gState?.status === "graded") return;
                    setConfirmOpen(false);
                    switchToQuestion(idx);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-[8px] border border-border-default bg-canvas px-3 py-2 text-left text-xs transition hover:border-border-strong hover:bg-subtle disabled:opacity-75"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular font-semibold text-accent-primary">
                        Q{idx + 1}
                      </span>
                      <span className="truncate font-medium text-ink">
                        {q.subject}
                      </span>
                    </div>
                    {gState?.status === "failed" && gState.error && (
                      <p className="mt-0.5 truncate text-[11px] text-status-alert">
                        {gState.error.message}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {isFlagged && (
                      <span className="inline-flex items-center gap-1 rounded-[4px] border border-status-caution/30 bg-[var(--status-caution-bg)] px-2 py-0.5 text-[10px] font-semibold text-status-caution">
                        <Flag size={9} fill="currentColor" /> Flagged
                      </span>
                    )}

                    {gState?.status === "grading" ? (
                      <span className="inline-flex items-center gap-1 rounded-[4px] bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent-primary">
                        <Loader2 size={10} className="animate-spin" />
                        Grading...
                      </span>
                    ) : gState?.status === "graded" ? (
                      <span className="font-mono-tabular inline-flex items-center gap-1 rounded-[4px] bg-[var(--status-pass-bg)] px-2 py-0.5 text-[10px] font-semibold text-status-pass">
                        <Check size={10} />
                        Graded
                        {typeof gState.score === "number"
                          ? ` (${gState.score.toFixed(1)}/10)`
                          : ""}
                      </span>
                    ) : gState?.status === "failed" ? (
                      <span className="rounded-[4px] bg-[var(--status-alert-bg)] px-2 py-0.5 text-[10px] font-semibold text-status-alert">
                        Not graded yet
                      </span>
                    ) : (
                      <span
                        className={`font-mono-tabular rounded-[4px] px-2 py-0.5 text-[10px] font-semibold ${
                          hasAnswer
                            ? "bg-[var(--status-pass-bg)] text-status-pass"
                            : "bg-[var(--status-alert-bg)] text-status-alert"
                        }`}
                      >
                        {hasAnswer ? `${words}w` : "Unanswered"}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col-reverse justify-end gap-2 sm:flex-row">
            {!hasPartialFailure ? (
              <>
                <button
                  type="button"
                  disabled={submitting || finalizing}
                  onClick={() => setConfirmOpen(false)}
                  className="apple-btn-secondary min-h-[44px] px-4 text-xs font-semibold sm:min-h-[36px]"
                >
                  Return to booklet
                </button>
                <button
                  type="button"
                  data-autofocus=""
                  disabled={submitting || finalizing}
                  onClick={handleGradeUngraded}
                  className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 px-4 text-xs font-semibold disabled:opacity-60 sm:min-h-[36px]"
                >
                  {submitting || finalizing ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Send size={13} />
                  )}
                  {submitting
                    ? "Grading booklet..."
                    : finalizing
                      ? "Finalizing..."
                      : `Grade all ${questions.length} answers`}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={submitting || finalizing}
                  onClick={finalizeBooklet}
                  className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-60 sm:min-h-[36px]"
                >
                  {finalizing && <Loader2 size={13} className="animate-spin" />}
                  {finalizing
                    ? "Finishing..."
                    : "Finish with ungraded items"}
                </button>
                {hasRetryableFailure && (
                  <button
                    type="button"
                    data-autofocus=""
                    disabled={submitting || finalizing}
                    onClick={handleGradeUngraded}
                    className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center gap-2 px-4 text-xs font-semibold disabled:opacity-60 sm:min-h-[36px]"
                  >
                    {submitting ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <RotateCcw size={13} />
                    )}
                    {submitting
                      ? "Retrying..."
                      : `Retry ungraded (${failedItems.length})`}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </Dialog>

      <CodalDrawer
        open={codalsOpen}
        onClose={() => setCodalsOpen(false)}
        initialSubjectId={activeQuestion.spjiSubjectId}
        locked={sprint.mode === "SC_BAR"}
      />
    </main>
  );
}
