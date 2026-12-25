import type { UsageKind } from "@/lib/billing/plans";
import type { UsageSnapshot } from "@/lib/contracts/api";
import type {
  ExamAttempt,
  ExamQuestion,
  StudyPack,
  StudyPackProgress,
  StudyPackQuestion,
} from "@/lib/types/domain";

export const BAR_CUTOFF_LABEL = "June 30, 2026 SC Bar Cut-Off";

export const LEGACY_PRACTICE_LAB_KEY = "jurisforge-practice-lab-v1";
export const LEGACY_PRACTICE_LAB_IMPORTED_KEY =
  "jurisforge-practice-lab-v1-imported";

export function isLocalCheckAttempt(attempt: ExamAttempt): boolean {
  return attempt.evaluation?.source === "local_check";
}

/**
 * Returns graded attempts eligible for averages and GWA projections.
 * In live mode, demo-only local structural checks are excluded from averages.
 * In demo mode, they are included (and labelled in the UI).
 */
export function filterAttemptsForAverages(
  attempts: ExamAttempt[],
  isDemo: boolean
): ExamAttempt[] {
  return attempts.filter((attempt) => {
    if (!attempt.evaluation) return false;
    if (!isDemo && isLocalCheckAttempt(attempt)) return false;
    return true;
  });
}

export interface AttemptThread {
  root: ExamAttempt;
  rewrites: ExamAttempt[];
  latestCreatedAt: string;
}

/**
 * Groups essay rewrites with their original attempt through `parentAttemptId`.
 * Orphaned rewrites (whose parent was deleted or filtered out) stand on their own.
 */
export function groupAttemptsWithRewrites(
  attempts: ExamAttempt[]
): AttemptThread[] {
  const byId = new Map<string, ExamAttempt>();
  for (const attempt of attempts) {
    byId.set(attempt.id, attempt);
  }

  function findRootId(attempt: ExamAttempt): string {
    const visited = new Set<string>([attempt.id]);
    let current = attempt;
    while (current.parentAttemptId && byId.has(current.parentAttemptId)) {
      if (visited.has(current.parentAttemptId)) break;
      visited.add(current.parentAttemptId);
      current = byId.get(current.parentAttemptId)!;
    }
    return current.id;
  }

  const childrenByRoot = new Map<string, ExamAttempt[]>();
  const roots: ExamAttempt[] = [];

  for (const attempt of attempts) {
    const rootId = findRootId(attempt);
    if (rootId === attempt.id) {
      roots.push(attempt);
    } else {
      const list = childrenByRoot.get(rootId) ?? [];
      list.push(attempt);
      childrenByRoot.set(rootId, list);
    }
  }

  const threads: AttemptThread[] = roots.map((root) => {
    const rewrites = (childrenByRoot.get(root.id) ?? []).sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    const latestCreatedAt =
      rewrites.length > 0
        ? rewrites[rewrites.length - 1].createdAt
        : root.createdAt;
    return { root, rewrites, latestCreatedAt };
  });

  threads.sort(
    (a, b) =>
      new Date(b.latestCreatedAt).getTime() -
      new Date(a.latestCreatedAt).getTime()
  );

  return threads;
}

export function getRemainingUsage(
  usage: UsageSnapshot | null | undefined,
  kind: UsageKind
): number | null {
  const meter = usage?.meters?.[kind];
  if (!meter) return null;
  return Math.max(0, meter.limit - meter.used);
}

export function emptyStudyPackProgress(): StudyPackProgress {
  return {
    masteredDoctrineIds: [],
    flashcardRatings: {},
    completedQuestionIds: [],
  };
}

interface LegacyPackProgress {
  doctrineStatus?: Record<string, "remembered" | "missed">;
  masteredCardIds?: string[];
}

interface LegacyPersistedLabState {
  packs?: StudyPack[];
  progressByPack?: Record<string, LegacyPackProgress>;
}

