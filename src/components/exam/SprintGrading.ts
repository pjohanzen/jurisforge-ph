import { ApiError } from "@/lib/api/client";
import { computeSessionReport } from "@/lib/exam/session-report";
import type { ExamAttempt, ExamQuestion, SessionReport, SprintItemDraft } from "@/lib/types/domain";

/** The server allows 12 grades a minute, so a booklet is graded a few essays at a time. */
export const GRADE_CONCURRENCY = 3;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const isUuid = (value: string | undefined): value is string =>
  typeof value === "string" && UUID.test(value);

/**
 * The grade that covers this draft's current text, if there is one. Text that changed after an
 * earlier grade is not covered by it.
 */
export function gradedAttemptFor(
  sprintId: string,
  draft: SprintItemDraft,
  attempts: ExamAttempt[]
): ExamAttempt | undefined {
  const sameText = (attempt: ExamAttempt) =>
    Boolean(attempt.evaluation) && attempt.answer.trim() === draft.answer.trim();
  return (
    attempts.find((a) => a.id === draft.attemptId && sameText(a)) ??
    attempts.find(
      (a) => a.sprintId === sprintId && a.questionId === draft.questionId && sameText(a)
    )
  );
}

/** After one of these, asking again straight away cannot work. */
const STOPPING = new Set<string>(["quota_exceeded", "rate_limited", "unauthenticated"]);

export type ItemStatus = "waiting" | "grading" | "graded" | "failed";

/**
 * Grades the given questions, a few at a time. Blank answers go first: they cost nothing and
 * are still sent after a limit is reached. One failure never discards another question's grade.
 */
export async function runSprintGrading({
  questionIds,
  isBlank,
  grade,
  onStatus,
}: {
  questionIds: string[];
  isBlank: (questionId: string) => boolean;
  grade: (questionId: string) => Promise<void>;
  onStatus: (questionId: string, status: ItemStatus) => void;
}): Promise<{ error?: unknown }> {
  const queue = [...questionIds].sort((a, b) => Number(isBlank(b)) - Number(isBlank(a)));
  let stop: unknown;
  let failure: unknown;

  async function worker() {
    for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
      if (stop !== undefined && !isBlank(id)) continue;
      onStatus(id, "grading");
      try {
        await grade(id);
        onStatus(id, "graded");
      } catch (cause) {
        onStatus(id, "failed");
        failure ??= cause;
        if (cause instanceof ApiError && STOPPING.has(cause.code)) stop ??= cause;
      }
    }
  }

  await Promise.all(Array.from({ length: GRADE_CONCURRENCY }, worker));
  return { error: stop ?? failure };
}

/** The demo-mode report card: the same numbers the server would compute. */
export function buildSprintReport(
  sprintId: string,
  questions: ExamQuestion[],
  drafts: Record<string, SprintItemDraft>,
  attempts: ExamAttempt[]
): SessionReport {
  return computeSessionReport(
    questions.map((question) => {
      const draft = drafts[question.id];
      const attempt = draft ? gradedAttemptFor(sprintId, draft, attempts) : undefined;
      return {
        questionId: question.id,
        spjiSubjectId: question.spjiSubjectId,
        attemptId: attempt?.id ?? null,
        scoreOutOfTen: attempt?.evaluation?.total_score ?? null,
      };
    })
  );
}
