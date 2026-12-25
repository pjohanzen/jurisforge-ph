import { useStudyStore } from "@/lib/store";
import type { Highlight } from "@/lib/types/domain";

export const DRAFT_STORAGE_PREFIX = "jurisforge-draft:";
const AUTH_RESUME_PREFIX = "jurisforge-draft-resume:";
const LEGACY_DRAFT_PREFIX = "jurisforge:";

export interface ExamDraftRecord {
  answer: string;
  scratchpad: string;
  highlights: Highlight[];
  remainingSeconds?: number;
  attemptId?: string;
  updatedAt: string;
}

/** Everything about one answer that two tabs can change at the same time. */
export interface DraftFields {
  answer: string;
  scratchpad: string;
  highlights: Highlight[];
  flagged?: boolean;
  attemptId?: string;
}

/** Text another tab or device wrote that could not be combined with this one. Kept until deleted. */
export interface OtherVersion {
  id: string;
  /** Set for a booklet, where the draft covers several questions. */
  questionId?: string;
  answer: string;
  scratchpad: string;
  savedAt: string;
}

export interface RewriteDraftRecord {
  text: string;
  attemptId?: string;
  updatedAt: string;
}

export function getExamDraftKey(
  userId: string | null,
  targetId: string
): string {
  return `${DRAFT_STORAGE_PREFIX}${userId ?? "local"}:${targetId}`;
}

function getLocalStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function getSessionStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function parseDraft(raw: string | null): ExamDraftRecord | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;
    return {
      answer: typeof obj.answer === "string" ? obj.answer : "",
      scratchpad: typeof obj.scratchpad === "string" ? obj.scratchpad : "",
      highlights: Array.isArray(obj.highlights)
        ? (obj.highlights as Highlight[])
        : [],
      remainingSeconds:
        typeof obj.remainingSeconds === "number" &&
        Number.isFinite(obj.remainingSeconds) &&
        obj.remainingSeconds >= 0
          ? Math.floor(obj.remainingSeconds)
          : undefined,
      attemptId:
        typeof obj.attemptId === "string" && obj.attemptId.length > 0
          ? obj.attemptId
          : undefined,
      updatedAt:
        typeof obj.updatedAt === "string"
          ? obj.updatedAt
          : new Date(0).toISOString(),
    };
  } catch {
    return null;
  }
}

const DRAFT_FIELDS = ["answer", "scratchpad", "highlights", "flagged", "attemptId"] as const;

const sameValue = (a: unknown, b: unknown) =>
  a === b || (Array.isArray(a) && JSON.stringify(a) === JSON.stringify(b));

export function sameDraft(a: DraftFields, b: DraftFields): boolean {
  return DRAFT_FIELDS.every((field) => sameValue(a[field], b[field]));
}

/** True when every word of `lost` is still in `kept`, so replacing one with the other loses nothing. */
export function coversText(
  kept: Pick<DraftFields, "answer" | "scratchpad">,
  lost: Pick<DraftFields, "answer" | "scratchpad">
): boolean {
  return (
    kept.answer.includes(lost.answer.trim()) && kept.scratchpad.includes(lost.scratchpad.trim())
  );
}

/**
 * Combines this tab's draft with what is stored now. `base` is what this tab last read or wrote,
 * so a field that still matches it was not changed here and takes the stored value.
 * `displaced` means both sides changed the same text: the stored text must be kept elsewhere.
 */
export function mergeDraft<T extends DraftFields>(
  base: DraftFields,
  mine: T,
  stored: DraftFields
): { merged: T; displaced: boolean } {
  const merged: T = { ...mine };
  for (const field of DRAFT_FIELDS) {
    if (sameValue(mine[field], base[field]) && !sameValue(mine[field], stored[field])) {
      Object.assign(merged, { [field]: stored[field] });
    }
  }
  const lost = (field: "answer" | "scratchpad") =>
    stored[field] !== base[field] &&
    merged[field] !== stored[field] &&
    !merged[field].includes(stored[field].trim());
  return { merged, displaced: lost("answer") || lost("scratchpad") };
}

