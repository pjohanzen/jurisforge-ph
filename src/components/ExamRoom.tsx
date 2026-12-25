"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Bold,
  BookText,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eraser,
  FilePlus2,
  Flag,
  GripVertical,
  Highlighter,
  Italic,
  ListChecks,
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
  getExamDraftKey,
  keepOtherVersion,
  loadExamDraft,
  loadRemainingSeconds,
  mergeDraft,
  readExamDraft,
  sameDraft,
  saveAuthResumeDraft,
  saveDraftClock,
  saveExamDraft,
  type DraftFields,
  type ExamDraftRecord,
} from "@/components/exam/draft-storage";
import {
  buildClientQuestionPayload,
  buildFullQuestionText,
  computeAlacChecklist,
  countWords,
  handlePlainTextPaste,
  readEditorPlainText,
  writeEditorPlainText,
} from "@/components/exam/exam-helpers";
import {
  ExamGradeFailure,
  gradeFailureFrom,
  isGradeResponse,
  type ExamFailure,
} from "@/components/exam/ExamGradeFailure";
import {
  rememberQuestion,
  useExamQuestion,
  useExamSiblings,
} from "@/components/exam/ExamQuestionSource";
import {
  ExamLoadError,
  ExamNotFound,
  ExamSkeleton,
  ExamSourceLine,
} from "@/components/exam/ExamStatus";
import { GradingLoadingPanel } from "@/components/exam/GradingLoadingPanel";
import { HighlightedFactPattern } from "@/components/exam/HighlightedFactPattern";
import { OtherVersionsNotice, useOtherVersions } from "@/components/exam/OtherVersions";
import { useMascot } from "@/components/mascot/MascotProvider";
import { AccountUnavailableNotice } from "@/components/session/AccountUnavailableNotice";
import { isStillSignedInAs } from "@/components/session/account-check";
import { useSession } from "@/components/session/SessionProvider";
import { ThemeCycleButton, ThemeToggle } from "@/components/ThemeProvider";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { api } from "@/lib/api/client";
import { LIMITS } from "@/lib/contracts/api";
import { isHiddenSensitiveQuestion } from "@/lib/corpus/content-flags";
import { addHighlight, formatTime } from "@/lib/exam-utils";
import { springs } from "@/lib/motion";
import { useStudyStore } from "@/lib/store";
import type { ExamMode, ExamQuestion, HighlightColor } from "@/lib/types/domain";

interface FloatingToolbarPos {
  top: number;
  left: number;
}

/** Answers shorter than this get a warning before they are submitted. */
const SHORT_ANSWER_WORDS = 30;

/** How often the clock is stored and the draft is compared with what other tabs wrote. */
const CLOCK_SAVE_SECONDS = 5;

const EMPTY_DRAFT: DraftFields = { answer: "", scratchpad: "", highlights: [] };

const draftFields = (record: ExamDraftRecord): DraftFields => ({
  answer: record.answer,
  scratchpad: record.scratchpad,
  highlights: record.highlights,
  attemptId: record.attemptId,
});

const clockTime = (date = new Date()) =>
  date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** Finds the question first, so the room itself always has one. `sessionId` is the question id. */
export default function ExamRoom({ sessionId }: { sessionId: string }) {
  const { setExamMode } = useMascot();
  const userId = useStudyStore((s) => s.activeUserId);
  const hidden = isHiddenSensitiveQuestion(sessionId);
  const state = useExamQuestion(hidden ? undefined : sessionId);

  useEffect(() => {
    setExamMode(true);
    return () => setExamMode(false);
  }, [setExamMode]);

  if (hidden) {
    return (
      <ExamNotFound
        title="We could not find that question"
        href="/subjects"
        action="Choose another question"
      >
        The link may be old or mistyped. Nothing you wrote has been removed.
      </ExamNotFound>
    );
  }
  if (state.status === "loading") return <ExamSkeleton label="Loading the question" />;
  if (state.status === "not_found") {
    return (
      <ExamNotFound
        title="We could not find that question"
        href="/subjects"
        action="Choose another question"
      >
        The link may be old or mistyped. Nothing you wrote has been removed.
      </ExamNotFound>
    );
  }
  if (state.status === "error") {
    return (
      <ExamLoadError
        error={state.error}
        onRetry={state.retry}
        path={`/exam/${sessionId}${window.location.search}`}
      />
    );
  }

  // Remounting on a change of account keeps one student's text out of another's room.
  return (
    <ExamRoomInner
      key={`${userId ?? "local"}:${state.question.id}`}
      userId={userId}
      question={state.question}
    />
  );
}