/**
 * One-time migration of Practice Lab study packs saved under the legacy
 * `jurisforge-practice-lab-v1` localStorage key into the unified study store.
 */
export function consumeLegacyPracticeLabPacks(): StudyPack[] {
  if (typeof window === "undefined") return [];
  try {
    if (localStorage.getItem(LEGACY_PRACTICE_LAB_IMPORTED_KEY) === "1") {
      return [];
    }
    const raw = localStorage.getItem(LEGACY_PRACTICE_LAB_KEY);
    localStorage.setItem(LEGACY_PRACTICE_LAB_IMPORTED_KEY, "1");
    if (!raw) return [];

    const parsed = JSON.parse(raw) as LegacyPersistedLabState;
    if (!Array.isArray(parsed.packs) || parsed.packs.length === 0) {
      return [];
    }

    const progressByPack =
      parsed.progressByPack && typeof parsed.progressByPack === "object"
        ? parsed.progressByPack
        : {};

    return parsed.packs
      .filter((pack): pack is StudyPack => Boolean(pack && pack.id))
      .map((pack) => {
        const legacyProg = progressByPack[pack.id];
        const masteredDoctrineIds = legacyProg?.doctrineStatus
          ? Object.entries(legacyProg.doctrineStatus)
              .filter(([, status]) => status === "remembered")
              .map(([id]) => id)
          : pack.progress?.masteredDoctrineIds ?? [];

        const flashcardRatings: StudyPackProgress["flashcardRatings"] = {
          ...(pack.progress?.flashcardRatings ?? {}),
        };
        if (Array.isArray(legacyProg?.masteredCardIds)) {
          for (const cardId of legacyProg.masteredCardIds) {
            if (!flashcardRatings[cardId]) {
              flashcardRatings[cardId] = "good";
            }
          }
        }

        return {
          ...pack,
          progress: {
            masteredDoctrineIds,
            flashcardRatings,
            completedQuestionIds: pack.progress?.completedQuestionIds ?? [],
          },
        };
      });
  } catch {
    return [];
  }
}

export function splitPromptForExamRoom(fullPrompt: string): {
  factPattern: string;
  questionPrompt: string;
} {
  const cleaned = fullPrompt.trim();
  const sentences = cleaned.match(/[^.?!]+[.?!]+/g) ?? [cleaned];
  if (sentences.length <= 1) {
    return { factPattern: cleaned, questionPrompt: "Explain your answer." };
  }
  const last = sentences[sentences.length - 1].trim();
  const secondLast =
    sentences.length >= 2 ? sentences[sentences.length - 2].trim() : "";

  if (
    /^(explain|briefly explain|discuss|reason|justify)/i.test(last) &&
    secondLast.endsWith("?")
  ) {
    return {
      factPattern: sentences.slice(0, -2).join(" ").trim(),
      questionPrompt: `${secondLast} ${last}`.trim(),
    };
  }
  return {
    factPattern: sentences.slice(0, -1).join(" ").trim(),
    questionPrompt: last,
  };
}

export function buildPracticeLabExamQuestion(
  pack: StudyPack,
  question: StudyPackQuestion,
  timerMinutes = 12
): ExamQuestion {
  const { factPattern, questionPrompt } = splitPromptForExamRoom(
    question.prompt
  );
  const examQuestionId = /^plq-\d+$/.test(question.id)
    ? `${pack.id}-${question.id}`
    : question.id;
  return {
    id: examQuestionId,
    spjiSubjectId: pack.spjiSubjectId,
    subject: pack.subject,
    topic: question.topic,
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "AI-generated practice problem",
    factPattern,
    questionPrompt,
    suggestedAnswer: question.suggestedAlacSummary,
    controllingDoctrines: question.keyIssues.map((issue) => ({
      citation: pack.subject,
      summary: issue,
    })),
    materialFacts: question.keyIssues.slice(0, 4),
    timeLimitSeconds: timerMinutes * 60,
    isGenerated: true,
  };
}