function isNewerOrRicher(
  candidate: ExamDraftRecord,
  existing: ExamDraftRecord | null
): boolean {
  if (!existing) return true;
  if (candidate.updatedAt !== existing.updatedAt) {
    return candidate.updatedAt > existing.updatedAt;
  }
  return candidate.answer.length > existing.answer.length;
}

/**
 * Generates a fresh UUID for an attempt so retries can reuse it and the server
 * can de-duplicate grading requests.
 */
export function generateAttemptId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  // RFC 4122 v4 fallback for environments without crypto.randomUUID.
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function saveExamDraft(
  userId: string | null,
  targetId: string,
  draft: Omit<ExamDraftRecord, "updatedAt"> & { updatedAt?: string }
): boolean {
  const storage = getLocalStorage();
  if (!storage) return false;
  const record: ExamDraftRecord = {
    answer: draft.answer,
    scratchpad: draft.scratchpad,
    highlights: draft.highlights,
    remainingSeconds: draft.remainingSeconds,
    attemptId: draft.attemptId,
    updatedAt: draft.updatedAt ?? new Date().toISOString(),
  };
  try {
    storage.setItem(getExamDraftKey(userId, targetId), JSON.stringify(record));
    return true;
  } catch {
    // QuotaExceededError or disabled storage: never throw.
    return false;
  }
}

/**
 * What is stored right now, with no adoption or migration. Null when there is no draft,
 * undefined when the device will not say.
 */
export function readExamDraft(
  userId: string | null,
  targetId: string
): ExamDraftRecord | null | undefined {
  try {
    return parseDraft(window.localStorage.getItem(getExamDraftKey(userId, targetId)));
  } catch {
    return undefined;
  }
}

/** The clock has its own key, so a tick never rewrites text that another tab may have changed. */
const clockKey = (userId: string | null, targetId: string) =>
  `${getExamDraftKey(userId, targetId)}:clock`;

export function saveDraftClock(userId: string | null, targetId: string, seconds: number): void {
  try {
    window.localStorage.setItem(clockKey(userId, targetId), String(seconds));
  } catch {
    // The text saves report a full or blocked device. The clock alone is not worth a warning.
  }
}

/** The lowest time left stored for this draft, or undefined when none is stored. */
export function loadRemainingSeconds(
  userId: string | null,
  targetId: string,
  recorded?: number
): number | undefined {
  let clock: number | undefined;
  try {
    const raw = window.localStorage.getItem(clockKey(userId, targetId));
    const seconds = raw === null ? Number.NaN : Number(raw);
    if (Number.isFinite(seconds) && seconds >= 0) clock = Math.floor(seconds);
  } catch {
    // Unreadable storage has no clock.
  }
  if (clock === undefined || recorded === undefined) return clock ?? recorded;
  return Math.min(clock, recorded);
}

export function deleteDraftClock(userId: string | null, targetId: string): void {
  try {
    window.localStorage.removeItem(clockKey(userId, targetId));
  } catch {
    // Storage is unavailable, so there is nothing to remove.
  }
}

export const getOtherVersionsKey = (userId: string | null, targetId: string) =>
  `${getExamDraftKey(userId, targetId)}:versions`;

export function loadOtherVersions(userId: string | null, targetId: string): OtherVersion[] {
  try {
    const parsed: unknown = JSON.parse(
      window.localStorage.getItem(getOtherVersionsKey(userId, targetId)) ?? "[]"
    );
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (v): v is OtherVersion =>
        typeof v?.id === "string" && typeof v.answer === "string" && typeof v.scratchpad === "string"
    );
  } catch {
    return [];
  }
}

function writeOtherVersions(
  userId: string | null,
  targetId: string,
  versions: OtherVersion[]
): boolean {
  try {
    const key = getOtherVersionsKey(userId, targetId);
    if (versions.length === 0) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(versions));
    return true;
  } catch {
    return false;
  }
}

