import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppHttpError } from "@/lib/http/errors";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { olderThan, splitPage, type PagePosition } from "./paging";
import type {
  AlacEvaluation,
  ExamAttempt,
  ExamMode,
  ExamQuestion,
  Highlight,
} from "@/lib/types/domain";

interface EssaySubmissionRow {
  id: string;
  user_id: string;
  question_id: string;
  question_snapshot: unknown;
  answer: string;
  scratchpad: string;
  highlights: unknown;
  score_answer: number | string;
  score_law: number | string;
  score_application: number | string;
  score_conclusion: number | string;
  total_percentage: number | string;
  feedback: unknown;
  model_answer: string | null;
  mode: string;
  time_spent_seconds: number;
  parent_id: string | null;
  session_id: string | null;
  bookmarked: boolean;
  created_at: string;
}

const ESSAY_PAGE_SIZE = 100;
const ESSAY_COLUMNS =
  "id, user_id, question_id, question_snapshot, answer, scratchpad, highlights, score_answer, score_law, score_application, score_conclusion, total_percentage, feedback, model_answer, mode, time_spent_seconds, parent_id, session_id, bookmarked, created_at";

export function mapEssayRow(row: EssaySubmissionRow): ExamAttempt {
  const feedback = row.feedback as AlacEvaluation | null;
  const evaluation: AlacEvaluation | undefined = feedback
    ? {
        ...feedback,
        ...(row.model_answer && !feedback.model_answer
          ? { model_answer: row.model_answer }
          : {}),
      }
    : undefined;

  return {
    id: row.id,
    questionId: row.question_id,
    answer: row.answer,
    scratchpad: row.scratchpad ?? "",
    highlights: Array.isArray(row.highlights)
      ? (row.highlights as Highlight[])
      : [],
    timeSpentSeconds: Number(row.time_spent_seconds) || 0,
    evaluation,
    parentAttemptId: row.parent_id ?? undefined,
    bookmarked: Boolean(row.bookmarked),
    mode: row.mode === "LAW_SCHOOL" ? ("LAW_SCHOOL" as ExamMode) : "SC_BAR",
    sprintId: row.session_id ?? undefined,
    createdAt: row.created_at,
  };
}

export async function getEssayByIdAdmin(
  adminSupabase: SupabaseClient,
  attemptId: string
): Promise<{
  userId: string;
  attempt: ExamAttempt;
  questionSnapshot: ExamQuestion | null;
} | null> {
  const { data, error } = await adminSupabase
    .from("essay_submissions")
    .select(ESSAY_COLUMNS)
    .eq("id", attemptId)
    .maybeSingle();

  if (error) {
    throw new AppHttpError("internal", "Could not verify attempt status.");
  }

  if (!data) return null;
  const row = data as EssaySubmissionRow;
  const snapshot =
    row.question_snapshot && typeof row.question_snapshot === "object"
      ? (row.question_snapshot as ExamQuestion)
      : null;

  return {
    userId: row.user_id,
    attempt: mapEssayRow(row),
    questionSnapshot: snapshot,
  };
}

