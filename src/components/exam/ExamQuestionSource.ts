"use client";

import { useEffect, useMemo, useState } from "react";
import { ApiError, api } from "@/lib/api/client";
import { useStudyStore } from "@/lib/store";
import { getQuestionsBySpjiSubject, sampleQuestions } from "@/lib/syllabus/ph-subjects";
import type { ExamQuestion } from "@/lib/types/domain";

export type ExamQuestionState =
  | { status: "loading"; question?: undefined; error?: undefined }
  | { status: "not_found"; question?: undefined; error?: undefined }
  | { status: "ready"; question: ExamQuestion; error?: undefined }
  | { status: "error"; question?: undefined; error: ApiError };

const toApiError = (cause: unknown) =>
  cause instanceof ApiError
    ? cause
    : new ApiError({
        code: "internal",
        message: "We couldn't load this question.",
        status: 0,
        retryable: true,
      });

/**
 * The question with exactly this id: from the store or bundled bank, else from the API.
 * Never a substitute. An undefined id stays "loading".
 */
export function useExamQuestion(id: string | undefined): ExamQuestionState & { retry: () => void } {
  const hasHydrated = useStudyStore((s) => s.hasHydrated);
  const local = useStudyStore((s) => (id ? s.resolveQuestion(id) : undefined));
  const [fetched, setFetched] = useState<{ id: string; state: ExamQuestionState } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const needsFetch = Boolean(id) && hasHydrated && !local;

  useEffect(() => {
    if (!id || !needsFetch) return;
    let cancelled = false;
    setFetched(null);
    api.question(id).then(
      ({ question }) => {
        if (!cancelled) setFetched({ id, state: { status: "ready", question } });
      },
      (cause: unknown) => {
        if (cancelled) return;
        const error = toApiError(cause);
        const missing = error.code === "not_found" || error.code === "invalid_request";
        setFetched({ id, state: missing ? { status: "not_found" } : { status: "error", error } });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [id, needsFetch, attempt]);

  const retry = () => setAttempt((n) => n + 1);
  // Once fetched, keep it: saving it to the store later must not swap the object under the student.
  if (hasHydrated && fetched && fetched.id === id && fetched.state.status === "ready") {
    return { ...fetched.state, retry };
  }
  if (!hasHydrated) return { status: "loading", retry };
  if (local) return { status: "ready", question: local, retry };
  if (fetched && fetched.id === id) return { ...fetched.state, retry };
  return { status: "loading", retry };
}

/** The questions that sit beside this one, in paper order, for previous and next. */
export function useExamSiblings(question: ExamQuestion | undefined): { id: string }[] {
  const customQuestions = useStudyStore((s) => s.customQuestions);
  const [corpus, setCorpus] = useState<{ key: string; ids: { id: string }[] } | null>(null);

  const bundled = useMemo(
    () => (question ? sampleQuestions.some((q) => q.id === question.id) : false),
    [question]
  );
  const fromCorpus = Boolean(question && !bundled && question.sourceType !== "PRACTICE_LAB");
  const subject = question?.spjiSubjectId;
  const source = question?.sourceType;
  const year = question?.barYear;
  const corpusKey = fromCorpus ? `${source}:${subject}:${year ?? ""}` : "";

  useEffect(() => {
    if (!corpusKey || !subject) return;
    let cancelled = false;
    api.questions({ subject, source, year, limit: 50 }).then(
      (result) => {
        if (!cancelled) setCorpus({ key: corpusKey, ids: result.questions });
      },
      () => {
        // Without the list there is no previous or next. The question itself still works.
      }
    );
    return () => {
      cancelled = true;
    };
  }, [corpusKey, subject, source, year]);

  return useMemo(() => {
    if (!question) return [];
    const list = fromCorpus
      ? corpus?.key === corpusKey
        ? corpus.ids
        : []
      : getQuestionsBySpjiSubject(question.spjiSubjectId, customQuestions).filter(
          (q) => q.sourceType === "PRACTICE_LAB" || q.id === question.id
        );
    return list.some((q) => q.id === question.id) ? list : [question];
  }, [question, fromCorpus, corpus, corpusKey, customQuestions]);
}

/**
 * Keeps a question in the library so History and averages can name its subject. A question that
 * only a booklet holds still needs this: the averages never look inside booklets.
 */
export function rememberQuestion(question: ExamQuestion): void {
  const store = useStudyStore.getState();
  const known = [...store.customQuestions, ...sampleQuestions].some((q) => q.id === question.id);
  if (!known) store.addCustomQuestion(question);
}
