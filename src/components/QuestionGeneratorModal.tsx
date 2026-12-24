"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { FilePlus2, Loader2, X } from "lucide-react";
import { useAppFeedback } from "@/components/AppShell";
import { springs, tapScale } from "@/lib/motion";
import { useStudyStore } from "@/lib/store";
import { spjiBarSubjects } from "@/lib/syllabus/ph-subjects";
import type {
  ExamMode,
  ExamQuestion,
  QuestionDifficulty,
  SpjiSubjectId,
} from "@/types/exam";

export interface QuestionGeneratorModalProps {
  open: boolean;
  onClose: () => void;
  defaultSubjectId?: SpjiSubjectId;
}

const DIFFICULTIES: { id: QuestionDifficulty; label: string }[] = [
  { id: "1L_FOUNDATION", label: "1L Foundation" },
  { id: "BAR_STANDARD", label: "Bar Standard" },
  { id: "CURVEBALL", label: "Curveball" },
];

const MODES: { id: ExamMode; label: string }[] = [
  { id: "SC_BAR", label: "SC Bar" },
  { id: "LAW_SCHOOL", label: "Law School" },
];

export function QuestionGeneratorModal({
  open,
  onClose,
  defaultSubjectId = "civil",
}: QuestionGeneratorModalProps) {
  const router = useRouter();
  const { notify } = useAppFeedback();
  const profile = useStudyStore((s) => s.profile);
  const addCustomQuestion = useStudyStore((s) => s.addCustomQuestion);

  const [subjectId, setSubjectId] = useState<SpjiSubjectId>(defaultSubjectId);
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] =
    useState<QuestionDifficulty>("BAR_STANDARD");
  const [mode, setMode] = useState<ExamMode>("SC_BAR");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSubjectId(defaultSubjectId);
      setError(null);
    }
  }, [open, defaultSubjectId]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !loading) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, loading, onClose]);

  const activeSubject = useMemo(
    () => spjiBarSubjects.find((s) => s.id === subjectId) ?? spjiBarSubjects[2],
    [subjectId]
  );

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/exam/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spjiSubjectId: subjectId,
          topic: topic.trim(),
          difficulty,
          mode,
          timerMinutes: profile.timerMinutes,
        }),
      });

      if (!response.ok) {
        throw new Error("Could not generate Bar problem. Please try again.");
      }

      const question = (await response.json()) as ExamQuestion;
      if (!question?.id || !question?.factPattern) {
        throw new Error("Generated Bar problem was incomplete.");
      }

      addCustomQuestion(question);
      notify("Bar problem ready — opening Exam Room");
      onClose();
      router.push(`/exam/${question.id}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to generate Bar problem right now."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="question-generator-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => !loading && onClose()}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={springs.snappy}
            className="apple-card relative z-10 max-h-[90dvh] w-full max-w-lg overflow-y-auto p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-accent-soft text-accent-primary">
                  <FilePlus2 size={18} />
                </span>
                <div className="min-w-0">
                  <h2
                    id="question-generator-title"
                    className="text-[16px] font-semibold tracking-[-0.015em] text-ink"
                  >
                    Generate Bar Problem
                  </h2>
                  <p className="mt-0.5 text-[12.5px] text-ink-secondary">
                    SC Bar (2020–2026) &amp; QuAMTO-modeled fact pattern for
                    timed ALAC practice.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !loading && onClose()}
                aria-label="Close"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-muted transition hover:bg-subtle hover:text-ink"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleGenerate} className="mt-5 space-y-4">
              {/* SPJI Subject */}
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                  SPJI Bar Subject
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {spjiBarSubjects.map((s) => {
                    const active = s.id === subjectId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSubjectId(s.id)}
                        className={`min-h-[44px] rounded-[10px] border px-2.5 py-2 text-left text-[12.5px] font-medium transition sm:min-h-[38px] ${
                          active
                            ? "border-accent-primary bg-accent-soft text-accent-primary"
                            : "border-border-default bg-subtle text-ink-secondary hover:border-border-strong hover:text-ink"
                        }`}
                      >
                        <span className="block truncate">{s.shortTitle}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Topic Focus */}
              <div>
                <label
                  htmlFor="bar-problem-topic"
                  className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted"
                >
                  Topic / Doctrine Focus (Optional)
                </label>
                <input
                  id="bar-problem-topic"
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder={`e.g., ${activeSubject.subAreas[0] ?? activeSubject.topicHint}`}
                  className="mt-1.5 h-11 w-full rounded-[10px] border border-border-default bg-subtle px-3 text-base text-ink placeholder:text-ink-muted focus:border-accent-primary focus:outline-none sm:h-10 sm:text-[13.5px]"
                />
                <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
                  {activeSubject.subAreas.slice(0, 4).map((area) => (
                    <button
                      key={area}
                      type="button"
                      onClick={() => setTopic(area)}
                      className="shrink-0 rounded-full border border-border-default bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition hover:border-border-strong hover:text-ink"
                    >
                      {area}
                    </button>
                  ))}
                </div>
              </div>

              {/* Difficulty & Mode */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                    Difficulty
                  </span>
                  <div className="apple-segmented mt-1.5 grid grid-cols-3 gap-0.5 p-0.5">
                    {DIFFICULTIES.map((item) => {
                      const active = difficulty === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setDifficulty(item.id)}
                          className={`relative min-h-[40px] rounded-[7px] px-1.5 text-[11.5px] transition sm:min-h-[32px] ${
                            active
                              ? "font-semibold text-ink"
                              : "font-medium text-ink-muted hover:text-ink"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="question-difficulty-pill"
                              transition={springs.snappy}
                              className="apple-segmented-thumb absolute inset-0"
                            />
                          )}
                          <span className="relative z-10">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                    Track
                  </span>
                  <div className="apple-segmented mt-1.5 grid grid-cols-2 gap-0.5 p-0.5">
                    {MODES.map((item) => {
                      const active = mode === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setMode(item.id)}
                          className={`relative min-h-[40px] rounded-[7px] px-2 text-[12px] transition sm:min-h-[32px] ${
                            active
                              ? "font-semibold text-ink"
                              : "font-medium text-ink-muted hover:text-ink"
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="question-mode-pill"
                              transition={springs.snappy}
                              className="apple-segmented-thumb absolute inset-0"
                            />
                          )}
                          <span className="relative z-10">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {error && (
                <p className="rounded-[10px] border border-[var(--status-alert)]/30 bg-[var(--status-alert-bg)] px-3 py-2 text-xs text-status-alert">
                  {error}
                </p>
              )}

              <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
                <button
                  type="button"
                  disabled={loading}
                  onClick={onClose}
                  className="apple-btn-secondary inline-flex min-h-[44px] w-full items-center justify-center px-4 text-[13px] font-medium sm:h-10 sm:min-h-0 sm:w-auto"
                >
                  Cancel
                </button>
                <motion.button
                  type="submit"
                  disabled={loading}
                  whileTap={tapScale}
                  transition={springs.snappy}
                  className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-5 text-[13px] font-semibold disabled:opacity-60 sm:h-10 sm:min-h-0 sm:w-auto"
                >
                  {loading ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Drafting Bar Problem…
                    </>
                  ) : (
                    <>
                      <FilePlus2 size={14} />
                      Generate Question
                    </>
                  )}
                </motion.button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