export async function insertEssay(
  adminSupabase: SupabaseClient,
  params: {
    attemptId: string;
    userId: string;
    question: ExamQuestion;
    answer: string;
    scratchpad: string;
    highlights: Highlight[];
    evaluation: AlacEvaluation;
    mode: ExamMode;
    timeSpentSeconds: number;
    parentAttemptId?: string | null;
    sessionId?: string | null;
  }
): Promise<{ attempt: ExamAttempt; created: boolean }> {
  const totalPercentage = Math.min(
    100,
    Math.max(0, Math.round(params.evaluation.total_score * 10 * 100) / 100)
  );

  const row = {
    id: params.attemptId,
    user_id: params.userId,
    question_id: params.question.id,
    question_snapshot: params.question,
    answer: params.answer,
    scratchpad: params.scratchpad,
    highlights: params.highlights,
    score_answer: params.evaluation.categorical_answer.score,
    score_law: params.evaluation.legal_basis.score,
    score_application: params.evaluation.application.score,
    score_conclusion: params.evaluation.conclusion.score,
    total_percentage: totalPercentage,
    feedback: params.evaluation,
    model_answer: params.evaluation.model_answer ?? null,
    mode: params.mode,
    time_spent_seconds: params.timeSpentSeconds,
    parent_id: params.parentAttemptId ?? null,
    session_id: params.sessionId ?? null,
    bookmarked: false,
  };
  const insert = (links: { parent_id?: null; session_id?: null } = {}) =>
    adminSupabase
      .from("essay_submissions")
      .insert({ ...row, ...links })
      .select(ESSAY_COLUMNS)
      .single();

  let { data, error } = await insert();
  // The linked essay or session was deleted while grading ran. The grade still counts.
  if (error?.code === "23503") {
    ({ data, error } = await insert({ parent_id: null, session_id: null }));
  }

  if (error) {
    // Handle concurrent duplicate attemptId race cleanly.
    if (error.code === "23505") {
      const existing = await getEssayByIdAdmin(adminSupabase, params.attemptId);
      if (existing) {
        if (existing.userId === params.userId) {
          return { attempt: existing.attempt, created: false };
        }
        throw new AppHttpError(
          "conflict",
          "That attempt identifier is already in use."
        );
      }
    }
    throw new AppHttpError("internal", "Could not save your graded essay.");
  }

  return { attempt: mapEssayRow(data as EssaySubmissionRow), created: true };
}

/** Links from the client are kept only when the linked row belongs to the same user. */
export async function ownsRow(
  supabase: SupabaseClient,
  table: "essay_submissions" | "exam_sessions",
  userId: string,
  id: string | null | undefined
): Promise<boolean> {
  if (!id) return false;
  const { data } = await supabase.from(table).select("id").eq("id", id).eq("user_id", userId).maybeSingle();
  return Boolean(data);
}

export async function listEssaysForUser(
  supabase: SupabaseClient,
  userId: string,
  after: PagePosition | null = null
): Promise<{
  attempts: ExamAttempt[];
  questionSnapshots: ExamQuestion[];
  questionSnapshotsByAttempt: Record<string, ExamQuestion>;
  next: PagePosition | null;
}> {
  let query = supabase.from("essay_submissions").select(ESSAY_COLUMNS).eq("user_id", userId);
  if (after) query = query.or(olderThan(after));
  const { data, error } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(ESSAY_PAGE_SIZE + 1);

  if (error) {
    throw new AppHttpError("internal", "Could not load your essays.");
  }

  const { rows, next } = splitPage((data ?? []) as EssaySubmissionRow[], ESSAY_PAGE_SIZE);
  const attempts = rows.map(mapEssayRow);
  const snapshots: ExamQuestion[] = [];
  const snapshotsByAttempt: Record<string, ExamQuestion> = {};
  for (const row of rows) {
    if (row.question_snapshot && typeof row.question_snapshot === "object") {
      const q = row.question_snapshot as Partial<ExamQuestion>;
      if (typeof q.id === "string" && typeof q.factPattern === "string") {
        snapshots.push(q as ExamQuestion);
        snapshotsByAttempt[row.id] = q as ExamQuestion;
      }
    }
  }

  return {
    attempts,
    questionSnapshots: snapshots,
    questionSnapshotsByAttempt: snapshotsByAttempt,
    next,
  };
}

export async function listEssaysBySessionOrIds(
  supabase: SupabaseClient,
  userId: string,
  sessionId: string,
  attemptIds: string[]
): Promise<ExamAttempt[]> {
  const byId = new Map<string, ExamAttempt>();

  const { data: sessionRows, error: sessionErr } = await supabase
    .from("essay_submissions")
    .select(ESSAY_COLUMNS)
    .eq("user_id", userId)
    .eq("session_id", sessionId);

  if (sessionErr) {
    throw new AppHttpError("internal", "Could not load session essays.");
  }

  for (const row of (sessionRows ?? []) as EssaySubmissionRow[]) {
    byId.set(row.id, mapEssayRow(row));
  }

  const missingIds = attemptIds.filter((id) => !byId.has(id));
  if (missingIds.length > 0) {
    const { data: idRows, error: idErr } = await supabase
      .from("essay_submissions")
      .select(ESSAY_COLUMNS)
      .eq("user_id", userId)
      .in("id", missingIds);

    if (idErr) {
      throw new AppHttpError("internal", "Could not load session essays.");
    }

    for (const row of (idRows ?? []) as EssaySubmissionRow[]) {
      byId.set(row.id, mapEssayRow(row));
    }
  }

  return Array.from(byId.values());
}

