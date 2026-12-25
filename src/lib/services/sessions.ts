import "server-only";
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getCorpusQuestions } from "@/lib/corpus/load";
import { computeSessionReport } from "@/lib/exam/session-report";
import { AppHttpError } from "@/lib/http/errors";
import {
  getQuestionsBySpjiSubject,
  spjiBarSubjects,
} from "@/lib/syllabus/ph-subjects";
import type {
  ExamAttempt,
  ExamMode,
  ExamQuestion,
  ExamSprintSession,
  SessionReport,
  SpjiSubjectId,
  SprintItemDraft,
} from "@/lib/types/domain";
import { getAnsweredQuestionIds, listEssaysBySessionOrIds } from "./essays";
import { olderThan, splitPage, type PagePosition } from "./paging";
import { enforceWriteLimit } from "./usage";

interface ExamSessionRow {
  id: string;
  user_id: string;
  kind: string;
  title: string;
  mode: string;
  questions: unknown;
  drafts: unknown;
  total_time_seconds: number;
  remaining_seconds: number;
  status: string;
  report: unknown;
  submitted_at: string | null;
  created_at: string;
  updated_at: string;
}

const SESSION_COLUMNS =
  "id, user_id, kind, title, mode, questions, drafts, total_time_seconds, remaining_seconds, status, report, submitted_at, created_at, updated_at";

const SESSION_PAGE_SIZE = 200;
const SECONDS_PER_QUESTION = 12 * 60;

export function mapSessionRow(row: ExamSessionRow): ExamSprintSession {
  const questions = Array.isArray(row.questions)
    ? (row.questions as ExamQuestion[])
    : [];
  const drafts =
    row.drafts && typeof row.drafts === "object"
      ? (row.drafts as Record<string, SprintItemDraft>)
      : {};

  return {
    id: row.id,
    title: row.title,
    kind: row.kind === "MOCK_BAR_6" ? "MOCK_BAR_6" : "SPRINT_3",
    mode: row.mode === "LAW_SCHOOL" ? "LAW_SCHOOL" : "SC_BAR",
    questionIds: questions.map((q) => q.id),
    totalTimeSeconds: Number(row.total_time_seconds) || 0,
    remainingSeconds: Number(row.remaining_seconds) || 0,
    drafts,
    status: row.status === "SUBMITTED" ? "SUBMITTED" : "IN_PROGRESS",
    questions,
    report:
      row.report && typeof row.report === "object"
        ? (row.report as SessionReport)
        : undefined,
    submittedAt: row.submitted_at ?? undefined,
    createdAt: row.created_at,
  };
}

