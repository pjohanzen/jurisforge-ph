import { getExamDraftKey } from "@/components/exam/draft-storage";
import type { SprintItemDraft } from "@/lib/types/domain";

/** The device copy of a booklet. It is written on every change, before anything goes to the server. */
export interface SprintDraftRecord {
  drafts: Record<string, SprintItemDraft>;
  remainingSeconds: number;
  /** Questions changed here that the account has not confirmed. These win over the server copy. */
  unsynced: string[];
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
  };
}

function read(key: string): SprintDraftRecord | null {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? "null");
    if (!isRecord(parsed) || !isRecord(parsed.drafts)) return null;
    const drafts: Record<string, SprintItemDraft> = {};
    for (const [questionId, raw] of Object.entries(parsed.drafts)) {
      drafts[questionId] = toSprintItem(questionId, raw);
    }
    return {
      drafts,
      remainingSeconds:
        typeof parsed.remainingSeconds === "number" && parsed.remainingSeconds >= 0
          ? Math.floor(parsed.remainingSeconds)
          : Number.MAX_SAFE_INTEGER,
      unsynced: Array.isArray(parsed.unsynced)
        ? parsed.unsynced.filter((id): id is string => typeof id === "string")
        : [],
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
  const own = read(getExamDraftKey(userId, sprintId));
  if (own || userId === null) return own;
  const anonymous = read(getExamDraftKey(null, sprintId));
  if (anonymous && saveSprintDraft(userId, sprintId, anonymous)) {
    deleteSprintDraft(null, sprintId);
  }
  return anonymous;
}

export function deleteSprintDraft(userId: string | null, sprintId: string): void {
  try {
    window.localStorage.removeItem(getExamDraftKey(userId, sprintId));
  } catch {
    // Storage is unavailable, so there is nothing to remove.
  }
}
