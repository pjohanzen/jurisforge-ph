"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError, api } from "@/lib/api/client";
import type { SpjiSubjectId } from "@/lib/types/domain";

/**
 * Resolves and launches a real SC Bar question for a given SPJI subject via `api.questions`.
 * Falls back to the bundled original practice problem only when the SC Bar corpus has no
 * questions for that subject.
 */
export function useScBarDrill(prefetchSubjectId?: SpjiSubjectId) {
  const router = useRouter();
  const [drillingKey, setDrillingKey] = useState<string | null>(null);
  const [drillError, setDrillError] = useState<ApiError | null>(null);
  const [prefetchedIds, setPrefetchedIds] = useState<
    Partial<Record<SpjiSubjectId, string>>
  >({});

  const busyRef = useRef(false);
  const lastArgsRef = useRef<{
    subjectId: SpjiSubjectId;
    fallbackQuestionId: string;
    buttonKey: string;
  } | null>(null);

  useEffect(() => {
    if (!prefetchSubjectId) return;
    if (prefetchedIds[prefetchSubjectId]) return;
    const controller = new AbortController();
    api
      .questions(
        {
          subject: prefetchSubjectId,
          source: "SC_BAR",
          limit: 1,
        },
        controller.signal
      )
      .then((res) => {
        const first = res.questions[0];
        if (first) {
          setPrefetchedIds((prev) => ({
            ...prev,
            [prefetchSubjectId]: first.id,
          }));
        }
      })
      .catch(() => {
        // Silent prefetch failure; explicit click will surface any real error.
      });
    return () => controller.abort();
  }, [prefetchSubjectId, prefetchedIds]);

  const startSubjectDrill = useCallback(
    async (
      subjectId: SpjiSubjectId,
      fallbackQuestionId: string,
      buttonKey = `drill:${subjectId}`
    ) => {
      if (busyRef.current) return;

      const cachedId = prefetchedIds[subjectId];
      if (cachedId) {
        router.push(`/exam/${cachedId}`);
        return;
      }

      busyRef.current = true;
      lastArgsRef.current = { subjectId, fallbackQuestionId, buttonKey };
      setDrillingKey(buttonKey);
      setDrillError(null);

      try {
        const res = await api.questions({
          subject: subjectId,
          source: "SC_BAR",
          limit: 1,
        });
        const realQuestion = res.questions[0];
        if (realQuestion) {
          setPrefetchedIds((prev) => ({
            ...prev,
            [subjectId]: realQuestion.id,
          }));
          router.push(`/exam/${realQuestion.id}`);
        } else {
          router.push(`/exam/${fallbackQuestionId}`);
        }
      } catch (cause) {
        const apiErr =
          cause instanceof ApiError
            ? cause
            : new ApiError({
                code: "internal",
                message:
                  "Could not open a past Bar question right now. Please try again.",
                status: 0,
                retryable: true,
              });
        setDrillError(apiErr);
      } finally {
        busyRef.current = false;
        setDrillingKey(null);
      }
    },
    [prefetchedIds, router]
  );

  const retryDrill = useCallback(() => {
    const last = lastArgsRef.current;
    if (!last) return;
    void startSubjectDrill(
      last.subjectId,
      last.fallbackQuestionId,
      last.buttonKey
    );
  }, [startSubjectDrill]);

  const clearDrillError = useCallback(() => setDrillError(null), []);

  return {
    startSubjectDrill,
    retryDrill,
    drillingKey,
    drillError,
    clearDrillError,
    prefetchedQuestionId: prefetchSubjectId
      ? prefetchedIds[prefetchSubjectId] ?? null
      : null,
  };
}