function pickRandom<T>(items: T[]): T | undefined {
  if (items.length === 0) return undefined;
  return items[Math.floor(Math.random() * items.length)];
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const officialQuestions = () =>
  getCorpusQuestions().filter((question) => question.sourceType === "SC_BAR");

function pickForSubject(
  pool: ExamQuestion[],
  spjiSubjectId: SpjiSubjectId,
  answeredIds: Set<string>,
  excludeIds: Set<string>,
  count: number
): ExamQuestion[] {
  const scBarForSubject = pool.filter(
    (q) => q.spjiSubjectId === spjiSubjectId && !excludeIds.has(q.id)
  );
  const unansweredScBar = shuffle(
    scBarForSubject.filter((q) => !answeredIds.has(q.id))
  );
  const answeredScBar = shuffle(
    scBarForSubject.filter((q) => answeredIds.has(q.id))
  );

  const chosen: ExamQuestion[] = [];
  const takeFrom = (source: ExamQuestion[]) => {
    for (const q of source) {
      if (chosen.length >= count) break;
      if (!excludeIds.has(q.id)) {
        excludeIds.add(q.id);
        chosen.push(q);
      }
    }
  };

  takeFrom(unansweredScBar);
  takeFrom(answeredScBar);

  if (chosen.length < count) {
    const bankForSubject = getQuestionsBySpjiSubject(spjiSubjectId).filter(
      (q) => !excludeIds.has(q.id)
    );
    takeFrom(shuffle(bankForSubject.filter((q) => !answeredIds.has(q.id))));
    takeFrom(shuffle(bankForSubject.filter((q) => answeredIds.has(q.id))));
  }

  return chosen;
}

export function buildSessionQuestions(options: {
  kind: "SPRINT_3" | "MOCK_BAR_6";
  focusSubjectId?: SpjiSubjectId;
  scBarPool: ExamQuestion[];
  answeredIds: Set<string>;
}): { title: string; questions: ExamQuestion[] } {
  const excludeIds = new Set<string>();

  if (options.kind === "MOCK_BAR_6") {
    const questions: ExamQuestion[] = [];
    for (const subject of spjiBarSubjects) {
      const picked = pickForSubject(
        options.scBarPool,
        subject.id,
        options.answeredIds,
        excludeIds,
        1
      );
      if (picked[0]) questions.push(picked[0]);
    }
    return {
      title: "6-Subject Mini Mock",
      questions,
    };
  }

  if (options.focusSubjectId) {
    const meta = spjiBarSubjects.find((s) => s.id === options.focusSubjectId);
    const questions = pickForSubject(
      options.scBarPool,
      options.focusSubjectId,
      options.answeredIds,
      excludeIds,
      3
    );
    return {
      title: `3-Question Sprint · ${meta?.shortTitle ?? options.focusSubjectId}`,
      questions,
    };
  }

  const chosenSubjects = shuffle(spjiBarSubjects).slice(0, 3);
  const questions: ExamQuestion[] = [];
  for (const subject of chosenSubjects) {
    const picked = pickForSubject(
      options.scBarPool,
      subject.id,
      options.answeredIds,
      excludeIds,
      1
    );
    if (picked[0]) questions.push(picked[0]);
  }

  // Safety fallback if pool was tiny.
  while (questions.length < 3) {
    const fallbackSubject = pickRandom(spjiBarSubjects);
    if (!fallbackSubject) break;
    const extra = pickForSubject(
      options.scBarPool,
      fallbackSubject.id,
      options.answeredIds,
      excludeIds,
      1
    );
    if (!extra[0]) break;
    questions.push(extra[0]);
  }

  return {
    title: "3-Question Mixed Sprint",
    questions,
  };
}

function buildInitialDrafts(
  questions: ExamQuestion[]
): Record<string, SprintItemDraft> {
  const drafts: Record<string, SprintItemDraft> = {};
  for (const q of questions) {
    drafts[q.id] = {
      questionId: q.id,
      answer: "",
      scratchpad: "",
      highlights: [],
      flagged: false,
    };
  }
  return drafts;
}

export function buildDemoSession(options: {
  kind: "SPRINT_3" | "MOCK_BAR_6";
  mode: ExamMode;
  focusSubjectId?: SpjiSubjectId;
}): ExamSprintSession {
  const scBarPool = officialQuestions();
  const { title, questions } = buildSessionQuestions({
    kind: options.kind,
    focusSubjectId: options.focusSubjectId,
    scBarPool,
    answeredIds: new Set(),
  });
  const totalTimeSeconds = questions.length * SECONDS_PER_QUESTION;

  return {
    id: crypto.randomUUID(),
    title,
    kind: options.kind,
    mode: options.mode,
    questionIds: questions.map((q) => q.id),
    totalTimeSeconds,
    remainingSeconds: totalTimeSeconds,
    drafts: buildInitialDrafts(questions),
    status: "IN_PROGRESS",
    questions,
    createdAt: new Date().toISOString(),
  };
}

export async function createLiveSession(
  adminSupabase: SupabaseClient,
  cookieSupabase: SupabaseClient,
  userId: string,
  options: {
    kind: "SPRINT_3" | "MOCK_BAR_6";
    mode: ExamMode;
    focusSubjectId?: SpjiSubjectId;
  }
): Promise<ExamSprintSession> {
  await enforceWriteLimit(adminSupabase, userId, "session");
  const answeredIds = await getAnsweredQuestionIds(cookieSupabase, userId);

  const { title, questions } = buildSessionQuestions({
    kind: options.kind,
    focusSubjectId: options.focusSubjectId,
    scBarPool: officialQuestions(),
    answeredIds,
  });

  const totalTimeSeconds = questions.length * SECONDS_PER_QUESTION;
  const drafts = buildInitialDrafts(questions);

  const { data, error } = await adminSupabase
    .from("exam_sessions")
    .insert({
      user_id: userId,
      kind: options.kind,
      title,
      mode: options.mode,
      questions,
      drafts,
      total_time_seconds: totalTimeSeconds,
      remaining_seconds: totalTimeSeconds,
      status: "IN_PROGRESS",
    })
    .select(SESSION_COLUMNS)
    .single();

  if (error || !data) {
    throw new AppHttpError("internal", "Could not create exam session.");
  }

  return mapSessionRow(data as ExamSessionRow);
}

export async function listSessionsForUser(
  supabase: SupabaseClient,
  userId: string,
  after: PagePosition | null = null
): Promise<{ sessions: ExamSprintSession[]; next: PagePosition | null }> {
  let query = supabase.from("exam_sessions").select(SESSION_COLUMNS).eq("user_id", userId);
  if (after) query = query.or(olderThan(after));
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(SESSION_PAGE_SIZE + 1);

  if (error) {
    throw new AppHttpError("internal", "Could not load your sessions.");
  }

  const { rows, next } = splitPage((data ?? []) as ExamSessionRow[], SESSION_PAGE_SIZE);
  return { sessions: rows.map(mapSessionRow), next };
}

export async function getSessionForUser(
  supabase: SupabaseClient,
  userId: string,
  sessionId: string
): Promise<ExamSprintSession | null> {
  const { data, error } = await supabase
    .from("exam_sessions")
    .select(SESSION_COLUMNS)
    .eq("id", sessionId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new AppHttpError("internal", "Could not load the session.");
  }

  return data ? mapSessionRow(data as ExamSessionRow) : null;
}

/** Uses the attempt linked to each draft, or else the newest graded answer in this session. */
export function buildReport(
  questions: ExamQuestion[],
  drafts: Record<string, SprintItemDraft>,
  essays: ExamAttempt[]
): SessionReport {
  const newestFirst = [...essays].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return computeSessionReport(
    questions.map((question) => {
      const linkedId = drafts[question.id]?.attemptId;
      const attempt =
        newestFirst.find((essay) => essay.id === linkedId && essay.questionId === question.id) ??
        newestFirst.find((essay) => essay.questionId === question.id);
      return {
        questionId: question.id,
        spjiSubjectId: question.spjiSubjectId,
        attemptId: attempt?.id ?? null,
        scoreOutOfTen: attempt?.evaluation?.total_score ?? null,
      };
    })
  );
}

/** Keeps only drafts for questions in this session, so a client cannot store arbitrary data here. */
function mergeDrafts(
  session: ExamSprintSession,
  incoming: Record<string, SprintItemDraft> | undefined
): Record<string, SprintItemDraft> {
  const merged = { ...session.drafts };
  for (const id of session.questionIds) {
    if (incoming?.[id]) merged[id] = incoming[id];
  }
  return merged;
}

export async function updateSessionDrafts(
  supabase: SupabaseClient,
  userId: string,
  sessionId: string,
  patch: {
    drafts?: Record<string, SprintItemDraft>;
    remainingSeconds?: number;
  }
): Promise<ExamSprintSession | null> {
  const existing = await getSessionForUser(supabase, userId, sessionId);
  if (!existing) return null;
  if (existing.status === "SUBMITTED") {
    throw new AppHttpError(
      "conflict",
      "This session has already been submitted and can no longer be edited."
    );
  }

  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.drafts !== undefined) {
    updatePayload.drafts = mergeDrafts(existing, patch.drafts);
  }
  if (patch.remainingSeconds !== undefined) {
    updatePayload.remaining_seconds = Math.min(patch.remainingSeconds, existing.totalTimeSeconds);
  }

  const { data, error } = await supabase
    .from("exam_sessions")
    .update(updatePayload)
    .eq("id", sessionId)
    .eq("user_id", userId)
    .eq("status", "IN_PROGRESS")
    .select(SESSION_COLUMNS)
    .maybeSingle();

  if (error) {
    throw new AppHttpError("internal", "Could not save session progress.");
  }

  return data ? mapSessionRow(data as ExamSessionRow) : null;
}