/** False means the text is not safe yet, so whatever holds it now must not be overwritten. */
export function keepOtherVersion(
  userId: string | null,
  targetId: string,
  version: Pick<OtherVersion, "answer" | "scratchpad" | "questionId"> & { savedAt?: string }
): boolean {
  if (!version.answer.trim() && !version.scratchpad.trim()) return true;
  const versions = loadOtherVersions(userId, targetId);
  const known = versions.some(
    (v) =>
      v.questionId === version.questionId &&
      v.answer === version.answer &&
      v.scratchpad === version.scratchpad
  );
  if (known) return true;
  return writeOtherVersions(userId, targetId, [
    ...versions,
    {
      id: generateAttemptId(),
      questionId: version.questionId,
      answer: version.answer,
      scratchpad: version.scratchpad,
      savedAt: version.savedAt ?? new Date().toISOString(),
    },
  ]);
}

export function deleteOtherVersion(
  userId: string | null,
  targetId: string,
  versionId: string
): boolean {
  return writeOtherVersions(
    userId,
    targetId,
    loadOtherVersions(userId, targetId).filter((v) => v.id !== versionId)
  );
}

/** Removes every kept version for one question, e.g. after the essay was deleted on the server. */
export function deleteOtherVersionsForQuestion(
  userId: string | null,
  targetId: string,
  questionId: string
): boolean {
  const versions = loadOtherVersions(userId, targetId);
  const remaining = versions.filter((v) => v.questionId !== questionId);
  if (remaining.length === versions.length) return true;
  return writeOtherVersions(userId, targetId, remaining);
}

/**
 * Stores a one-time tab-scoped copy before redirecting to `/login` after a 401
 * so the draft survives even if the storage key changes after sign-in.
 * The copy carries its owner, because the next person to sign in may be someone else.
 */
