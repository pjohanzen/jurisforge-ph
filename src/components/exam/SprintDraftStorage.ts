import {
  deleteDraftClock,
  getExamDraftKey,
  loadRemainingSeconds,
} from "@/components/exam/draft-storage";
import type { SprintItemDraft } from "@/lib/types/domain";

/** The device copy of a booklet. It is written on every change, before anything goes to the server. */
export interface SprintDraftRecord {
  drafts: Record<string, SprintItemDraft>;
  remainingSeconds: number;
  /** Questions changed here that the account has not confirmed. These win over the server copy. */
  unsynced: string[];
  /** The booklet was submitted. Text the account did not take is still here, and nothing may edit it. */
  closed?: boolean;
}

export const emptySprintItem = (questionId: string): SprintItemDraft => ({
  questionId,
  answer: "",
  scratchpad: "",
  highlights: [],
  flagged: false,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/** Accepts anything stored or served and returns a draft with every field present. */
export function toSprintItem(questionId: string, raw: unknown): SprintItemDraft {
  const item = isRecord(raw) ? raw : {};
  return {
    questionId,
    answer: typeof item.answer === "string" ? item.answer : "",
    scratchpad: typeof item.scratchpad === "string" ? item.scratchpad : "",
    highlights: Array.isArray(item.highlights) ? (item.highlights as SprintItemDraft["highlights"]) : [],
    flagged: Boolean(item.flagged),
    ...(typeof item.attemptId === "string" && item.attemptId ? { attemptId: item.attemptId } : {}),
    ...(typeof item.rev === "number" && Number.isFinite(item.rev) ? { rev: item.rev } : {}),
  };
}

/**
 * What is stored right now, with no adoption. Null when there is no record, undefined when the
 * device will not say.
 */
export function readSprintDraft(
  userId: string | null,
  sprintId: string
): SprintDraftRecord | null | undefined {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(getExamDraftKey(userId, sprintId));
  } catch {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(raw ?? "null");
    if (!isRecord(parsed) || !isRecord(parsed.drafts)) return null;
    const drafts: Record<string, SprintItemDraft> = {};
    for (const [questionId, raw] of Object.entries(parsed.drafts)) {
      drafts[questionId] = toSprintItem(questionId, raw);
    }
    const unsynced = Array.isArray(parsed.unsynced)
      ? parsed.unsynced.filter((id): id is string => typeof id === "string")
      : // An older record without a list: every draft with text is still unsent.
        Object.values(drafts)
          .filter(
            (draft) =>
              draft.answer.trim().length > 0 ||
              draft.scratchpad.trim().length > 0 ||
              draft.highlights.length > 0
          )
          .map((draft) => draft.questionId);
    return {
      drafts,
      remainingSeconds:
        typeof parsed.remainingSeconds === "number" && parsed.remainingSeconds >= 0
          ? Math.floor(parsed.remainingSeconds)
          : Number.MAX_SAFE_INTEGER,
      unsynced,
      ...(parsed.closed === true ? { closed: true } : {}),
    };
  } catch {
    return null;
  }
}

/** Returns false, and never throws, when the device refuses the write. */
export function saveSprintDraft(
  userId: string | null,
  sprintId: string,
  record: SprintDraftRecord
): boolean {
  try {
    window.localStorage.setItem(getExamDraftKey(userId, sprintId), JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

/** A signed-in student also adopts writing saved before the account was known. */
export function loadSprintDraft(userId: string | null, sprintId: string): SprintDraftRecord | null {
  const own = withClock(userId, sprintId);
  if (own || userId === null) return own;
  const anonymous = withClock(null, sprintId);
  if (anonymous && saveSprintDraft(userId, sprintId, anonymous)) {
    deleteSprintDraft(null, sprintId);
  }
  return anonymous;
}

function withClock(userId: string | null, sprintId: string): SprintDraftRecord | null {
  const record = readSprintDraft(userId, sprintId);
  if (!record) return null;
  return {
    ...record,
    remainingSeconds:
      loadRemainingSeconds(userId, sprintId, record.remainingSeconds) ?? record.remainingSeconds,
  };
}

export function deleteSprintDraft(userId: string | null, sprintId: string): void {
  deleteDraftClock(userId, sprintId);
  try {
    window.localStorage.removeItem(getExamDraftKey(userId, sprintId));
  } catch {
    // Storage is unavailable, so there is nothing to remove.
  }
}