export async function submitLiveSession(
  adminSupabase: SupabaseClient,
  cookieSupabase: SupabaseClient,
  userId: string,
  sessionId: string,
  patch: {
    drafts?: Record<string, SprintItemDraft>;
    remainingSeconds?: number;
  }
): Promise<ExamSprintSession | null> {
  const existing = await getSessionForUser(cookieSupabase, userId, sessionId);
  if (!existing) return null;
  if (existing.status === "SUBMITTED") {
    return existing;
  }

  const mergedDrafts = mergeDrafts(existing, patch.drafts);
  const remainingSeconds =
    patch.remainingSeconds !== undefined
      ? Math.min(patch.remainingSeconds, existing.totalTimeSeconds)
      : existing.remainingSeconds;

  const attemptIds = Object.values(mergedDrafts)
    .map((d) => d.attemptId)
    .filter((id): id is string => typeof id === "string" && id.length > 0);

  const essays = await listEssaysBySessionOrIds(
    cookieSupabase,
    userId,
    sessionId,
    attemptIds
  );

  const report = buildReport(
    existing.questions ?? [],
    mergedDrafts,
    essays
  );

  const nowIso = new Date().toISOString();
  const { data, error } = await adminSupabase
    .from("exam_sessions")
    .update({
      drafts: mergedDrafts,
      remaining_seconds: remainingSeconds,
      status: "SUBMITTED",
      report,
      submitted_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", sessionId)
    .eq("user_id", userId)
    .select(SESSION_COLUMNS)
    .single();

  if (error || !data) {
    throw new AppHttpError("internal", "Could not submit exam session.");
  }

  return mapSessionRow(data as ExamSessionRow);
}
