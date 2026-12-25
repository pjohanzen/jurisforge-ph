"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Bold,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eraser,
  FilePlus2,
  Flag,
  GripHorizontal,
  GripVertical,
  Highlighter,
  Italic,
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
import { useUpgrade } from "@/components/billing/UpgradeProvider";
import {
  deleteOtherVersionsForQuestion,
  generateAttemptId,
  getExamDraftKey,
  keepOtherVersion,
  loadRemainingSeconds,
  mergeDraft,
  coversText,
  sameDraft,
  saveDraftClock,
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
import { isGradeResponse } from "@/components/exam/ExamGradeFailure";
import { rememberQuestion } from "@/components/exam/ExamQuestionSource";
import { ExamSourceLine } from "@/components/exam/ExamStatus";
import { GradingLoadingPanel } from "@/components/exam/GradingLoadingPanel";
import { HighlightedFactPattern } from "@/components/exam/HighlightedFactPattern";
import { OtherVersionsNotice, useOtherVersions } from "@/components/exam/OtherVersions";
import {
  deleteSprintDraft,
  emptySprintItem,
  loadSprintDraft,
  readSprintDraft,
  saveSprintDraft,
  toSprintItem,
} from "@/components/exam/SprintDraftStorage";
import {
  buildSprintReport,
  gradedAttemptFor,
  isUuid,
  runSprintGrading,
  type ItemStatus,
} from "@/components/exam/SprintGrading";
import {
  SprintUnavailable,
  useSprintSession,
  type ReadySprint,
} from "@/components/exam/SprintSessionSource";
import {
  SprintFinishDialog,
  SprintGradeStatus,
  SprintSubmitDialog,
  type SprintFailure,
  type SprintItemSummary,
} from "@/components/exam/SprintSubmission";
import { useMascot } from "@/components/mascot/MascotProvider";
import { AccountUnavailableNotice } from "@/components/session/AccountUnavailableNotice";
import { isStillSignedInAs } from "@/components/session/account-check";
import { useSession } from "@/components/session/SessionProvider";
import { ThemeCycleButton, ThemeToggle } from "@/components/ThemeProvider";
import { Notice } from "@/components/ui/Notice";
import { ApiError, api } from "@/lib/api/client";
import { LIMITS } from "@/lib/contracts/api";
import { addHighlight, formatTime } from "@/lib/exam-utils";
import { springs, tapScale } from "@/lib/motion";
import { useStudyStore } from "@/lib/store";
import { getSpjiMeta } from "@/lib/syllabus/ph-subjects";
import type { HighlightColor, SprintItemDraft } from "@/lib/types/domain";

interface FloatingToolbarPos {
  top: number;
  left: number;
}

/** How often unsaved writing goes to the account. */
const SERVER_SAVE_MS = 10_000;

const clockTime = () =>
  new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

const toApiError = (cause: unknown) =>
  cause instanceof ApiError
    ? cause
    : new ApiError({
        code: "internal",
        message: "We did not get a reply we could use. Please try again.",
        status: 0,
        retryable: true,
      });

/** How often the clock is stored and the booklet is compared with what other tabs wrote. */
const CLOCK_SAVE_SECONDS = 5;

const isTooLong = (draft: SprintItemDraft | undefined) =>
  (draft?.answer.length ?? 0) > LIMITS.answerChars;

/**
 * The given questions, as the server takes them. One answer over the limit would make it refuse
 * them all, so callers leave that one out.
 */
function forServer(
  drafts: Record<string, SprintItemDraft>,
  ids: string[],
  options: { includeBaseRev?: boolean } = {}
) {
  return Object.fromEntries(
    ids.map((id) => {
      const { attemptId, rev, ...draft } = drafts[id];
      const body = {
        ...draft,
        scratchpad: draft.scratchpad.slice(0, LIMITS.scratchpadChars),
        highlights: draft.highlights.slice(0, LIMITS.highlights),
      };
      const withAttempt = isUuid(attemptId) ? { ...body, attemptId } : body;
      return [
        id,
        options.includeBaseRev ? { ...withAttempt, baseRev: rev ?? 0 } : withAttempt,
      ];
    })
  );
}

const ACCOUNT_CHANGED = "Someone else signed in on this browser, so nothing was submitted.";

class EarlierVersionGraded extends Error {
  constructor(readonly questionId: string, readonly attemptId: string) {
    super("An earlier version was already graded.");
  }
}

/** Finds the booklet first, so the room itself always has one. */
export default function SprintExamRoom({ sprintId }: { sprintId: string }) {
  const { setExamMode } = useMascot();
  const userId = useStudyStore((s) => s.activeUserId);
  const source = useSprintSession(sprintId);

  useEffect(() => {
    setExamMode(true);
    return () => setExamMode(false);
  }, [setExamMode]);

  if (source.state !== "ready") {
    return <SprintUnavailable source={source} path={`/sprint/${sprintId}`} />;
  }

  if (source.sprint.status === "SUBMITTED") {
    return (
      <main className="grid min-h-[100dvh] place-items-center bg-canvas px-6 py-12 text-center text-ink">
        <div className="max-w-md">
          <h1 className="serif text-2xl font-semibold text-ink">{source.sprint.title}</h1>
          <p className="mt-2 text-sm leading-6 text-ink-secondary">This booklet has been submitted.</p>
          <Link
            href={`/sprint/${sprintId}/review`}
            className="apple-btn-primary mt-6 inline-flex min-h-[44px] items-center gap-2 px-5 text-sm font-semibold"
          >
            Open report card <ArrowRight size={15} />
          </Link>
        </div>
      </main>
    );
  }

  // Remounting on a change of account keeps one student's text out of another's booklet.
  return (
    <SprintRoomInner
      key={`${userId ?? "local"}:${sprintId}`}
      userId={userId}
      sprint={source.sprint}
      questions={source.questions}
    />
  );
}

function SprintRoomInner({ userId, sprint, questions }: ReadySprint & { userId: string | null }) {
  const router = useRouter();
  const { notify } = useAppFeedback();
  const { openUpgrade } = useUpgrade();
  const { isDemo, setUsage, refresh } = useSession();
  const attempts = useStudyStore((s) => s.attempts);
  const updateSprintSession = useStudyStore((s) => s.updateSprintSession);
  const sprintId = sprint.id;

  // Read once, after the account is known (the loader guarantees it).
  const [initial] = useState(() => {
    const record = loadSprintDraft(userId, sprintId);
    const unsynced = new Set(record?.unsynced ?? []);
    const drafts: Record<string, SprintItemDraft> = {};
    for (const id of sprint.questionIds) {
      const stored = record?.drafts[id];
      // Changes the account never confirmed are newest on this device. Demo mode confirms none.
      if (stored && unsynced.has(id)) {
        // The revision kept with the device draft is the server version it was written on.
        drafts[id] = stored;
      } else {
        const server = toSprintItem(id, sprint.drafts[id]);
        drafts[id] =
          server.rev === undefined && stored?.rev !== undefined && sameDraft(stored, server)
            ? { ...server, rev: stored.rev }
            : server;
      }
    }
    return {
      drafts,
      unsynced,
      seconds: Math.max(
        0,
        Math.min(
          sprint.remainingSeconds,
          loadRemainingSeconds(userId, sprintId, record?.remainingSeconds) ?? sprint.remainingSeconds
        )
      ),
      base: Object.fromEntries(
        sprint.questionIds.map((id) => [id, record?.drafts[id] ?? drafts[id]])
      ) as Record<string, SprintItemDraft>,
      deviceUnsynced: record?.unsynced ?? [],
      present: Boolean(readSprintDraft(userId, sprintId)),
      closed: Boolean(record?.closed),
    };
  });

  const [drafts, setDrafts] = useState(initial.drafts);
  const [remainingSeconds, setRemainingSeconds] = useState(initial.seconds);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [isMobileLayout, setIsMobileLayout] = useState(false);
  const [scratchOpen, setScratchOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(sprint.mode === "LAW_SCHOOL");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [progress, setProgress] = useState<Record<string, ItemStatus> | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [failure, setFailure] = useState<SprintFailure | null>(null);
  const [fontSize, setFontSize] = useState<16 | 18 | 20>(18);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [remoteFailed, setRemoteFailed] = useState(
    () => !isDemo && initial.deviceUnsynced.length > 0
  );
  /** Submitted or removed in another tab or on another device. Nothing here can be saved to it. */
  const [closedElsewhere, setClosedElsewhere] = useState(initial.closed);
  const otherVersions = useOtherVersions(userId, sprintId);
  const reloadVersions = otherVersions.reload;
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
  });
  const [floatingPos, setFloatingPos] = useState<FloatingToolbarPos | null>(null);

  const editorRef = useRef<HTMLDivElement | null>(null);
  const factRef = useRef<HTMLParagraphElement>(null);
  const factPaneRef = useRef<HTMLDivElement>(null);
  const draftsRef = useRef(initial.drafts);
  const secondsRef = useRef(initial.seconds);
  /** Questions this tab still has to send to the account. */
  const unsyncedRef = useRef(initial.unsynced);
  /** Every tab's unsent questions, as last read from or written to the device. */
  const deviceUnsyncedRef = useRef(initial.deviceUnsynced);
  /** What this tab last read from or wrote to the device, question by question. */
  const baseRef = useRef(initial.base);
  const presentRef = useRef(initial.present);
  const closedRef = useRef(initial.closed);
  /** Changed here since the store last heard about it. */
  const storeStaleRef = useRef(false);
  const savingRef = useRef<Promise<void> | null>(null);
  const saveAgainRef = useRef(false);
  const busyRef = useRef(false);
  /** Set once the booklet is closed, so nothing writes it back. */
  const doneRef = useRef(false);
  /** Set while the closing request is out, so no background save races it. */
  const closingRef = useRef(false);
  /** Questions changed in this room. An account copy that arrives later never replaces them. */
  const editedRef = useRef(new Set<string>());
  const mountedRef = useRef(true);
  const timeUpShownRef = useRef(false);
  /** Consecutive server conflicts per question, and those this room stopped retrying. */
  const conflictCountsRef = useRef(new Map<string, number>());
  const conflictStoppedRef = useRef(new Set<string>());

  const safeIndex = Math.min(activeIndex, questions.length - 1);
  const activeQuestion = questions[safeIndex];
  const activeQuestionId = activeQuestion.id;
  const activeDraft = drafts[activeQuestionId] ?? emptySprintItem(activeQuestionId);
  const activeIdRef = useRef(activeQuestionId);
  activeIdRef.current = activeQuestionId;

  const sameAccount = useCallback(
    () => useStudyStore.getState().activeUserId === userId,
    [userId]
  );

  /** Puts drafts on screen that did not come from this tab's own typing. */
  const showDrafts = useCallback((next: Record<string, SprintItemDraft>) => {
    draftsRef.current = next;
    setDrafts(next);
    const editor = editorRef.current;
    const answer = next[activeIdRef.current]?.answer ?? "";
    if (editor && readEditorPlainText(editor) !== answer) writeEditorPlainText(editor, answer);
  }, []);

  const closeRoom = useCallback(() => {
    closedRef.current = true;
    setClosedElsewhere(true);
    setConfirmOpen(false);
    setFinishOpen(false);
  }, []);

  /**
   * Reads the booklet the device holds now, takes the questions other tabs changed, and writes only
   * the ones this tab changed. It compares the text itself, so it also works for a tab that slept
   * through every event. `confirmed` is what the account has just accepted.
   */
  const sync = useCallback(
    (write: boolean, confirmed: Record<string, SprintItemDraft> = {}) => {
      if (doneRef.current || closedRef.current) return;
      const stored = readSprintDraft(userId, sprintId);
      if (stored?.closed || (stored === null && presentRef.current)) {
        closeRoom();
        return;
      }

      const next = { ...draftsRef.current };
      const base = { ...baseRef.current };
      let shown = false;
      if (stored) {
        const taken: string[] = [];
        const displaced: SprintItemDraft[] = [];
        for (const id of sprint.questionIds) {
          const theirs = stored.drafts[id];
          if (!theirs) continue;
          const mine = next[id];
          const result = mergeDraft(base[id], mine, theirs);
          if (result.displaced) displaced.push(theirs);
          const merged = { ...result.merged };
          if (sameDraft(result.merged, theirs) && typeof theirs.rev === "number") {
            merged.rev = Math.max(mine.rev ?? theirs.rev, theirs.rev);
          }
          const contentChanged = !sameDraft(merged, mine);
          if (contentChanged) {
            // Whoever wrote it sends it. This tab only stops an older account copy replacing it.
            if (sameDraft(mine, base[id])) taken.push(id);
            shown = true;
          }
          if (contentChanged || merged.rev !== mine.rev) next[id] = merged;
          base[id] = theirs;
        }
        if (displaced.length > 0) {
          if (!write) return;
          // The other tab's text is set aside first. If that fails, it stays where it is.
          const kept = displaced.every((item) => keepOtherVersion(userId, sprintId, item));
          reloadVersions();
          if (!kept) {
            setSaveFailed(true);
            return;
          }
        }
        for (const id of taken) {
          unsyncedRef.current.delete(id);
          editedRef.current.add(id);
        }
        // Another tab has sent these since this one last looked.
        for (const id of deviceUnsyncedRef.current) {
          if (!stored.unsynced.includes(id) && sameDraft(next[id], stored.drafts[id] ?? next[id])) {
            unsyncedRef.current.delete(id);
          }
        }
        presentRef.current = true;
      }
      baseRef.current = base;
      if (shown) showDrafts(next);

      if (write) {
        // Another tab may have failed to save these. This tab retries them too.
        for (const id of stored?.unsynced ?? []) unsyncedRef.current.add(id);
      }
      const accepted = (id: string) => Boolean(confirmed[id]) && sameDraft(next[id], confirmed[id]);
      for (const id of [...unsyncedRef.current]) if (accepted(id)) unsyncedRef.current.delete(id);
      const unsynced = [...new Set([...(stored?.unsynced ?? []), ...unsyncedRef.current])].filter(
        (id) => !accepted(id)
      );
      deviceUnsyncedRef.current = stored?.unsynced ?? [];
      const unchanged = stored
        ? sprint.questionIds.every(
            (id) =>
              stored.drafts[id] &&
              sameDraft(next[id], stored.drafts[id]) &&
              stored.drafts[id].rev === next[id].rev
          ) &&
          unsynced.length === stored.unsynced.length &&
          unsynced.every((id) => stored.unsynced.includes(id))
        : // Nothing is stored and nothing was written here, so there is nothing to keep yet.
          unsynced.length === 0 && sprint.questionIds.every((id) => sameDraft(next[id], base[id]));
      if (unchanged) {
        if (stored) setSaveFailed(false);
        return;
      }
      if (!write) return;

      const saved = saveSprintDraft(userId, sprintId, {
        // Questions this room does not know stay as they are.
        drafts: { ...stored?.drafts, ...next },
        remainingSeconds: secondsRef.current,
        unsynced,
      });
      setSaveFailed(!saved);
      if (!saved) return;
      baseRef.current = next;
      deviceUnsyncedRef.current = unsynced;
      presentRef.current = true;
      setSavedAt(clockTime());
    },
    [userId, sprintId, sprint.questionIds, closeRoom, showDrafts, reloadVersions]
  );
  const persist = useCallback(() => sync(true), [sync]);

  const saveClock = useCallback(() => {
    if (doneRef.current || closedRef.current) return;
    saveDraftClock(userId, sprintId, secondsRef.current);
  }, [userId, sprintId]);

  /** The store is one record for the whole account, so an idle tab leaves it alone. */
  const pushStore = useCallback(() => {
    if (doneRef.current || closedRef.current || !storeStaleRef.current || !sameAccount()) return;
    storeStaleRef.current = false;
    updateSprintSession(sprintId, {
      drafts: draftsRef.current,
      remainingSeconds: secondsRef.current,
    });
  }, [sameAccount, sprintId, updateSprintSession]);

  /**
   * The account's copy of questions with nothing unsent here, e.g. written on a phone. Text on this
   * device that the account no longer has is set aside before it is replaced.
   */
  const takeAccountCopy = useCallback(
    (incoming: Record<string, SprintItemDraft>, skip: (id: string) => boolean) => {
      sync(false);
      if (doneRef.current || closedRef.current) return;
      const next = { ...draftsRef.current };
      let changed = false;
      for (const id of sprint.questionIds) {
        if (!incoming[id] || incoming[id] === next[id] || skip(id)) continue;
        if (unsyncedRef.current.has(id) || deviceUnsyncedRef.current.includes(id)) continue;
        const copy = toSprintItem(id, incoming[id]);
        if (!copy.attemptId && copy.answer === next[id].answer && next[id].attemptId) {
          copy.attemptId = next[id].attemptId;
        }
        const blankCopy =
          !copy.answer.trim() && !copy.scratchpad.trim() && copy.highlights.length === 0;
        const hadText =
          next[id].answer.trim().length > 0 ||
          next[id].scratchpad.trim().length > 0 ||
          next[id].highlights.length > 0;
        if (blankCopy && hadText) {
          // The essay was deleted on the server. Clear this question instead of keeping a conflict.
          deleteOtherVersionsForQuestion(userId, sprintId, id);
          next[id] = copy;
          changed = true;
          continue;
        }
        if (sameDraft(copy, next[id])) {
          const rev =
            typeof copy.rev === "number" && (next[id].rev === undefined || copy.rev > next[id].rev)
              ? copy.rev
              : next[id].rev;
          if (rev !== next[id].rev) {
            next[id] = { ...next[id], rev };
            changed = true;
          }
          continue;
        }
        if (!coversText(copy, next[id]) && !keepOtherVersion(userId, sprintId, next[id])) continue;
        next[id] = copy.rev === undefined && next[id].rev !== undefined ? { ...copy, rev: next[id].rev } : copy;
        changed = true;
      }
      if (!changed) return;
      reloadVersions();
      showDrafts(next);
      sync(true);
    },
    [userId, sprintId, sprint.questionIds, sync, showDrafts, reloadVersions]
  );

  /** One request at a time. A failure never interrupts typing; it only changes the saved state. */
  const saveRemote = useCallback((): Promise<void> => {
    if (isDemo || doneRef.current || closingRef.current || closedRef.current) {
      return savingRef.current ?? Promise.resolve();
    }
    if (savingRef.current) {
      saveAgainRef.current = true;
      return savingRef.current;
    }
    const run = async () => {
      do {
        saveAgainRef.current = false;
        if (!sameAccount() || closingRef.current || doneRef.current) return;
        sync(true);
        if (closedRef.current) return;
        const sent = draftsRef.current;
        // Only what changed here. The server keeps its own copy of every other question.
        const ids = [...unsyncedRef.current].filter(
          (id) => !isTooLong(sent[id]) && !conflictStoppedRef.current.has(id)
        );
        if (ids.length === 0) {
          setRemoteFailed(
            [...unsyncedRef.current].some((id) => !isTooLong(draftsRef.current[id]))
          );
          return;
        }
        const response = await api.updateSession(sprintId, {
          drafts: forServer(sent, ids, { includeBaseRev: true }),
          remainingSeconds: secondsRef.current,
        });
        if (!sameAccount() || doneRef.current) return;
        const serverDrafts = response?.session?.drafts ?? {};
        const conflicts = new Set(response?.conflicts ?? []);
        const confirmed: Record<string, SprintItemDraft> = {};
        const next = { ...draftsRef.current };
        let revChanged = false;
        let keptOther = false;
        let retryConflicts = false;

        for (const id of ids) {
          const local = sent[id];
          const mine = next[id];
          const serverDraft = serverDrafts[id];
          const serverItem = serverDraft ? toSprintItem(id, serverDraft) : undefined;
          if (conflicts.has(id) && serverItem) {
            // Identical content is never a conflict, whatever the server says.
            if (sameDraft(serverItem, mine)) {
              conflictCountsRef.current.delete(id);
              confirmed[id] = mine;
              if (typeof serverItem.rev === "number" && next[id].rev !== serverItem.rev) {
                next[id] = { ...next[id], rev: serverItem.rev };
                revChanged = true;
              }
              continue;
            }
            // The server copy is set aside first, then this question is sent again on its rev.
            const kept = keepOtherVersion(userId, sprintId, {
              questionId: id,
              answer: serverItem.answer,
              scratchpad: serverItem.scratchpad,
            });
            if (!kept) continue;
            keptOther = true;
            if (typeof serverItem.rev === "number" && next[id].rev !== serverItem.rev) {
              next[id] = { ...next[id], rev: serverItem.rev };
              revChanged = true;
            }
            const count = (conflictCountsRef.current.get(id) ?? 0) + 1;
            conflictCountsRef.current.set(id, count);
            if (count > 3) {
              // Three retries did not settle it: leave it unsynced and stop asking.
              conflictStoppedRef.current.add(id);
            } else {
              retryConflicts = true;
            }
            continue;
          }
          // Saved by this request (or a conflict the server did not name).
          conflictCountsRef.current.delete(id);
          confirmed[id] = local;
          if (typeof serverItem?.rev === "number" && next[id].rev !== serverItem.rev) {
            next[id] = { ...next[id], rev: serverItem.rev };
            revChanged = true;
          }
        }

        if (revChanged) {
          draftsRef.current = next;
          setDrafts(next);
        }
        if (keptOther) reloadVersions();
        sync(true, confirmed);
        setRemoteFailed(
          [...unsyncedRef.current].some((id) => !isTooLong(draftsRef.current[id]))
        );
        // Anything changed since the request left is newer than the reply.
        takeAccountCopy(
          serverDrafts,
          (id) => ids.includes(id) || draftsRef.current[id] !== sent[id]
        );
        pushStore();
        if (retryConflicts) saveAgainRef.current = true;
      } while (saveAgainRef.current);
    };
    savingRef.current = run()
      .catch((cause: unknown) => {
        if (!sameAccount() || doneRef.current) return;
        // The server refuses edits only to a booklet that was already submitted.
        if (cause instanceof ApiError && cause.code === "conflict") closeRoom();
        else setRemoteFailed(true);
      })
      .finally(() => {
        savingRef.current = null;
      });
    return savingRef.current;
  }, [
    isDemo,
    sameAccount,
    sprintId,
    userId,
    pushStore,
    sync,
    takeAccountCopy,
    reloadVersions,
    closeRoom,
  ]);

  /** Every change to a draft goes through here, and reaches the device before anything else. */
  const updateDrafts = useCallback(
    (ids: string[], updater: (current: SprintItemDraft) => SprintItemDraft) => {
      if (closedRef.current) return;
      const next = { ...draftsRef.current };
      for (const id of ids) {
        next[id] = updater(next[id] ?? emptySprintItem(id));
        unsyncedRef.current.add(id);
        editedRef.current.add(id);
      }
      storeStaleRef.current = true;
      draftsRef.current = next;
      setDrafts(next);
      persist();
    },
    [persist]
  );
  const updateQuestionDraft = useCallback(
    (questionId: string, updater: (current: SprintItemDraft) => SprintItemDraft) =>
      updateDrafts([questionId], updater),
    [updateDrafts]
  );

  /** The account copy can arrive after the room opened. It never replaces unconfirmed writing. */
  useEffect(() => {
    takeAccountCopy(sprint.drafts, (id) => editedRef.current.has(id));
  }, [sprint.drafts, takeAccountCopy]);

  const attachEditor = useCallback((node: HTMLDivElement | null) => {
    editorRef.current = node;
    if (node && !node.textContent) {
      writeEditorPlainText(node, draftsRef.current[activeIdRef.current]?.answer ?? "");
    }
  }, []);

  function replaceAnswer(questionId: string, answer: string) {
    updateQuestionDraft(questionId, (curr) => ({ ...curr, answer }));
    if (activeIdRef.current === questionId) writeEditorPlainText(editorRef.current, answer);
  }

  useEffect(() => {
    // A tick stores the clock and picks up other tabs' text. It never writes text.
    if (remainingSeconds % CLOCK_SAVE_SECONDS !== 0) return;
    sync(false);
    saveClock();
    pushStore();
  }, [remainingSeconds, sync, saveClock, pushStore]);

  useEffect(() => {
    const id = setInterval(() => {
      if (unsyncedRef.current.size > 0) void saveRemote();
    }, SERVER_SAVE_MS);
    return () => clearInterval(id);
  }, [saveRemote]);

  useEffect(() => {
    mountedRef.current = true;
    const flush = () => {
      persist();
      saveClock();
      pushStore();
      if (unsyncedRef.current.size > 0) void saveRemote();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
      else persist();
    };
    const key = getExamDraftKey(userId, sprintId);
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === key) persist();
    };
    persist();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    window.addEventListener("pageshow", persist);
    window.addEventListener("focus", persist);
    window.addEventListener("storage", onStorage);
    return () => {
      mountedRef.current = false;
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("pageshow", persist);
      window.removeEventListener("focus", persist);
      window.removeEventListener("storage", onStorage);
      // Leaving for another screen of the app: it shows the time left from the store.
      storeStaleRef.current = true;
      flush();
    };
  }, [persist, saveClock, pushStore, saveRemote, userId, sprintId]);

  // Counts down to a deadline: a throttled background tab cannot gain time.
  const running =
    !paused && !confirmOpen && !finishOpen && !progress && !finishing && !closedElsewhere;
  useEffect(() => {
    if (!running) return;
    const deadline = Date.now() + secondsRef.current * 1000;
    const sync = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      secondsRef.current = left;
      setRemainingSeconds(left);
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
    if (remainingSeconds !== 0 || timeUpShownRef.current || progress || closedElsewhere) return;
    timeUpShownRef.current = true;
    setConfirmOpen(true);
  }, [remainingSeconds, progress, closedElsewhere]);

  // Side by side above 768px, stacked below
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobileLayout(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  function toggleFocusMode() {
    notify(focusMode ? "Focus Mode off" : "Focus Mode on (⌘⇧F to exit)", { tone: "info" });
    setFocusMode(!focusMode);
  }
  const toggleFocusRef = useRef(toggleFocusMode);
  toggleFocusRef.current = toggleFocusMode;

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        toggleFocusRef.current();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const gradedById = useMemo(() => {
    const graded = new Map<string, string>();
    for (const id of sprint.questionIds) {
      const draft = drafts[id];
      const attempt = draft && gradedAttemptFor(sprintId, draft, attempts);
      if (attempt) graded.set(id, attempt.id);
    }
    return graded;
  }, [sprint.questionIds, sprintId, drafts, attempts]);

  const items: SprintItemSummary[] = questions.map((q) => ({
    questionId: q.id,
    subject: q.subject,
    words: countWords(drafts[q.id]?.answer ?? ""),
    flagged: Boolean(drafts[q.id]?.flagged),
    graded: gradedById.has(q.id),
  }));
  const overLimit = items
    .flatMap((item, i) => (!item.graded && isTooLong(drafts[item.questionId]) ? [`Q${i + 1}`] : []))
    .join(", ");

  /** Closes the booklet. Ungraded answers stay with it and on this device. */
  async function finishBooklet() {
    if (doneRef.current || !sameAccount()) return;
    setFinishing(true);
    closingRef.current = true;
    try {
      await savingRef.current;
      sync(true);
      if (closedRef.current) return;
      const finalDrafts = draftsRef.current;
      const store = useStudyStore.getState();
      const allGraded = sprint.questionIds.every((id) =>
        gradedAttemptFor(sprintId, finalDrafts[id], store.attempts)
      );
      // Everything unsent on this device goes with the booklet, whichever tab wrote it.
      let unsent = [...new Set([...deviceUnsyncedRef.current, ...unsyncedRef.current])].filter(
        (id) => finalDrafts[id]
      );
      if (isDemo) {
        store.updateSprintSession(sprintId, {
          drafts: finalDrafts,
          remainingSeconds: secondsRef.current,
          status: "SUBMITTED",
          submittedAt: new Date().toISOString(),
          report: buildSprintReport(sprintId, questions, finalDrafts, store.attempts),
        });
      } else {
        const ids = unsent.filter((id) => !isTooLong(finalDrafts[id]));
        const response = await api.updateSession(sprintId, {
          drafts: forServer(finalDrafts, ids),
          remainingSeconds: secondsRef.current,
          status: "SUBMITTED",
        });
        if (response?.session?.status !== "SUBMITTED") throw new Error("The booklet was not closed.");
        if (!sameAccount()) return;
        // A booklet already closed on another device answers without taking this text.
        unsent = unsent.filter(
          (id) => response.session.drafts?.[id]?.answer !== finalDrafts[id].answer
        );
        store.addSession({ ...response.session, questions });
      }
      const stored = readSprintDraft(userId, sprintId);
      const newerElsewhere = sprint.questionIds.filter((id) => {
        const saved = stored?.drafts[id];
        const mine = finalDrafts[id];
        if (!saved) return false;
        if (!mine) return true;
        return !sameDraft(saved, mine);
      });
      doneRef.current = true;
      if (allGraded && newerElsewhere.length === 0) {
        deleteSprintDraft(userId, sprintId);
      } else {
        saveSprintDraft(userId, sprintId, {
          drafts: { ...finalDrafts, ...stored?.drafts },
          remainingSeconds: secondsRef.current,
          unsynced: [...new Set([...unsent, ...newerElsewhere])],
          closed: true,
        });
      }
      notify("Booklet submitted");
      if (mountedRef.current) router.push(`/sprint/${sprintId}/review`);
    } catch (cause) {
      setFailure((prev) => ({ earlier: prev?.earlier ?? [], error: toApiError(cause) }));
    } finally {
      if (!doneRef.current) closingRef.current = false;
      setFinishing(false);
    }
  }

  async function gradeOne(questionId: string, timeSpentSeconds: number) {
    const question = questions.find((q) => q.id === questionId)!;
    const sent = draftsRef.current[questionId];
    if (!sameAccount()) throw new Error("The account changed.");
    let response;
    try {
      response = await api.grade({
        attemptId: sent.attemptId!,
        questionId,
        question: buildClientQuestionPayload(question),
        answer: sent.answer,
        scratchpad: sent.scratchpad.slice(0, LIMITS.scratchpadChars),
        highlights: sent.highlights.slice(0, LIMITS.highlights),
        timeSpentSeconds,
        mode: sprint.mode,
        sessionId: isUuid(sprintId) ? sprintId : undefined,
      });
    } catch (cause) {
      // This id belongs to another account's attempt, so the next try needs a new one.
      if (cause instanceof ApiError && cause.code === "conflict") {
        updateQuestionDraft(questionId, (curr) => ({ ...curr, attemptId: undefined }));
      }
      throw toApiError(cause);
    }
    if (!isGradeResponse(response)) throw toApiError(null);
    // The account changed while we waited. The draft stays where it was.
    if (!sameAccount()) throw new Error("The account changed.");

    rememberQuestion(question);
    useStudyStore.getState().saveAttempt({ ...response.attempt, sprintId });
    setUsage(response.usage);

    if (response.attempt.answer.trim() !== sent.answer.trim()) {
      // An earlier try had already been graded. The newer text stays as an ungraded draft.
      updateQuestionDraft(questionId, (curr) => ({ ...curr, attemptId: undefined }));
      throw new EarlierVersionGraded(questionId, response.attempt.id);
    }
  }

  const secondsPerQuestion = () =>
    Math.min(
      6 * 3600,
      Math.max(1, Math.round((sprint.totalTimeSeconds - secondsRef.current) / questions.length))
    );

  const ungradedIds = () => {
    const known = useStudyStore.getState().attempts;
    return sprint.questionIds.filter(
      (id) => !gradedAttemptFor(sprintId, draftsRef.current[id], known)
    );
  };

  /** Stored before any request, and reused on every retry, so nothing is graded twice. */
  function assignAttemptIds(ids: string[]) {
    updateDrafts(ids, (curr) => ({ ...curr, attemptId: curr.attemptId ?? generateAttemptId() }));
    pushStore();
  }

  /** False when someone else signed in: the page then switches to them and this text stays put. */
  async function confirmAccount() {
    if (await isStillSignedInAs(userId)) return true;
    notify(ACCOUNT_CHANGED, { tone: "info" });
    await refresh();
    return false;
  }

  /** A blank answer still counts as 0, so it is scored before the booklet closes. */
  async function finishWithoutGrading() {
    if (busyRef.current || closedRef.current) return;
    busyRef.current = true;
    setFinishing(true);
    try {
      persist();
      if (!(await confirmAccount())) {
        setFinishing(false);
        return;
      }
      const blanks = ungradedIds().filter((id) => !draftsRef.current[id].answer.trim());
      if (blanks.length > 0) {
        assignAttemptIds(blanks);
        for (const id of blanks) await gradeOne(id, secondsPerQuestion());
      }
      await finishBooklet();
    } catch (cause) {
      setFailure({ earlier: [], error: toApiError(cause) });
      setFinishing(false);
    } finally {
      busyRef.current = false;
    }
  }

  /** Grades only what has no grade yet, then closes the booklet when nothing is left. */
  async function submitBooklet() {
    if (busyRef.current || closedRef.current) return;
    busyRef.current = true;
    setConfirmOpen(false);
    setFailure(null);

    try {
      // Another tab may have newer text, or may already be grading it under its own id.
      persist();
      if (closedRef.current) return;
      try {
        if (!(await confirmAccount())) return;
      } catch (cause) {
        setFailure({ earlier: [], error: toApiError(cause) });
        return;
      }
      const pending = ungradedIds();

      if (pending.length > 0) {
        assignAttemptIds(pending);
        void saveRemote();
        setProgress(Object.fromEntries(pending.map((id) => [id, "waiting" as const])));

        const perQuestion = secondsPerQuestion();
        const earlier: SprintFailure["earlier"] = [];
        const { error } = await runSprintGrading({
          questionIds: pending,
          isBlank: (id) => !draftsRef.current[id].answer.trim(),
          grade: async (id) => {
            try {
              await gradeOne(id, perQuestion);
            } catch (cause) {
              if (cause instanceof EarlierVersionGraded) {
                earlier.push({
                  label: `Q${sprint.questionIds.indexOf(id) + 1}`,
                  attemptId: cause.attemptId,
                });
              }
              throw cause;
            }
          },
          onStatus: (id, status) => setProgress((prev) => ({ ...prev, [id]: status })),
        });
        setProgress(null);
        if (!sameAccount()) return;
        pushStore();

        if (error !== undefined) {
          const apiError = error instanceof EarlierVersionGraded ? undefined : toApiError(error);
          setFailure({ error: apiError, earlier });
          if (apiError?.code === "quota_exceeded") openUpgrade(apiError);
          return;
        }
        // Another tab changed an answer while it was being graded. The new text is not graded yet.
        sync(true);
        if (ungradedIds().length > 0) return;
      }

      await finishBooklet();
    } finally {
      setProgress(null);
      busyRef.current = false;
    }
  }

  function switchToQuestion(nextIndex: number) {
    if (nextIndex < 0 || nextIndex >= questions.length || nextIndex === safeIndex) return;
    pushStore();
    if (unsyncedRef.current.size > 0) void saveRemote();
    window.getSelection()?.removeAllRanges();
    setFloatingPos(null);
    setActiveFormats({ bold: false, italic: false, underline: false });
    if (factPaneRef.current) factPaneRef.current.scrollTop = 0;
    setActiveIndex(nextIndex);
  }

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
    const selection = window.getSelection();
    if (
      !selection ||
      selection.rangeCount === 0 ||
      selection.isCollapsed ||
      !factRef.current?.contains(selection.anchorNode)
    ) {
      notify("Select text in the fact pattern first to highlight", { tone: "info" });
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
      highlights: addHighlight(curr.highlights, { start, end: start + text.length, color, text }),
    }));
    selection.removeAllRanges();
    setFloatingPos(null);
  }

  function clearAllHighlights() {
    if (activeDraft.highlights.length === 0) return;
    const targetId = activeQuestionId;
    const backup = activeDraft.highlights;
    updateQuestionDraft(targetId, (curr) => ({ ...curr, highlights: [] }));
    notify("Highlights cleared", {
      tone: "info",
      actionLabel: "Undo",
      onAction: () => updateQuestionDraft(targetId, (curr) => ({ ...curr, highlights: backup })),
    });
  }

  function clearEditorDraft() {
    if (!activeDraft.answer.trim()) return;
    const targetId = activeQuestionId;
    const backup = activeDraft.answer;
    replaceAnswer(targetId, "");
    notify("Question draft cleared", {
      tone: "info",
      actionLabel: "Undo",
      onAction: () => replaceAnswer(targetId, backup),
    });
  }

  function appendScratchpadToDraft() {
    const notes = activeDraft.scratchpad.trim();
    if (!notes) {
      notify("Write an outline in this question's scratchpad first", { tone: "info" });
      return;
    }
    replaceAnswer(
      activeQuestionId,
      activeDraft.answer.trim() ? `${activeDraft.answer.trim()}\n\n${notes}` : notes
    );
    setScratchOpen(false);
    notify(`Outline appended to Q${safeIndex + 1} draft`);
  }

  function toggleFlagActiveQuestion() {
    const nextFlagged = !activeDraft.flagged;
    updateQuestionDraft(activeQuestionId, (curr) => ({ ...curr, flagged: nextFlagged }));
    notify(
      nextFlagged ? `Q${safeIndex + 1} flagged for review` : `Flag removed from Q${safeIndex + 1}`,
      { tone: "info" }
    );
  }

  const wordCount = countWords(activeDraft.answer);
  const alacChecklist = computeAlacChecklist(activeDraft.answer);
  const fullQuestionText = buildFullQuestionText(activeQuestion);
  const answeredCount = items.filter((item) => item.words > 0).length;
  const activeGraded = gradedById.has(activeQuestionId);
  const showStatus = !progress && !closedElsewhere && (failure !== null || gradedById.size > 0);
  const locked = activeGraded || closedElsewhere;

  const saveLabel = saveFailed
    ? "Not saved on this device"
    : remoteFailed
    ? "Saved on this device. Not saved to your account yet."
    : overLimit && !isDemo
    ? `Saved on this device. ${overLimit} is too long for your account.`
    : savedAt
    ? `Saved ${savedAt}`
    : "Not saved yet";

  const progressText = sprint.questionIds
    .map((id, i) => {
      const status = progress?.[id] ?? (gradedById.has(id) ? "graded" : "waiting");
      const word = status === "failed" ? "not graded yet" : status;
      return `Q${i + 1} ${word}`;
    })
    .join(" · ");
  const gradedPct = (gradedById.size / questions.length) * 100;

  const spjiMeta = getSpjiMeta(activeQuestion.spjiSubjectId);
  const timerStateClass =
    remainingSeconds < 60
      ? "timer-danger border-status-alert/40 bg-[var(--status-alert-bg)] text-status-alert"
      : remainingSeconds < 300
      ? "border-status-caution/40 bg-[var(--status-caution-bg)] text-status-caution"
      : "border-border-default bg-subtle text-ink";

  return (
    <main className="flex h-[100dvh] flex-col overflow-hidden bg-canvas text-ink">
      {/* MULTI-QUESTION TOP BAR */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-1.5 border-b border-border-default bg-surface px-2 sm:gap-2.5 sm:px-5">
        {/* Left: Exit + Session Title Badge */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
          {!focusMode && (
            <>
              <Link
                href="/subjects"
                className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[6px] px-2 py-1.5 text-xs font-medium text-ink-secondary transition hover:bg-subtle hover:text-ink sm:min-h-0 sm:min-w-0"
                title="Exit booklet to subject library"
                aria-label="Exit booklet"
              >
                <ArrowLeft size={15} aria-hidden="true" />
                <span className="hidden items-center gap-1.5 md:inline-flex">
                  <Scale size={14} className="text-accent-legal" aria-hidden="true" />
                  <span>Exit</span>
                </span>
              </Link>

              <div className="hidden h-5 w-px shrink-0 bg-border-default sm:block" />
            </>
          )}

          <div className="min-w-0">
            <div className="hidden items-center gap-1.5 sm:flex">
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
            <h1 className="truncate font-mono-tabular text-xs font-semibold text-ink sm:mt-0.5 sm:text-[11px] sm:font-normal sm:text-ink-muted">
              <span className="sm:hidden">
                Q{safeIndex + 1} of {questions.length}
              </span>
              <span className="hidden sm:inline">
                Question {safeIndex + 1} of {questions.length} · {spjiMeta.shortTitle} (
                {spjiMeta.weight}%)
              </span>
            </h1>
          </div>
        </div>

        {/* Center: Question Navigator Strip (Desktop) */}
        <nav
          aria-label="Question navigator"
          className="hidden items-center gap-1 rounded-[6px] border border-border-default bg-subtle p-1 xl:flex"
        >
          {sprint.questionIds.map((qid, idx) => {
            const draft = drafts[qid];
            const isAnswered = (draft?.answer ?? "").trim().length > 0;
            const isFlagged = Boolean(draft?.flagged);
            const isActive = idx === safeIndex;
            const qMeta = questions[idx];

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
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {/* Unified Countdown Timer */}
          <div
            className={`font-mono-tabular flex items-center gap-1 rounded-[4px] border px-2 py-1 text-xs font-medium sm:gap-1.5 sm:px-2.5 sm:text-sm ${timerStateClass}`}
            title={
              sprint.mode === "LAW_SCHOOL"
                ? "One clock for the whole booklet. You can pause it. It also stops while the submit dialog is open and while the booklet is closed."
                : "One clock for the whole booklet. It stops while the submit dialog is open and while the booklet is closed."
            }
          >
            <Clock3 size={14} className="hidden sm:inline" aria-hidden="true" />
            <span>{formatTime(remainingSeconds)}</span>
            {sprint.mode === "LAW_SCHOOL" && (
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? "Resume timer" : "Pause timer"}
                className="ml-0.5 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] px-1 transition hover:bg-surface sm:min-h-0 sm:min-w-0 sm:p-0.5"
              >
                {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
              </button>
            )}
          </div>

          {!focusMode && (
            <>
              <div className="hidden sm:block xl:hidden">
                <ThemeCycleButton />
              </div>
              <div className="hidden xl:block">
                <ThemeToggle compact layoutGroup="sprint-theme-pill" />
              </div>
            </>
          )}

          {/* Focus Mode Toggle */}
          <motion.button
            type="button"
            whileTap={tapScale}
            onClick={toggleFocusMode}
            aria-pressed={focusMode}
            title={
              focusMode
                ? "Exit Focus Mode (⌘⇧F)"
                : "Enter Focus Mode (⌘⇧F)"
            }
            aria-label={focusMode ? "Exit focus mode" : "Enter focus mode"}
            className={`hidden items-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition sm:inline-flex ${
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
              aria-label={activeDraft.flagged ? "Unflag this question" : "Flag this question"}
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition sm:min-h-0 sm:min-w-0 ${
                activeDraft.flagged
                  ? "border-status-caution/40 bg-[var(--status-caution-bg)] text-status-caution"
                  : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:bg-subtle hover:text-ink"
              }`}
            >
              <Flag
                size={14}
                aria-hidden="true"
                fill={activeDraft.flagged ? "currentColor" : "none"}
              />
              <span className="hidden xl:inline">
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
              aria-pressed={scratchOpen}
              title="Toggle scratchpad"
              className={`hidden items-center gap-1.5 rounded-[6px] border px-2.5 py-1.5 text-xs font-medium transition sm:inline-flex ${
                scratchOpen
                  ? "border-accent-legal bg-subtle text-accent-legal"
                  : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:bg-subtle hover:text-ink"
              }`}
            >
              <PanelRight size={14} />
              <span className="hidden xl:inline">Scratchpad</span>
            </motion.button>
          )}

          {/* Submit Booklet */}
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={tapScale}
            transition={springs.snappy}
            disabled={closedElsewhere}
            onClick={() => setConfirmOpen(true)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[6px] bg-accent-primary px-2.5 py-1.5 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover sm:min-h-0 sm:min-w-0 sm:px-3.5"
          >
            <Send size={13} className="hidden sm:inline" aria-hidden="true" />
            <span className="hidden sm:inline">Submit Booklet</span>
            <span className="sm:hidden">Submit</span>
          </motion.button>
        </div>
      </header>

      {/* Mobile / Tablet Question Navigator Strip */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border-default bg-surface px-3 py-1.5 sm:px-4 xl:hidden">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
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
                aria-current={isActive ? "step" : undefined}
                className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition sm:min-h-0 sm:min-w-0 ${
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
        <div className="flex shrink-0 items-center gap-2">
          <span className="font-mono-tabular text-[11px] font-medium text-ink-muted">
            {answeredCount}/{questions.length}
            <span className="hidden min-[400px]:inline"> answered</span>
          </span>
          {!focusMode && (
            <button
              type="button"
              onClick={() => setScratchOpen((v) => !v)}
              aria-pressed={scratchOpen}
              aria-label="Scratchpad"
              className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] border px-2.5 text-xs font-medium transition sm:hidden ${
                scratchOpen
                  ? "border-accent-legal bg-subtle text-accent-legal"
                  : "border-border-default bg-surface text-ink-secondary"
              }`}
            >
              <PanelRight size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <AccountUnavailableNotice className="shrink-0 px-3 pt-2 sm:px-6" />
      {(showStatus ||
        saveFailed ||
        closedElsewhere ||
        overLimit ||
        otherVersions.versions.length > 0) && (
        <div className="max-h-[40dvh] shrink-0 space-y-2 overflow-y-auto px-3 pt-2 sm:px-6">
          {saveFailed && (
            <Notice title="Your drafts could not be saved on this device">
              Copy your answers somewhere safe before you leave this page.
            </Notice>
          )}
          {closedElsewhere && (
            <Notice
              tone="caution"
              title="This booklet was submitted or removed somewhere else"
              action={
                // A full page load, so this tab reads what the other one saved.
                <a
                  href={`/sprint/${sprintId}/review`}
                  className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center px-3 text-xs font-semibold sm:min-h-[34px]"
                >
                  Open report card
                </a>
              }
            >
              You can still read and copy your answers here, but you can no longer change them.
            </Notice>
          )}
          {overLimit && !closedElsewhere && (
            <Notice tone="caution" title={`${overLimit} is too long`}>
              The limit is {LIMITS.answerChars.toLocaleString("en-PH")} characters.{" "}
              {isDemo
                ? "Shorten it before you submit."
                : "Your text is saved on this device but not to your account. Shorten it to save it there. Your other answers are not affected."}
            </Notice>
          )}
          <OtherVersionsNotice
            versions={otherVersions.versions}
            onDelete={otherVersions.remove}
            questionLabel={(id) => `Q${sprint.questionIds.indexOf(id) + 1}`}
          />
          {showStatus && (
            <SprintGradeStatus
              items={items}
              failure={failure}
              finishing={finishing}
              signInHref={`/login?next=${encodeURIComponent(`/sprint/${sprintId}`)}`}
              onRetry={() => void submitBooklet()}
              onFinish={() => setFinishOpen(true)}
              onUpgrade={openUpgrade}
            />
          )}
        </div>
      )}

      {/* SPLIT-SCREEN WORKSPACE */}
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
            className="relative flex-1 overflow-y-auto px-4 py-5 sm:px-10 sm:py-9"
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
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[4px] px-2 py-1 text-[11px] font-medium text-ink transition hover:bg-subtle sm:min-h-0 sm:min-w-0"
                  >
                    <span className="h-2 w-2 rounded-[2px] bg-[var(--hl-yellow-border)]" />
                    Fact
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectHighlight("green")}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[4px] px-2 py-1 text-[11px] font-medium text-ink transition hover:bg-subtle sm:min-h-0 sm:min-w-0"
                  >
                    <span className="h-2 w-2 rounded-[2px] bg-[var(--hl-green-border)]" />
                    Party
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selectHighlight("pink")}
                    className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[4px] px-2 py-1 text-[11px] font-medium text-ink transition hover:bg-subtle sm:min-h-0 sm:min-w-0"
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

                <div className="flex flex-wrap items-center gap-2">
                  {/* Reading Size Aa -/+ */}
                  <div className="flex items-center rounded-[6px] border border-border-default bg-surface p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setFontSize((s) => (s === 20 ? 18 : 16))}
                      aria-label="Decrease reading size"
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] p-1.5 text-ink-secondary transition hover:bg-subtle hover:text-ink sm:min-h-0 sm:min-w-0"
                    >
                      <Minus size={12} aria-hidden="true" />
                    </button>
                    <span className="px-1.5 text-[11px] font-medium text-ink-muted">
                      Aa
                    </span>
                    <button
                      type="button"
                      onClick={() => setFontSize((s) => (s === 16 ? 18 : 20))}
                      aria-label="Increase reading size"
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] p-1.5 text-ink-secondary transition hover:bg-subtle hover:text-ink sm:min-h-0 sm:min-w-0"
                    >
                      <Plus size={12} aria-hidden="true" />
                    </button>
                  </div>

                  {/* Yellow / Green / Pink Highlighter Controls */}
                  <div className="flex items-center gap-0.5 rounded-[6px] border border-border-default bg-surface p-0.5">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectHighlight("yellow")}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] p-1.5 transition hover:bg-subtle sm:min-h-0 sm:min-w-0"
                      title="Highlight Facts (Yellow)"
                      aria-label="Highlight facts in yellow"
                    >
                      <Highlighter size={14} className="text-status-caution" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectHighlight("green")}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] p-1.5 transition hover:bg-subtle sm:min-h-0 sm:min-w-0"
                      title="Highlight Dates & Parties (Green)"
                      aria-label="Highlight dates and parties in green"
                    >
                      <Highlighter size={14} className="text-status-pass" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectHighlight("pink")}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] p-1.5 transition hover:bg-subtle sm:min-h-0 sm:min-w-0"
                      title="Highlight Issues & Exceptions (Pink)"
                      aria-label="Highlight issues in pink"
                    >
                      <Highlighter size={14} className="text-status-alert" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={clearAllHighlights}
                      disabled={activeDraft.highlights.length === 0}
                      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] p-1.5 text-ink-muted transition hover:bg-subtle hover:text-ink disabled:opacity-35 sm:min-h-0 sm:min-w-0"
                      title="Clear highlights on this question"
                      aria-label="Clear highlights on this question"
                    >
                      <Eraser size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Judicial Fact Pattern Card — Single Paragraph, Blind Issue Spotting */}
              <div className="rounded-[6px] border border-border-default bg-surface p-5 sm:p-9">
                {activeDraft.flagged && (
                  <div className="mb-4 flex justify-end">
                    <span className="inline-flex items-center gap-1 rounded-[4px] border border-status-caution/40 bg-[var(--status-caution-bg)] px-2 py-0.5 text-[10px] font-semibold text-status-caution">
                      <Flag size={10} fill="currentColor" /> Flagged
                    </span>
                  </div>
                )}

                <div className="mb-4">
                  <ExamSourceLine question={activeQuestion} />
                </div>
                <HighlightedFactPattern
                  text={fullQuestionText}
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
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border-default bg-surface px-3 py-2 sm:px-5 sm:py-3">
              <motion.button
                type="button"
                whileTap={tapScale}
                disabled={safeIndex === 0}
                onClick={() => switchToQuestion(safeIndex - 1)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-border-default bg-surface px-3.5 py-1.5 text-xs font-medium text-ink transition hover:border-border-strong hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-0"
              >
                <ChevronLeft size={14} /> Previous<span className="hidden sm:inline"> Question</span>
              </motion.button>

              <span className="font-mono-tabular hidden text-xs font-medium text-ink-muted sm:inline">
                Question {safeIndex + 1} of {questions.length}
              </span>

              {safeIndex < questions.length - 1 ? (
                <motion.button
                  type="button"
                  whileTap={tapScale}
                  onClick={() => switchToQuestion(safeIndex + 1)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-accent-primary px-3.5 py-1.5 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover sm:min-h-0"
                >
                  Next<span className="hidden sm:inline"> Question</span> <ChevronRight size={14} />
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  whileTap={tapScale}
                  onClick={() => setConfirmOpen(true)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-accent-primary px-3.5 py-1.5 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover sm:min-h-0"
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

        {/* RIGHT PANE: ESSAY EDITOR */}
        <Panel
          defaultSize={52}
          minSize={32}
          className="overflow-hidden bg-surface"
        >
          <div className="flex h-full flex-col">
            {/* Formatting Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-default px-3 py-1.5 sm:px-6 sm:py-2.5">
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormat("bold")}
                  aria-label="Bold"
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] p-1.5 transition sm:min-h-0 sm:min-w-0 ${
                    activeFormats.bold
                      ? "bg-subtle text-accent-legal"
                      : "text-ink-secondary hover:bg-subtle hover:text-ink"
                  }`}
                >
                  <Bold size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormat("italic")}
                  aria-label="Italic"
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] p-1.5 transition sm:min-h-0 sm:min-w-0 ${
                    activeFormats.italic
                      ? "bg-subtle text-accent-legal"
                      : "text-ink-secondary hover:bg-subtle hover:text-ink"
                  }`}
                >
                  <Italic size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyFormat("underline")}
                  aria-label="Underline"
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] p-1.5 transition sm:min-h-0 sm:min-w-0 ${
                    activeFormats.underline
                      ? "bg-subtle text-accent-legal"
                      : "text-ink-secondary hover:bg-subtle hover:text-ink"
                  }`}
                >
                  <Underline size={15} aria-hidden="true" />
                </button>

                <div className="mx-2 h-4 w-px bg-border-default" />

                <button
                  type="button"
                  onClick={clearEditorDraft}
                  disabled={locked || !activeDraft.answer.trim()}
                  title="Clear current question draft"
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-[4px] px-2 py-1 text-xs font-medium text-ink-muted transition hover:bg-subtle hover:text-ink disabled:opacity-35 sm:min-h-0"
                >
                  <RotateCcw size={13} /> Clear
                </button>

                {sprint.mode === "LAW_SCHOOL" && !focusMode && (
                  <button
                    type="button"
                    onClick={() => setGuideOpen((v) => !v)}
                    aria-pressed={guideOpen}
                    className={`ml-1 inline-flex min-h-[44px] items-center gap-1.5 rounded-[4px] border px-2.5 py-1 text-xs font-medium transition sm:min-h-0 ${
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

            {/* ContentEditable Writing Area */}
            <div
              key={activeQuestionId}
              ref={attachEditor}
              contentEditable={!locked && !progress}
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-readonly={locked}
              aria-label="Your answer"
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              onInput={(e) => {
                const answer = readEditorPlainText(e.currentTarget);
                updateQuestionDraft(activeQuestionId, (curr) => ({ ...curr, answer }));
              }}
              onPaste={(e) => {
                const answer = handlePlainTextPaste(e, editorRef.current);
                if (answer !== null) {
                  updateQuestionDraft(activeQuestionId, (curr) => ({ ...curr, answer }));
                }
              }}
              onDrop={(e) => e.preventDefault()}
              onKeyUp={refreshFormatStates}
              onMouseUp={refreshFormatStates}
              style={{ fontSize: `${fontSize}px` }}
              className="serif flex-1 overflow-y-auto whitespace-pre-wrap px-7 py-8 leading-[1.85] text-ink outline-none sm:px-11 sm:py-10"
              data-placeholder={`Answer Q${safeIndex + 1} (${activeQuestion.subject}) here… Begin with a categorical Yes or No, cite controlling Philippine law, apply it to the material facts, and conclude.`}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-default bg-canvas px-6 py-2 text-[11px] text-ink-muted">
              <span>
                {activeGraded
                  ? `Q${safeIndex + 1} is graded and can no longer be edited`
                  : `Q${safeIndex + 1} · Spellcheck off`}
              </span>
              <span
                aria-live="polite"
                className={`font-mono-tabular ${saveFailed || remoteFailed ? "text-status-alert" : ""}`}
              >
                {saveLabel}
              </span>
            </div>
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
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] p-1.5 text-ink-muted transition hover:bg-subtle hover:text-ink sm:min-h-0 sm:min-w-0"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <textarea
              value={activeDraft.scratchpad}
              aria-label="Issue scratchpad"
              readOnly={closedElsewhere}
              maxLength={LIMITS.scratchpadChars}
              onChange={(e) => {
                const value = e.target.value;
                updateQuestionDraft(activeQuestionId, (curr) => ({
                  ...curr,
                  scratchpad: value,
                }));
              }}
              placeholder="A: Yes/No&#10;L: Codal article / SC doctrine&#10;A: Material facts ...&#10;C: Legal remedy ..."
              className="h-60 w-full resize-none rounded-[6px] border border-border-default bg-canvas p-3.5 text-base leading-relaxed text-ink outline-none sm:text-sm placeholder:text-ink-muted focus:border-accent-legal"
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
                className="min-h-[44px] text-xs font-medium text-ink-muted transition hover:text-ink sm:min-h-0"
              >
                Clear notes
              </button>
              <motion.button
                type="button"
                whileTap={tapScale}
                onClick={appendScratchpadToDraft}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] bg-accent-primary px-3.5 py-2 text-xs font-medium text-accent-primary-fg transition hover:bg-accent-primary-hover sm:min-h-0"
              >
                <FilePlus2 size={13} /> Append to Q{safeIndex + 1}
              </motion.button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>


      <SprintSubmitDialog
        open={confirmOpen}
        items={items}
        timeLeft={formatTime(remainingSeconds)}
        timeUp={remainingSeconds === 0}
        overLimit={overLimit}
        onClose={() => setConfirmOpen(false)}
        onJump={(index) => {
          setConfirmOpen(false);
          switchToQuestion(index);
        }}
        onSubmit={() => void submitBooklet()}
      />

      <SprintFinishDialog
        open={finishOpen}
        items={items}
        tooLong={isDemo ? "" : overLimit}
        onClose={() => setFinishOpen(false)}
        onConfirm={() => {
          setFinishOpen(false);
          void finishWithoutGrading();
        }}
      />

      {progress && (
        <GradingLoadingPanel
          title={`Grading your booklet (${gradedById.size} of ${questions.length} done)`}
          subtitle={progressText}
          progressPct={gradedPct}
        />
      )}
    </main>
  );
}
