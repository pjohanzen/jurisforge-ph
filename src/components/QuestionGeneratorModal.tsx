"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FilePlus2, Loader2 } from "lucide-react";
import { useAppFeedback } from "@/components/AppShell";
import { useUpgrade } from "@/components/billing/UpgradeProvider";
import { useSession } from "@/components/session/SessionProvider";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { Segmented } from "@/components/ui/Segmented";
import { TextField } from "@/components/ui/TextField";
import { ApiError, api } from "@/lib/api/client";
import { useStudyStore } from "@/lib/store";
import { spjiBarSubjects } from "@/lib/syllabus/ph-subjects";
import type {
  ExamMode,
  QuestionDifficulty,
  SpjiSubjectId,
} from "@/lib/types/domain";

export interface QuestionGeneratorModalProps {
  open: boolean;
  onClose: () => void;
  defaultSubjectId?: SpjiSubjectId;
}

const DIFFICULTIES: { value: QuestionDifficulty; label: string }[] = [
  { value: "1L_FOUNDATION", label: "1L Foundation" },
  { value: "BAR_STANDARD", label: "Bar Standard" },
  { value: "CURVEBALL", label: "Curveball" },
];

const MODES: { value: ExamMode; label: string }[] = [
  { value: "SC_BAR", label: "SC Bar" },
  { value: "LAW_SCHOOL", label: "Law School" },
];

export function QuestionGeneratorModal({
  open,
  onClose,
  defaultSubjectId = "civil",
}: QuestionGeneratorModalProps) {
  const router = useRouter();
  const { notify } = useAppFeedback();
  const { setUsage } = useSession();
  const { openUpgrade } = useUpgrade();
  const profile = useStudyStore((s) => s.profile);
  const addCustomQuestion = useStudyStore((s) => s.addCustomQuestion);

  const [subjectId, setSubjectId] = useState<SpjiSubjectId>(defaultSubjectId);
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] =
    useState<QuestionDifficulty>("BAR_STANDARD");
  const [mode, setMode] = useState<ExamMode>(profile.defaultMode ?? "SC_BAR");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const prevOpenRef = useRef(false);

  useEffect(() => {
    if (open && !prevOpenRef.current) {
      setSubjectId(defaultSubjectId);
      setMode(profile.defaultMode ?? "SC_BAR");
      setError(null);
    }
    prevOpenRef.current = open;
  }, [open, defaultSubjectId, profile.defaultMode]);

  const activeSubject = useMemo(
    () => spjiBarSubjects.find((s) => s.id === subjectId) ?? spjiBarSubjects[2],
    [subjectId]
  );

  async function submitGenerate() {
    if (loading) return;
    setLoading(true);
    setError(null);

    try {
      const response = await api.generateQuestion({
        spjiSubjectId: subjectId,
        topic: topic.trim(),
        difficulty,
        mode,
        timerMinutes: profile.timerMinutes,
      });

      setUsage(response.usage);
      addCustomQuestion(response.question);
      notify("Practice problem created. Opening Exam Room.");
      onClose();
      router.push(`/exam/${response.question.id}`);
    } catch (cause) {
      const apiErr =
        cause instanceof ApiError
          ? cause
          : new ApiError({
              code: "internal",
              message:
                "Could not generate a practice problem right now. Please try again.",
              status: 0,
              retryable: true,
            });
      setError(apiErr);
      if (apiErr.code === "quota_exceeded") {
        openUpgrade(apiErr);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitGenerate();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      busy={loading}
      icon={<FilePlus2 size={18} aria-hidden="true" />}
      title="Generate practice problem"
      description="An AI-written practice problem in the style of the Bar."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset disabled={loading} className="disabled:opacity-60">
          <legend className="text-[13px] font-medium text-ink">
            SPJI Bar subject
          </legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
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
        </fieldset>

        <div>
          <TextField
            label="Topic or doctrine focus (optional)"
            value={topic}
            disabled={loading}
            onChange={(e) => {
              setTopic(e.target.value);
              if (error) setError(null);
            }}
            placeholder={`e.g., ${activeSubject.subAreas[0] ?? activeSubject.topicHint}`}
          />
          <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
            {activeSubject.subAreas.slice(0, 4).map((area) => (
              <button
                key={area}
                type="button"
                disabled={loading}
                onClick={() => {
                  setTopic(area);
                  if (error) setError(null);
                }}
                className="shrink-0 rounded-full border border-border-default bg-surface px-2.5 py-1 text-[11px] font-medium text-ink-secondary transition hover:border-border-strong hover:text-ink disabled:opacity-60"
              >
                {area}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Segmented
            legend="Difficulty"
            name="generator-difficulty"
            value={difficulty}
            options={DIFFICULTIES}
            onChange={setDifficulty}
            disabled={loading}
          />
          <Segmented
            legend="Track"
            name="generator-mode"
            value={mode}
            options={MODES}
            onChange={setMode}
            disabled={loading}
          />
        </div>

        {error && (
          <Notice
            tone="error"
            onRetry={error.retryable ? () => void submitGenerate() : undefined}
            retrying={loading}
          >
            {error.message}
          </Notice>
        )}

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="apple-btn-secondary inline-flex min-h-[44px] w-full items-center justify-center px-4 text-[13px] font-medium disabled:opacity-60 sm:h-10 sm:min-h-0 sm:w-auto"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-5 text-[13px] font-semibold disabled:opacity-60 sm:h-10 sm:min-h-0 sm:w-auto"
          >
            {loading ? (
              <>
                <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                Drafting problem…
              </>
            ) : (
              <>
                <FilePlus2 size={14} aria-hidden="true" />
                Generate practice problem
              </>
            )}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