export async function getAnsweredQuestionIds(
  supabase: SupabaseClient,
  userId: string
): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("essay_submissions")
    .select("question_id")
    .eq("user_id", userId);

  if (error) {
    return new Set();
  }

  return new Set(
    ((data ?? []) as { question_id: string }[]).map((r) => r.question_id)
  );
}

export async function updateEssayBookmark(
  supabase: SupabaseClient,
  userId: string,
  essayId: string,
  bookmarked: boolean
): Promise<boolean> {
  const { data, error } = await supabase
    .from("essay_submissions")
    .update({ bookmarked })
    .eq("id", essayId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new AppHttpError("internal", "Could not update bookmark.");
  }

  return Boolean(data);
}

interface DeletedEssayRow {
  id: string;
  session_id: string | null;
  question_id: string | null;
  answer: string | null;
}

/**
 * "You can delete a single essay" includes the copy kept in the session it was written in.
 * Submitted sessions are read-only to the student, so the cleanup needs the admin client.
 * The database trigger does the same in the delete transaction; this keeps older deployments safe
 * and is best-effort so a missing admin configuration never blocks the deletion itself.
 */
async function blankDeletedEssaySessionDraft(params: {
  userId: string;
  sessionId: string;
  questionId: string;
  attemptId: string;
  answer: string;
}): Promise<void> {
  let admin: SupabaseClient;
  try {
    admin = createAdminSupabase();
  } catch {
    return;
  }

  const { data, error } = await admin
    .from("exam_sessions")
    .select("drafts, status")
    .eq("id", params.sessionId)
    .eq("user_id", params.userId)
    .maybeSingle();
  if (error || !data) return;

  const row = data as { drafts?: unknown; status?: string };
  if (!row.drafts || typeof row.drafts !== "object" || Array.isArray(row.drafts)) return;
  const drafts = row.drafts as Record<string, unknown>;
  const existing = drafts[params.questionId];
  if (!existing || typeof existing !== "object" || Array.isArray(existing)) return;

  const draft = existing as Record<string, unknown>;
  const linkedAttempt = typeof draft.attemptId === "string" ? draft.attemptId : null;
  const draftAnswer = typeof draft.answer === "string" ? draft.answer : "";
  const shouldBlank =
    linkedAttempt === params.attemptId ||
    (linkedAttempt === null &&
      (row.status === "SUBMITTED" || params.answer.includes(draftAnswer)));
  if (!shouldBlank) return;

  const blanked: Record<string, unknown> = {
    ...draft,
    answer: "",
    scratchpad: "",
    highlights: [],
  };
  delete blanked.attemptId;

  await admin
    .from("exam_sessions")
    .update({
      drafts: { ...drafts, [params.questionId]: blanked },
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.sessionId)
    .eq("user_id", params.userId);
}

export async function deleteEssay(
  supabase: SupabaseClient,
  userId: string,
  essayId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("essay_submissions")
    .delete()
    .eq("id", essayId)
    .eq("user_id", userId)
    .select("id, session_id, question_id, answer")
    .maybeSingle();

  if (error) {
    throw new AppHttpError("internal", "Could not delete the essay.");
  }

  if (!data) return false;

  const deleted = data as DeletedEssayRow;
  if (deleted.session_id && deleted.question_id) {
    await blankDeletedEssaySessionDraft({
      userId,
      sessionId: deleted.session_id,
      questionId: deleted.question_id,
      attemptId: deleted.id,
      answer: deleted.answer ?? "",
    }).catch(() => undefined);
  }

  return true;
}