export function saveAuthResumeDraft(
  userId: string | null,
  targetId: string,
  draft: Omit<ExamDraftRecord, "updatedAt"> & { updatedAt?: string }
): boolean {
  const session = getSessionStorage();
  if (!session) return false;
  const record: ExamDraftRecord & { ownerId: string | null } = {
    ownerId: userId,
    answer: draft.answer,
    scratchpad: draft.scratchpad,
    highlights: draft.highlights,
    remainingSeconds: draft.remainingSeconds,
    attemptId: draft.attemptId,
    updatedAt: draft.updatedAt ?? new Date().toISOString(),
  };
  try {
    session.setItem(`${AUTH_RESUME_PREFIX}${targetId}`, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

function canAdoptResume(raw: string | null, userId: string | null): boolean {
  try {
    const ownerId = (JSON.parse(raw ?? "null") as { ownerId?: unknown } | null)?.ownerId;
    return ownerId === null || (typeof ownerId === "string" && ownerId === userId);
  } catch {
    return false;
  }
}

/**
 * Loads the draft for `(userId, targetId)`.
 * Also adopts a one-time auth-resume draft (from a 401 -> login round trip) or
 * an anonymous `"local"` draft when signing in, without ever reading another
 * named user's storage key.
 */
export function loadExamDraft(
  userId: string | null,
  targetId: string
): ExamDraftRecord | null {
  const storage = getLocalStorage();
  const session = getSessionStorage();
  const primaryKey = getExamDraftKey(userId, targetId);

  let best: ExamDraftRecord | null = null;
  if (storage) {
    try {
      best = parseDraft(storage.getItem(primaryKey));
    } catch {
      best = null;
    }
  }

  // 1. Check same-tab auth-resume handoff (from a 401 -> /login redirect).
  if (session) {
    try {
      const resumeKey = `${AUTH_RESUME_PREFIX}${targetId}`;
      const raw = session.getItem(resumeKey);
      const resumed = parseDraft(raw);
      // A copy that does not say whose it is could be anyone's. Its owner still has the device draft.
      if (resumed && canAdoptResume(raw, userId)) {
        const current = best;
        const [winner, loser] = isNewerOrRicher(resumed, current)
          ? [resumed, current]
          : [current ?? resumed, resumed];
        const loserKept =
          !loser || coversText(winner, loser) || keepOtherVersion(userId, targetId, {
            answer: loser.answer,
            scratchpad: loser.scratchpad,
            savedAt: loser.updatedAt,
          });
        if (loserKept) {
          best = winner;
          if (winner === current || saveExamDraft(userId, targetId, winner)) {
            session.removeItem(resumeKey);
          }
        }
      }
    } catch {
      // Ignore sessionStorage restrictions
    }
  }

  // 2. If signed in and no user-scoped draft exists, adopt an anonymous local draft.
  if (!best && userId !== null && storage) {
    try {
      const localKey = getExamDraftKey(null, targetId);
      const localDraft = parseDraft(storage.getItem(localKey));
      if (localDraft) {
        best = {
          ...localDraft,
          remainingSeconds: loadRemainingSeconds(null, targetId, localDraft.remainingSeconds),
        };
        if (saveExamDraft(userId, targetId, best)) {
          storage.removeItem(localKey);
          deleteDraftClock(null, targetId);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  // 3. One-time migration from legacy `jurisforge:{targetId}` into this account's key.
  if (!best && storage) {
    try {
      const legacyKey = `${LEGACY_DRAFT_PREFIX}${targetId}`;
      const legacyDraft = parseDraft(storage.getItem(legacyKey));
      if (legacyDraft) {
        best = legacyDraft;
        if (saveExamDraft(userId, targetId, legacyDraft)) {
          storage.removeItem(legacyKey);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  // 4. Adopt a legacy Practice Lab `plq-N` draft under its pack-qualified id only when one pack owns it.
  if (!best && storage) {
    const match = /-plq-(\d+)$/.exec(targetId);
    if (match) {
      const legacyId = `plq-${match[1]}`;
      const owners = useStudyStore
        .getState()
        .packs.filter((pack) =>
          (pack.practiceQuestions ?? []).some((question) => question.id === legacyId)
        );
      if (owners.length === 1) {
        try {
          const legacyKey = getExamDraftKey(userId, legacyId);
          const legacyDraft = parseDraft(storage.getItem(legacyKey));
          if (legacyDraft) {
            best = legacyDraft;
            if (saveExamDraft(userId, targetId, legacyDraft)) {
              storage.removeItem(legacyKey);
              deleteDraftClock(userId, legacyId);
            }
          }
        } catch {
          // Ignore storage errors
        }
      }
    }
  }

  return best;
}

export function deleteExamDraft(
  userId: string | null,
  targetId: string
): void {
  const storage = getLocalStorage();
  const session = getSessionStorage();
  deleteDraftClock(userId, targetId);
  if (storage) {
    try {
      storage.removeItem(getExamDraftKey(userId, targetId));
      storage.removeItem(`${LEGACY_DRAFT_PREFIX}${targetId}`);
    } catch {
      // Ignore storage errors
    }
  }
  if (session) {
    try {
      const resumeKey = `${AUTH_RESUME_PREFIX}${targetId}`;
      // Another student's copy is not this student's to remove.
      if (canAdoptResume(session.getItem(resumeKey), userId)) session.removeItem(resumeKey);
    } catch {
      // Ignore sessionStorage errors
    }
  }
}

export function getRewriteDraftKey(
  userId: string | null,
  parentAttemptId: string
): string {
  return `${DRAFT_STORAGE_PREFIX}${userId ?? "local"}:rewrite-${parentAttemptId}`;
}

export function loadRewriteDraft(
  userId: string | null,
  parentAttemptId: string
): RewriteDraftRecord | null {
  const storage = getLocalStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(getRewriteDraftKey(userId, parentAttemptId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RewriteDraftRecord>;
    if (typeof parsed.text !== "string") return null;
    return {
      text: parsed.text,
      attemptId:
        typeof parsed.attemptId === "string" ? parsed.attemptId : undefined,
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date(0).toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveRewriteDraft(
  userId: string | null,
  parentAttemptId: string,
  draft: Omit<RewriteDraftRecord, "updatedAt">
): boolean {
  const storage = getLocalStorage();
  if (!storage) return false;
  try {
    const payload: RewriteDraftRecord = {
      text: draft.text,
      attemptId: draft.attemptId,
      updatedAt: new Date().toISOString(),
    };
    storage.setItem(
      getRewriteDraftKey(userId, parentAttemptId),
      JSON.stringify(payload)
    );
    return true;
  } catch {
    return false;
  }
}

export function deleteRewriteDraft(
  userId: string | null,
  parentAttemptId: string
): void {
  const storage = getLocalStorage();
  if (!storage) return;
  try {
    storage.removeItem(getRewriteDraftKey(userId, parentAttemptId));
  } catch {
    // Ignore storage errors
  }
}
