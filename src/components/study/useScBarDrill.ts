"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, api } from "@/lib/api/client";
import {
  filterVisibleQuestions,
  isHiddenSensitiveQuestion,
} from "@/lib/corpus/content-flags";
import { useStudyStore } from "@/lib/store";
import type { SpjiSubjectId } from "@/lib/types/domain";

const QUESTIONS_PER_SUBJECT = 50;

type DrillRequest = {
  subjectId: SpjiSubjectId;
  /** Bundled original problem, used only when the subject has no official questions. */
  fallbackQuestionId: string;
  buttonKey: string;
};

const fetchIds = async (subject: SpjiSubjectId) => {
  const { questions } = await api.questions({
    subject,
    source: "SC_BAR",
    limit: QUESTIONS_PER_SUBJECT,
  });
  return filterVisibleQuestions(questions).map((q) => q.id);
};

/** The first question never answered, else the one answered longest ago. */
export function pickDrillQuestion(ids: string[], answeredNewestFirst: string[]): string | undefined {
  let best: { id: string; age: number } | undefined;
  for (const id of ids) {
    if (isHiddenSensitiveQuestion(id)) continue;
    const index = answeredNewestFirst.indexOf(id);
    const age = index === -1 ? Infinity : index;
    if (!best || age > best.age) best = { id, age };
  }
  return best?.id;
}

/** Opens a real SC Bar question for a subject, a different one each time the student has answered it. */
export function useScBarDrill(prefetchSubjectId?: SpjiSubjectId) {
  const router = useRouter();
  const [drillingKey, setDrillingKey] = useState<string | null>(null);
  const [drillError, setDrillError] = useState<ApiError | null>(null);
  const idsRef = useRef<Partial<Record<SpjiSubjectId, string[]>>>({});
  const busyRef = useRef(false);
  const lastRequestRef = useRef<DrillRequest | null>(null);

  useEffect(() => {
    if (!prefetchSubjectId || idsRef.current[prefetchSubjectId]) return;
    fetchIds(prefetchSubjectId).then(
      (ids) => {
        idsRef.current[prefetchSubjectId] = ids;
      },
      () => {
        // Only a head start. A click tries again and reports any real error.
      }
    );
  }, [prefetchSubjectId]);

  const startSubjectDrill = useCallback(
    async (
      subjectId: SpjiSubjectId,
      fallbackQuestionId: string,
      buttonKey = `drill:${subjectId}`
    ) => {
      if (busyRef.current) return;
      busyRef.current = true;
      lastRequestRef.current = { subjectId, fallbackQuestionId, buttonKey };
      setDrillingKey(buttonKey);
      setDrillError(null);

      try {
        const ids = (idsRef.current[subjectId] ??= await fetchIds(subjectId));
        const answered = useStudyStore
          .getState()
          .attempts.map((a) => ({ id: a.questionId, at: Date.parse(a.createdAt) || 0 }))
          .sort((a, b) => b.at - a.at)
          .map((a) => a.id);
        router.push(`/exam/${pickDrillQuestion(ids, answered) ?? fallbackQuestionId}`);
      } catch (cause) {
        setDrillError(
          cause instanceof ApiError
            ? cause
            : new ApiError({
                code: "internal",
                message: "Could not open a past Bar question right now. Please try again.",
                status: 0,
                retryable: true,
              })
        );
      } finally {
        busyRef.current = false;
        setDrillingKey(null);
      }
    },
    [router]
  );

  const retryDrill = useCallback(() => {
    const last = lastRequestRef.current;
    if (last) void startSubjectDrill(last.subjectId, last.fallbackQuestionId, last.buttonKey);
  }, [startSubjectDrill]);

  return { startSubjectDrill, retryDrill, drillingKey, drillError };
}
