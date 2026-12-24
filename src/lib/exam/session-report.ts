import type {
  ExamAttempt,
  ExamQuestion,
  SessionReport,
  SessionReportItem,
  SpjiSubjectId,
} from "@/lib/types/domain";

/** Official Supreme Court Philippine Bar Exam (SPJI) subject weights (Bar Bulletin No. 1). */
export const SPJI_WEIGHTS: Record<SpjiSubjectId, number> = {
  political: 15,
  "commercial-tax": 20,
  civil: 20,
  labor: 10,
  criminal: 10,
  "remedial-ethics": 25,
};

export interface SessionReportInputItem {
  questionId: string;
  spjiSubjectId: SpjiSubjectId;
  attemptId?: string | null;
  /** Score out of 10 (e.g. `evaluation.total_score`), or null/undefined if ungraded. */
  scoreOutOfTen?: number | null;
  /** Optional score percentage (0..100). Takes precedence over `scoreOutOfTen` when provided. */
  scorePct?: number | null;
}

function resolveScorePct(item: SessionReportInputItem): number | null {
  if (typeof item.scorePct === "number" && Number.isFinite(item.scorePct)) {
    return Number(Math.max(0, Math.min(100, item.scorePct)).toFixed(1));
  }
  if (
    typeof item.scoreOutOfTen === "number" &&
    Number.isFinite(item.scoreOutOfTen)
  ) {
    return Number(
      Math.max(0, Math.min(100, item.scoreOutOfTen * 10)).toFixed(1)
    );
  }
  return null;
}

/**
 * Computes a session report card from a list of question items and their graded
 * scores. Pure function with no browser imports so both server routes and demo
 * mode produce identical numbers.
 *
 * Rules:
 * - Ungraded items (`scorePct === null`) are excluded from weightedPct and coveredWeight.
 * - Blank graded answers (`scoreOutOfTen === 0`) count as 0 and ARE included.
 * - Weighted percentage is normalised over graded subjects (each covered subject
 *   contributes its average percentage multiplied by its official SPJI weight).
 * - Passing line is always 75.
 */
export function computeSessionReport(
  inputItems: SessionReportInputItem[]
): SessionReport {
  const items: SessionReportItem[] = inputItems.map((item) => {
    const scorePct = resolveScorePct(item);
    return {
      questionId: item.questionId,
      attemptId: scorePct !== null ? (item.attemptId ?? null) : null,
      spjiSubjectId: item.spjiSubjectId,
      weight: SPJI_WEIGHTS[item.spjiSubjectId],
      scorePct,
    };
  });

  const bySubject = new Map<SpjiSubjectId, number[]>();
  for (const item of items) {
    if (item.scorePct === null) continue;
    const list = bySubject.get(item.spjiSubjectId);
    if (list) {
      list.push(item.scorePct);
    } else {
      bySubject.set(item.spjiSubjectId, [item.scorePct]);
    }
  }

  let coveredWeight = 0;
  let weightedSum = 0;

  for (const [subjectId, scores] of bySubject.entries()) {
    const weight = SPJI_WEIGHTS[subjectId];
    const subjectAvg =
      scores.reduce((sum, score) => sum + score, 0) / scores.length;
    coveredWeight += weight;
    weightedSum += subjectAvg * weight;
  }

  const weightedPct =
    coveredWeight > 0
      ? Number((weightedSum / coveredWeight).toFixed(1))
      : null;

  return {
    weightedPct,
    coveredWeight,
    passingLine: 75,
    items,
  };
}

/**
 * Convenience helper to compute a `SessionReport` from session questions and a
 * lookup of graded attempts keyed by `questionId`.
 */
export function buildSessionReportFromAttempts(
  questions: Pick<ExamQuestion, "id" | "spjiSubjectId">[],
  attemptsByQuestionId:
    | Map<string, ExamAttempt | undefined>
    | Record<string, ExamAttempt | undefined>
): SessionReport {
  const getAttempt = (questionId: string): ExamAttempt | undefined =>
    attemptsByQuestionId instanceof Map
      ? attemptsByQuestionId.get(questionId)
      : attemptsByQuestionId[questionId];

  return computeSessionReport(
    questions.map((question) => {
      const attempt = getAttempt(question.id);
      const hasEvaluation = Boolean(attempt?.evaluation);
      return {
        questionId: question.id,
        spjiSubjectId: question.spjiSubjectId,
        attemptId: hasEvaluation ? (attempt?.id ?? null) : null,
        scoreOutOfTen: hasEvaluation
          ? attempt!.evaluation!.total_score
          : null,
      };
    })
  );
}
