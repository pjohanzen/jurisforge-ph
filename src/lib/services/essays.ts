import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppHttpError } from "@/lib/http/errors";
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

  const { data, error } = await adminSupabase
    .from("essay_submissions")
    .insert({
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
    })
    .select(ESSAY_COLUMNS)
    .single();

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
  userId: string
): Promise<{ attempts: ExamAttempt[]; questionSnapshots: ExamQuestion[] }> {
  const { data, error } = await supabase
    .from("essay_submissions")
    .select(ESSAY_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    throw new AppHttpError("internal", "Could not load your essays.");
  }

  const rows = (data ?? []) as EssaySubmissionRow[];
  const attempts = rows.map(mapEssayRow);
  const snapshots: ExamQuestion[] = [];
  for (const row of rows) {
    if (row.question_snapshot && typeof row.question_snapshot === "object") {
      const q = row.question_snapshot as Partial<ExamQuestion>;
      if (typeof q.id === "string" && typeof q.factPattern === "string") {
        snapshots.push(q as ExamQuestion);
      }
    }
  }

  return { attempts, questionSnapshots: snapshots };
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
    .select("id")
    .maybeSingle();

  if (error) {
    throw new AppHttpError("internal", "Could not delete the essay.");
  }

  return Boolean(data);
}