function ExamRoomInner({ userId, question }: { userId: string | null; question: ExamQuestion }) {
  const router = useRouter();
  const { notify } = useAppFeedback();
  const { openUpgrade } = useUpgrade();
  const { setUsage, refresh } = useSession();
  const profile = useStudyStore((s) => s.profile);
  const attempts = useStudyStore((s) => s.attempts);
  const flaggedQuestionIds = useStudyStore((s) => s.flaggedQuestionIds);
  const toggleFlagQuestion = useStudyStore((s) => s.toggleFlagQuestion);
  const saveAttempt = useStudyStore((s) => s.saveAttempt);

  const gradedQuestionIds = useMemo(
    () => new Set(attempts.filter((a) => a.evaluation).map((a) => a.questionId)),
    [attempts]
  );
  const flaggedSet = useMemo(
    () => new Set(flaggedQuestionIds),
    [flaggedQuestionIds]
  );

  const subjectQuestions = useExamSiblings(question);
  const subjectIndex = Math.max(
    0,
    subjectQuestions.findIndex((q) => q.id === question.id)
  );
  const prevQuestion =
    subjectIndex > 0 ? subjectQuestions[subjectIndex - 1] : null;
  const nextQuestion =
    subjectIndex < subjectQuestions.length - 1
      ? subjectQuestions[subjectIndex + 1]
      : null;
  const initialSeconds = Math.max(
    60,
    (Number(profile?.timerMinutes) || 12) * 60
  );

  // Read once, after the account is known (the loader guarantees it).
  const [draft] = useState(() => loadExamDraft(userId, question.id));

  const [mode, setMode] = useState<ExamMode>(() => {
    const requested = new URLSearchParams(window.location.search).get("mode");
    return requested === "LAW_SCHOOL" || requested === "SC_BAR" ? requested : profile.defaultMode;
  });
  const [seconds, setSeconds] = useState(
    () => loadRemainingSeconds(userId, question.id, draft?.remainingSeconds) ?? initialSeconds
  );
  const [paused, setPaused] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarFilter, setSidebarFilter] = useState<"all" | "flagged">("all");
  const [isCompactViewport, setIsCompactViewport] = useState(false);
  const [mobilePane, setMobilePane] = useState<"facts" | "answer">("facts");
  const [text, setText] = useState(() => ({
    answer: draft?.answer ?? "",
    scratchpad: draft?.scratchpad ?? "",
    highlights: draft?.highlights ?? [],
  }));
  const { answer, scratchpad, highlights } = text;
  const [scratchOpen, setScratchOpen] = useState(false);
  const [codalsOpen, setCodalsOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(() => mode === "LAW_SCHOOL");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState<ExamFailure | null>(null);
  const [fontSize, setFontSize] = useState<16 | 18 | 20>(18);
  const [savedAt, setSavedAt] = useState<string | null>(() =>
    draft && Date.parse(draft.updatedAt) > 0 ? clockTime(new Date(draft.updatedAt)) : null
  );
  const [saveFailed, setSaveFailed] = useState(false);
  /** Another tab submitted or removed the draft this tab was showing. */
  const [removedElsewhere, setRemovedElsewhere] = useState(false);
  const otherVersions = useOtherVersions(userId, question.id);
  const reloadVersions = otherVersions.reload;
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
  });
  const [floatingPos, setFloatingPos] = useState<FloatingToolbarPos | null>(
    null
  );

  const editorRef = useRef<HTMLDivElement | null>(null);
  const factRef = useRef<HTMLParagraphElement>(null);
  const factPaneRef = useRef<HTMLDivElement>(null);
  /** The current text. Changed only through `updateText` and `sync`, ahead of the render. */
  const textRef = useRef(text);
  const secondsRef = useRef(seconds);
  const attemptIdRef = useRef(draft?.attemptId);
  /** What this tab last read from or wrote to the device. `present` is false when nothing was there. */
  const baseRef = useRef<{ draft: DraftFields; present: boolean } | null>(null);
  if (baseRef.current === null) {
    const stored = readExamDraft(userId, question.id);
    baseRef.current = stored
      ? { draft: draftFields(stored), present: true }
      : { draft: EMPTY_DRAFT, present: false };
  }
  const removedRef = useRef(false);
  const inFlightRef = useRef(false);
  /** Set once the grade is saved, so nothing writes the finished draft back. */
  const doneRef = useRef(false);
  const mountedRef = useRef(true);
  const timeUpShownRef = useRef(false);

  const snapshot = useCallback(
    () => ({
      ...textRef.current,
      remainingSeconds: secondsRef.current,
      attemptId: attemptIdRef.current,
    }),
    []
  );

  /**
   * Reads what the device holds now, takes what other tabs changed, and writes only what this tab
   * changed. It compares the text itself, so it also works for a tab that slept through every event.
   */
  const sync = useCallback(
    (write: boolean) => {
      if (doneRef.current) return;
      const base = baseRef.current!;
      const mine: DraftFields = { ...textRef.current, attemptId: attemptIdRef.current };
      const edited = !sameDraft(mine, base.draft);
      const stored = readExamDraft(userId, question.id);
      let next = mine;

      if (stored) {
        const { merged, displaced } = mergeDraft(base.draft, mine, stored);
        if (displaced) {
          if (!write) return;
          // The other tab's text is set aside first. If that fails, it stays where it is.
          const kept = keepOtherVersion(userId, question.id, {
            answer: stored.answer,
            scratchpad: stored.scratchpad,
            savedAt: stored.updatedAt,
          });
          if (!kept) {
            setSaveFailed(true);
            return;
          }
          reloadVersions();
        }
        next = merged;
        attemptIdRef.current = merged.attemptId;
        if (!sameDraft({ ...merged, attemptId: undefined }, { ...mine, attemptId: undefined })) {
          textRef.current = {
            answer: merged.answer,
            scratchpad: merged.scratchpad,
            highlights: merged.highlights,
          };
          setText(textRef.current);
          if (merged.answer !== mine.answer) writeEditorPlainText(editorRef.current, merged.answer);
        }
        const fromOtherTab = !sameDraft(draftFields(stored), base.draft);
        baseRef.current = { draft: draftFields(stored), present: true };
        removedRef.current = false;
        setRemovedElsewhere(false);
        if (sameDraft(merged, stored)) {
          setSaveFailed(false);
          if (fromOtherTab) setSavedAt(clockTime(new Date(stored.updatedAt)));
          return;
        }
      } else if (stored === null) {
        if (base.present) {
          // Submitted or removed in another tab. Writing it again would bring a finished draft back.
          baseRef.current = { ...base, present: false };
          removedRef.current = true;
          setRemovedElsewhere(Boolean(mine.answer.trim() || mine.scratchpad.trim()));
        }
        if (!edited) return;
        // The old id belongs to the submitted text. New writing needs its own.
        if (mine.attemptId === base.draft.attemptId) attemptIdRef.current = undefined;
        next = { ...mine, attemptId: attemptIdRef.current };
      } else if (!edited) {
        return;
      }

      if (!write) return;
      const saved = saveExamDraft(userId, question.id, {
        answer: next.answer,
        scratchpad: next.scratchpad,
        highlights: next.highlights,
        attemptId: next.attemptId,
        remainingSeconds: secondsRef.current,
      });
      setSaveFailed(!saved);
      if (!saved) return;
      baseRef.current = { draft: next, present: true };
      removedRef.current = false;
      setRemovedElsewhere(false);
      setSavedAt(clockTime());
    },
    [userId, question.id, reloadVersions]
  );
  const persist = useCallback(() => sync(true), [sync]);

  /** Every change the student makes goes through here and reaches the device at once. */
  const updateText = useCallback(
    (change: Partial<typeof text>) => {
      textRef.current = { ...textRef.current, ...change };
      setText(textRef.current);
      sync(true);
    },
    [sync]
  );

  const saveLabel = saveFailed
    ? "Not saved on this device"
    : savedAt
    ? `Saved ${savedAt}`
    : "Not saved yet";

  const attachEditor = useCallback((node: HTMLDivElement | null) => {
    editorRef.current = node;
    if (node && !node.textContent) writeEditorPlainText(node, textRef.current.answer);
  }, []);

  function replaceAnswer(next: string) {
    writeEditorPlainText(editorRef.current, next);
    updateText({ answer: next });
  }

  const saveClock = useCallback(() => {
    // A finished draft has no clock, or the next attempt would start with what was left of this one.
    if (doneRef.current || removedRef.current) return;
    saveDraftClock(userId, question.id, secondsRef.current);
  }, [userId, question.id]);

  // A tick stores the clock and picks up other tabs' text. It never writes text.
  useEffect(() => {
    if (seconds % CLOCK_SAVE_SECONDS !== 0) return;
    sync(false);
    saveClock();
  }, [seconds, sync, saveClock]);

  useEffect(() => {
    mountedRef.current = true;
    const save = () => {
      persist();
      saveClock();
    };
    const key = getExamDraftKey(userId, question.id);
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === key) persist();
    };
    persist();
    document.addEventListener("visibilitychange", save);
    window.addEventListener("pagehide", save);
    window.addEventListener("pageshow", persist);
    window.addEventListener("focus", persist);
    window.addEventListener("storage", onStorage);
    return () => {
      mountedRef.current = false;
      document.removeEventListener("visibilitychange", save);
      window.removeEventListener("pagehide", save);
      window.removeEventListener("pageshow", persist);
      window.removeEventListener("focus", persist);
      window.removeEventListener("storage", onStorage);
      save();
    };
  }, [persist, saveClock, userId, question.id]);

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

  // Counts down to a deadline: a throttled background tab cannot gain time.
  const running = !paused && !confirmOpen && !submitting;
  useEffect(() => {
    if (!running) return;
    const deadline = Date.now() + secondsRef.current * 1000;
    const sync = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      secondsRef.current = left;
      setSeconds(left);
    };
    const id = setInterval(sync, 500);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", sync);
      sync();
    };
  }, [running]);

  useEffect(() => {
    if (seconds !== 0 || timeUpShownRef.current || submitting) return;
    timeUpShownRef.current = true;
    setConfirmOpen(true);
  }, [seconds, submitting]);

  async function submit() {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setConfirmOpen(false);
    setFailure(null);
    setSubmitting(true);

    // Another tab may have newer text, or may already be sending this one under its own id.
    persist();
    // Stored before the request, and reused on every retry, so the server never grades twice.
    const attemptId = (attemptIdRef.current ??= generateAttemptId());
    persist();
    const sent = textRef.current;

    try {
      if (!(await isStillSignedInAs(userId))) {
        notify("Someone else signed in on this browser, so nothing was submitted.", {
          tone: "info",
        });
        await refresh();
        return;
      }
      const response = await api.grade({
        attemptId,
        questionId: question.id,
        question: buildClientQuestionPayload(question),
        answer: sent.answer,
        scratchpad: sent.scratchpad.slice(0, LIMITS.scratchpadChars),
        highlights: sent.highlights.slice(0, LIMITS.highlights),
        timeSpentSeconds: Math.min(6 * 3600, Math.max(1, initialSeconds - secondsRef.current)),
        mode,
      });
      if (!isGradeResponse(response)) throw new Error("The reply carried no grade.");
      // The account changed while we waited. The draft stays where it was.
      if (useStudyStore.getState().activeUserId !== userId) return;

      rememberQuestion(question);
      saveAttempt(response.attempt);
      setUsage(response.usage);

      if (response.attempt.answer.trim() !== sent.answer.trim()) {
        // An earlier try had already been graded. Keep the newer text as a new draft.
        attemptIdRef.current = undefined;
        persist();
        setFailure({ kind: "earlier", attemptId: response.attempt.id });
        return;
      }

      const stored = readExamDraft(userId, question.id);
      const newerElsewhere =
        stored && (stored.answer !== sent.answer || stored.scratchpad !== sent.scratchpad);
      doneRef.current = true;
      if (newerElsewhere) {
        notify("Newer writing from another tab was kept as a draft.", { tone: "info" });
      } else {
        deleteExamDraft(userId, question.id);
      }
      if (mountedRef.current) router.push(`/review/${response.attempt.id}`);
    } catch (cause) {
      const next = gradeFailureFrom(cause);
      // This id belongs to another account's attempt, so the next try needs a new one.
      if (next.kind === "api" && next.error.code === "conflict") attemptIdRef.current = undefined;
      persist();
      setFailure(next);
      if (next.kind === "api" && next.error.code === "quota_exceeded") openUpgrade(next.error);
    } finally {
      if (!doneRef.current) {
        inFlightRef.current = false;
        setSubmitting(false);
      }
    }
  }

  const wordCount = useMemo(() => countWords(answer), [answer]);
  const alacChecklist = useMemo(() => computeAlacChecklist(answer), [answer]);
  const overLimit = answer.length > LIMITS.answerChars;
  const warning = overLimit
    ? `Your answer is longer than ${LIMITS.answerChars.toLocaleString()} characters. Shorten it before you submit.`
    : !answer.trim()
    ? "Your answer is blank. It will be scored 0."
    : wordCount < SHORT_ANSWER_WORDS
    ? `Your answer is very short (${wordCount} ${wordCount === 1 ? "word" : "words"}).`
    : null;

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
    updateText({
      highlights: addHighlight(textRef.current.highlights, {
        start,
        end: start + text.length,
        color,
        text,
      }),
    });
    selection.removeAllRanges();
    setFloatingPos(null);
  }

  function clearAllHighlights() {
    if (!highlights.length) return;
    const backup = highlights;
    updateText({ highlights: [] });
    notify("Highlights cleared", {
      tone: "info",
      actionLabel: "Undo",
      onAction: () => updateText({ highlights: backup }),
    });
  }

  function clearEditorDraft() {
    if (!answer.trim()) return;
    const backup = answer;
    replaceAnswer("");
    notify("Draft cleared", {
      tone: "info",
      actionLabel: "Undo",
      onAction: () => replaceAnswer(backup),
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
    replaceAnswer(next);
    setScratchOpen(false);
    notify("Outline appended to your essay draft");
  }

  function handleModeChange(nextMode: ExamMode) {
    setMode(nextMode);
    if (nextMode === "SC_BAR") {
      setPaused(false);
      setGuideOpen(false);
      notify("Bar Mode is on. Codals are locked.", {
        tone: "info",
      });
    } else {
      setGuideOpen(true);
      notify("Practice Mode is on. ALAC checklist and codals unlocked.");
    }
  }

  const fullQuestionText = useMemo(() => buildFullQuestionText(question), [question]);

  const timerStateClass =
    seconds < 60
      ? "timer-danger border-status-alert bg-[var(--status-alert-bg)] text-status-alert"
      : seconds < 180
      ? "border-status-caution bg-[var(--status-caution-bg)] text-status-caution"
      : "border-border-default bg-canvas text-ink";

  const subjectFlaggedCount = useMemo(
    () => subjectQuestions.filter((q) => flaggedSet.has(q.id)).length,
    [subjectQuestions, flaggedSet]
  );
  const isCurrentFlagged = flaggedSet.has(question.id);

  function handleToggleFlag() {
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
    router.push(
      `/exam/${targetId}${mode === "LAW_SCHOOL" ? "?mode=LAW_SCHOOL" : ""}`
    );
  }

  return (
    <main className="flex h-screen h-[100dvh] flex-col overflow-hidden bg-canvas text-ink">
      {/* FROSTED APPLE EXAM TOP BAR */}
      <header className="apple-chrome safe-pt flex min-h-[56px] shrink-0 items-center justify-between gap-1.5 border-b border-border-default px-2 sm:gap-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          {!focusMode && (
            <>
              <Link
                href="/subjects"
                className="flex min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[4px] px-2 py-1 text-xs font-medium text-ink-secondary transition hover:bg-subtle hover:text-ink sm:min-w-0"
                title="Exit to subject library"
              >
                <ArrowLeft size={14} aria-hidden="true" />
                <span className="hidden items-center gap-1.5 sm:inline-flex">
                  <Scale size={14} className="text-accent-legal" />
                  <span className="font-semibold text-ink">JurisForge</span>
                </span>
              </Link>
              <div className="hidden h-5 w-px bg-border-default sm:block" />
            </>
          )}
          <div className="flex min-w-0 items-center gap-2.5">
            {!focusMode && subjectQuestions.length > 1 && (
              <button
                type="button"
                onClick={() => setSidebarOpen((v) => !v)}
                aria-label={`Q${subjectIndex + 1}/${subjectQuestions.length}. Toggle questions sidebar`}
                aria-expanded={sidebarOpen}
                title="Toggle questions sidebar"
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border px-2.5 text-xs font-medium transition ${
                  sidebarOpen
                    ? "border-accent-primary/40 bg-accent-soft text-accent-primary"
                    : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:text-ink"
                }`}
              >
                <PanelLeft size={14} aria-hidden="true" className="hidden sm:block" />
                <span className="font-mono-tabular sm:hidden">
                  Q{subjectIndex + 1}/{subjectQuestions.length}
                </span>
                <span className="hidden xl:inline">Questions</span>
              </button>
            )}
            {/* Phones have no room for this line. The questions button shows the number there. */}
            <div className="sr-only sm:not-sr-only sm:min-w-0">
              <p className="truncate font-mono text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                {question.subject}
                {focusMode ? " · FOCUS" : ""}
              </p>
              <h1 className="truncate font-mono-tabular text-xs font-semibold text-ink sm:text-sm">
                {subjectQuestions.length > 1
                  ? `Question ${subjectIndex + 1} of ${subjectQuestions.length}`
                  : `Question ${question.questionNumber ?? 1}`}
              </h1>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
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
          <span className="hidden items-center gap-1.5 font-mono text-[11px] text-ink-muted xl:inline-flex">
            <span
              className={`h-1.5 w-1.5 rounded-[2px] ${
                saveFailed ? "bg-status-alert" : "bg-status-pass"
              }`}
            />
            {saveLabel}
          </span>

          {/* Countdown Timer */}
          <div
            title="Time left. The clock stops while the submit dialog is open and while this page is closed."
            className={`font-mono-tabular flex h-8 items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-semibold ${timerStateClass}`}
          >
            <Clock3 size={13} aria-hidden="true" className="hidden sm:block" />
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
              <div className="hidden sm:block xl:hidden">
                <ThemeCycleButton />
              </div>
              <div className="hidden xl:block">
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
                    : "Open codals"
                }
              >
                {mode === "SC_BAR" ? <Lock size={12} /> : <BookText size={13} />}
                <span className="hidden xl:inline">Codals</span>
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
                <span className="hidden xl:inline">Scratchpad</span>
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
            onClick={() => setConfirmOpen(true)}
            disabled={submitting}
            className="apple-btn-primary inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold sm:h-8 sm:px-3.5"
          >
            <Send size={13} aria-hidden="true" className="hidden sm:block" /> Submit
          </button>
        </div>
      </header>

      <AccountUnavailableNotice className="shrink-0 px-3 pt-2 sm:px-6" />
      {(failure || saveFailed || removedElsewhere || otherVersions.versions.length > 0) && (
        <div className="max-h-[40dvh] shrink-0 space-y-2 overflow-y-auto px-3 pt-2 sm:px-6">
          {saveFailed && (
            <Notice title="Your draft could not be saved on this device">
              Copy your answer somewhere safe before you leave this page.
            </Notice>
          )}
          {removedElsewhere && !submitting && (
            <Notice tone="caution" title="This draft was submitted or removed in another tab">
              Your text is still shown here. If you change it, it is saved as a new draft.
            </Notice>
          )}
          <OtherVersionsNotice versions={otherVersions.versions} onDelete={otherVersions.remove} />
          {failure && (
            <ExamGradeFailure
              failure={failure}
              onRetry={() => void submit()}
              onUpgrade={openUpgrade}
              signInHref={`/login?next=${encodeURIComponent(
                `/exam/${question.id}${mode === "LAW_SCHOOL" ? "?mode=LAW_SCHOOL" : ""}`
              )}`}
              onSignIn={() => saveAuthResumeDraft(userId, question.id, snapshot())}
            />
          )}
        </div>
      )}

      {/* MOBILE / PORTRAIT TABLET (< 1024px) STICKY VIEW SWITCHER */}
      {isCompactViewport && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border-default bg-surface px-3 py-2">
          <div className="apple-segmented grid flex-1 grid-cols-2">
            <button
              type="button"
              onClick={() => setMobilePane("facts")}
              className={`min-h-[36px] rounded-[7px] px-2 text-xs transition-colors ${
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
              className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[7px] px-2 text-xs transition-colors ${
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
            className={`shrink-0 text-[11px] ${saveFailed ? "text-status-alert" : "text-ink-muted"}`}
          >
            {saveFailed ? "Not saved" : "Saved"}
          </span>
        </div>
      )}

      {/* WORKSPACE: QUESTIONS SIDEBAR + SPLIT-SCREEN / TABBED EXAM */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <AnimatePresence initial={false}>
          {!focusMode && sidebarOpen && subjectQuestions.length > 1 && (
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
                    {subjectQuestions.length} Questions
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
                    All ({subjectQuestions.length})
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
                {subjectQuestions
                  .map((q, idx) => ({ q, idx }))
                  .filter(
                    ({ q }) =>
                      sidebarFilter === "all" || flaggedSet.has(q.id)
                  )
                  .map(({ q, idx }) => {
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
                          Question {idx + 1}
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

      <PanelGroup
        direction="horizontal"
        className="h-full min-w-0 flex-1"
      >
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
                  <span className="h-2 w-2 rounded-[2px] bg-[#D4A74A]" />
                  Fact
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectHighlight("green")}
                  className="flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-[11px] font-medium hover:opacity-80"
                >
                  <span className="h-2 w-2 rounded-[2px] bg-[#6BB38E]" />
                  Party
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectHighlight("pink")}
                  className="flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-[11px] font-medium hover:opacity-80"
                >
                  <span className="h-2 w-2 rounded-[2px] bg-[#E07A7A]" />
                  Issue
                </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mx-auto max-w-[65ch]">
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

              {/* Judicial Fact Pattern Card — Single Paragraph, Blind Issue Spotting */}
              <div className="apple-card p-6 sm:p-8">
                <div className="mb-4">
                  <ExamSourceLine question={question} />
                </div>
                <HighlightedFactPattern
                  text={fullQuestionText}
                  highlights={highlights}
                  fontSize={fontSize}
                  factRef={factRef}
                />

                <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-border-default pt-3.5 text-[11px] text-ink-muted">
                  <span>
                    Select text to mark Facts (Amber), Parties (Sage), or Issues
                    (Rose)
                  </span>
                  {highlights.length > 0 && (
                    <span className="font-mono font-medium text-ink-secondary">
                      {highlights.length} highlight
                      {highlights.length > 1 ? "s" : ""}
                    </span>
                  )}
                </div>
              </div>

              {!focusMode && subjectQuestions.length > 1 && (
                <div className="mt-4 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={!prevQuestion}
                    onClick={() => prevQuestion && goToQuestion(prevQuestion.id)}
                    className="apple-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ChevronLeft size={14} /> Previous Question
                  </button>
                  <span className="font-mono-tabular text-xs font-medium text-ink-muted">
                    {subjectIndex + 1} / {subjectQuestions.length}
                  </span>
                  <button
                    type="button"
                    disabled={!nextQuestion}
                    onClick={() => nextQuestion && goToQuestion(nextQuestion.id)}
                    className="apple-btn-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-35"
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
                    Follow strict ALAC discipline: begin with a categorical Yes
                    or No, cite the controlling Philippine law or doctrine,
                    apply it directly to the material facts, and conclude
                    concisely.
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

        {/* RIGHT PANE: ESSAY EDITOR */}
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
                      ? "bg-subtle text-ink border border-border-strong"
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
                      ? "bg-subtle text-ink border border-border-strong"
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
                      ? "bg-subtle text-ink border border-border-strong"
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

            {/* Writing Area */}
            <div
              ref={attachEditor}
              contentEditable={!submitting}
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-label="Your answer"
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              onInput={(e) => updateText({ answer: readEditorPlainText(e.currentTarget) })}
              onPaste={(e) => {
                const next = handlePlainTextPaste(e, editorRef.current);
                if (next !== null) updateText({ answer: next });
              }}
              onDrop={(e) => e.preventDefault()}
              onKeyUp={refreshFormatStates}
              onMouseUp={refreshFormatStates}
              style={{ fontSize: `${fontSize}px` }}
              className="serif flex-1 overflow-y-auto whitespace-pre-wrap px-6 py-7 leading-[1.85] text-ink outline-none sm:px-10 sm:py-9"
              data-placeholder="No. Under Article ... (Begin with a categorical Yes or No, cite the controlling Philippine law, apply it to the material facts, and conclude.)"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-default bg-canvas px-5 py-2 text-[11px] text-ink-muted">
              <span>
                Spellcheck off ·{" "}
                <kbd className="rounded-[3px] border border-border-default bg-surface px-1 py-0.5 font-mono text-[10px]">
                  ⌘⇧F
                </kbd>{" "}
                Focus ·{" "}
                <kbd className="rounded-[3px] border border-border-default bg-surface px-1 py-0.5 font-mono text-[10px]">
                  ⌘⇧S
                </kbd>{" "}
                Scratchpad
              </span>
              <span aria-live="polite">{saveLabel}</span>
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
              onClick={() => setScratchOpen(false)}
              aria-label="Close scratchpad"
              className="rounded-[4px] p-1 text-ink-muted hover:bg-subtle hover:text-ink"
            >
              <X size={15} />
            </button>
          </div>
          <textarea
            value={scratchpad}
            aria-label="Issue scratchpad"
            maxLength={LIMITS.scratchpadChars}
            onChange={(e) => updateText({ scratchpad: e.target.value })}
            placeholder="A: Yes/No&#10;L: Civil Code Art. ...&#10;A: Material facts ...&#10;C: Remedy ..."
            className="h-56 w-full resize-none rounded-[6px] border border-border-default bg-canvas p-3 text-base leading-relaxed text-ink outline-none sm:text-xs focus:border-accent-legal"
          />
          <div className="mt-3 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => updateText({ scratchpad: "" })}
              className="text-xs font-medium text-ink-muted hover:text-ink"
            >
              Clear notes
            </button>
            <button
              type="button"
              onClick={appendScratchpadToDraft}
              className="inline-flex h-8 items-center gap-1.5 rounded-[6px] bg-accent-primary px-3 text-xs font-medium text-accent-primary-fg hover:bg-accent-primary-hover"
            >
              <FilePlus2 size={13} /> Append to essay
            </button>
          </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* SUBMISSION CONFIRMATION */}
      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={seconds === 0 ? "Time is up" : "Submit for ALAC grading?"}
        description={
          seconds === 0
            ? "Your text is kept. Submit it when you are ready."
            : "Your answer is graded on the four ALAC pillars."
        }
      >
        <dl className="grid grid-cols-3 divide-x divide-border-default rounded-[6px] border border-border-default bg-canvas py-3 text-center">
          {[
            { label: "words", value: wordCount },
            { label: "time left", value: formatTime(seconds) },
            { label: "highlights", value: highlights.length },
          ].map((stat) => (
            <div key={stat.label} className="flex flex-col-reverse">
              <dt className="text-[11px] text-ink-muted">{stat.label}</dt>
              <dd className="font-mono-tabular text-base font-semibold text-ink">{stat.value}</dd>
            </div>
          ))}
        </dl>

        {warning && (
          <div className="mt-3">
            <Notice tone="caution">{warning}</Notice>
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            data-autofocus
            onClick={() => setConfirmOpen(false)}
            className="apple-btn-secondary inline-flex min-h-[44px] items-center px-3.5 text-xs font-semibold sm:min-h-[34px]"
          >
            Keep writing
          </button>
          <button
            type="button"
            disabled={overLimit}
            onClick={() => void submit()}
            className="apple-btn-primary inline-flex min-h-[44px] items-center gap-1.5 px-4 text-xs font-semibold disabled:opacity-60 sm:min-h-[34px]"
          >
            <Send size={12} aria-hidden="true" /> Submit answer
          </button>
        </div>
      </Dialog>

      {submitting && <GradingLoadingPanel />}

      <CodalDrawer
        open={codalsOpen}
        onClose={() => setCodalsOpen(false)}
        initialSubjectId={question.spjiSubjectId}
        locked={mode === "SC_BAR"}
        onUnlock={() => handleModeChange("LAW_SCHOOL")}
      />
    </main>
  );
}
