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
 * Stores a one-time tab-scoped copy before redirecting to `/login` after a 401
 * so the draft survives even if the storage key changes after sign-in.
 */
export function saveAuthResumeDraft(
  targetId: string,
  draft: Omit<ExamDraftRecord, "updatedAt"> & { updatedAt?: string }
): boolean {
  const session = getSessionStorage();
  if (!session) return false;
  const record: ExamDraftRecord = {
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
      const resumed = parseDraft(session.getItem(resumeKey));
      if (resumed) {
        if (isNewerOrRicher(resumed, best)) {
          best = resumed;
          saveExamDraft(userId, targetId, resumed);
        }
        session.removeItem(resumeKey);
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
        best = localDraft;
        if (saveExamDraft(userId, targetId, localDraft)) {
          storage.removeItem(localKey);
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  // 3. One-time migration from legacy `jurisforge:{targetId}` into local key.
  if (!best && userId === null && storage) {
    try {
      const legacyKey = `${LEGACY_DRAFT_PREFIX}${targetId}`;
      const legacyDraft = parseDraft(storage.getItem(legacyKey));
      if (legacyDraft) {
        best = legacyDraft;
        if (saveExamDraft(null, targetId, legacyDraft)) {
          storage.removeItem(legacyKey);
        }
      }
    } catch {
      // Ignore storage errors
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
      session.removeItem(`${AUTH_RESUME_PREFIX}${targetId}`);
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
