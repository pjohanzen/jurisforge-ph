"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  MessageSquareText,
  X,
  XCircle,
} from "lucide-react";
import { QUICK_RECIT_POOL } from "@/data/quick-recit";
import { springs } from "@/lib/motion";
import { CodalCat, type MascotState } from "./CodalCat";
import { useMascot } from "./MascotProvider";

export interface SelectedAlacPillar {
  key: "categorical_answer" | "legal_basis" | "application" | "conclusion";
  label: string;
  shortLabel: string;
  score: number;
  max: number;
  pct: number;
  advice: string;
  recommendedQuestionId: string;
}

interface AlacMascotCoachProps {
  selectedPillar: SelectedAlacPillar;
  isWeakest: boolean;
  projectedGwa: number | null;
}

const PET_TIPS_BY_PILLAR: Record<SelectedAlacPillar["key"], string[]> = {
  categorical_answer: [
    "Sentence one must be an unmistakable 'Yes.' or 'No.' Never hedge in the opening line.",
    "Mirror the exact call of the question before explaining the legal basis.",
  ],
  legal_basis: [
    "Cite the controlling codal article or settled doctrine and list its exact requisites.",
    "Distinguish the general rule from the exception cleanly in one tight paragraph.",
  ],
  application: [
    "Every material fact in the prompt is a clue. Map each one explicitly to a legal element.",
    "Use 'Here,' to bridge the rule straight into the specific actors and dates in the prompt.",
  ],
  conclusion: [
    "Close in one crisp sentence stating the legal consequence or remedy matching your opening.",
    "Check that your final sentence never contradicts your opening 'Yes' or 'No'.",
  ],
};

const PET_BADGES = ["+1 Atty. Energy", "+1 Codal Recall", "Bar Momentum +1"];

export function AlacMascotCoach({
  selectedPillar,
  isWeakest,
  projectedGwa,
}: AlacMascotCoachProps) {
  const { showCompanion, hydrated, setInlineVisible, addEnergy } = useMascot();
  const coachContainerRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<"coaching" | "recit">("coaching");
  const [hopTrigger, setHopTrigger] = useState(0);
  const [petTipIndex, setPetTipIndex] = useState<number | null>(null);
  const [petBadge, setPetBadge] = useState<string | null>(null);
  const [petCount, setPetCount] = useState(0);

  // Quick Recit session state
  const [recitIndex, setRecitIndex] = useState(0);
  const [chosenAnswer, setChosenAnswer] = useState<"YES" | "NO" | null>(null);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionTotal, setSessionTotal] = useState(0);

  // Reset pet tip override whenever the user selects a different ALAC pillar
  useEffect(() => {
    setPetTipIndex(null);
  }, [selectedPillar.key]);

  const showCat = !hydrated || showCompanion;

  // Coordinate with global CodalCatCompanion so two cats never appear simultaneously
  useEffect(() => {
    const el = coachContainerRef.current;
    if (!el || !showCat) {
      setInlineVisible("alac-coach", false);
      return;
    }
    if (typeof IntersectionObserver === "undefined") {
      setInlineVisible("alac-coach", true);
      return () => setInlineVisible("alac-coach", false);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        const isVisible = entries.some((entry) => entry.isIntersecting);
        setInlineVisible("alac-coach", isVisible);
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      setInlineVisible("alac-coach", false);
    };
  }, [showCat, setInlineVisible]);

  const currentRecit = QUICK_RECIT_POOL[recitIndex % QUICK_RECIT_POOL.length];
  const isRecitCorrect =
    chosenAnswer !== null && chosenAnswer === currentRecit.answer;

  const coachingPose: MascotState = useMemo(() => {
    if (isWeakest || selectedPillar.pct < 75) return "analyzing";
    if (selectedPillar.pct >= 85) return "passed";
    return "idle";
  }, [isWeakest, selectedPillar.pct]);

  const coachingCopy = useMemo(() => {
    if (petTipIndex !== null) {
      const pool = PET_TIPS_BY_PILLAR[selectedPillar.key];
      return pool[petTipIndex % pool.length];
    }
    if (isWeakest || selectedPillar.pct < 75) {
      const gap = Math.max(1, 75 - selectedPillar.pct);
      return `We're ${gap}% shy of 75% on ${selectedPillar.shortLabel}. ${selectedPillar.advice}`;
    }
    if (selectedPillar.pct >= 85) {
      return `${selectedPillar.shortLabel} is Bar-ready at ${selectedPillar.pct}% (${selectedPillar.score.toFixed(1)}/${selectedPillar.max}). Keep locking this standard in${(projectedGwa ?? 0) < 75 ? " while we lift your weaker pillars." : "."}`;
    }
    return selectedPillar.advice;
  }, [petTipIndex, isWeakest, selectedPillar, projectedGwa]);

  function handlePetCat() {
    setHopTrigger((n) => n + 1);
    addEnergy(1, true);
    const nextCount = petCount + 1;
    setPetCount(nextCount);
    setPetTipIndex((prev) => (prev === null ? 0 : prev + 1));
    const badge = PET_BADGES[(nextCount - 1) % PET_BADGES.length];
    setPetBadge(badge);
    window.setTimeout(() => {
      setPetBadge((curr) => (curr === badge ? null : curr));
    }, 1500);
  }

  function handleStartRecit() {
    setChosenAnswer(null);
    setMode("recit");
  }

  function handleAnswerRecit(choice: "YES" | "NO") {
    if (chosenAnswer !== null) return;
    setChosenAnswer(choice);
    setSessionTotal((t) => t + 1);
    if (choice === currentRecit.answer) {
      setSessionCorrect((c) => c + 1);
      addEnergy(2, false);
    }
    setHopTrigger((n) => n + 1);
  }

  function handleNextRecit() {
    setChosenAnswer(null);
    setRecitIndex((i) => (i + 1) % QUICK_RECIT_POOL.length);
  }

  function handleCloseRecit() {
    setChosenAnswer(null);
    setMode("coaching");
  }

  const recitPose: MascotState =
    chosenAnswer === null
      ? "analyzing"
      : isRecitCorrect
      ? "passed"
      : "analyzing";

  return (
    <div
      ref={coachContainerRef}
      className="mt-5 rounded-[12px] border border-border-default bg-subtle p-4"
    >
      <AnimatePresence mode="wait">
        {mode === "coaching" ? (
          <motion.div
            key={`coaching-${selectedPillar.key}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={springs.snappy}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                Focused Coaching &middot; {selectedPillar.shortLabel}
              </span>
              <span className="font-mono-tabular text-[11px] font-semibold text-ink-secondary">
                {selectedPillar.pct}%
              </span>
            </div>

            <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:items-start">
              {showCat && (
                <div className="relative shrink-0">
                  <AnimatePresence>
                    {petBadge && (
                      <motion.span
                        initial={{ opacity: 0, y: 6, scale: 0.92 }}
                        animate={{ opacity: 1, y: -6, scale: 1 }}
                        exit={{ opacity: 0, y: -12 }}
                        transition={springs.snappy}
                        className="pointer-events-none absolute -top-3 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full border border-border-strong bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-accent-primary shadow-sm"
                      >
                        {petBadge}
                      </motion.span>
                    )}
                  </AnimatePresence>
                  <CodalCat
                    state={coachingPose}
                    size={96}
                    sizeClassName="h-[68px] w-[68px] sm:h-[84px] sm:w-[84px] lg:h-[96px] lg:w-[96px]"
                    interactive
                    onClick={handlePetCat}
                    hopTrigger={hopTrigger}
                    ariaLabel={`Codal Cat coaching ${selectedPillar.shortLabel}. Click for a Bar tip`}
                  />
                </div>
              )}

              <div className="min-w-0 flex-1 text-center sm:text-left">
                <p className="text-[14px] leading-relaxed text-ink sm:text-[12.5px]">
                  {coachingCopy}
                </p>
                {showCat && (
                  <p className="mt-1.5 text-[11.5px] text-ink-muted sm:text-[11px]">
                    Tap Codal Cat for another {selectedPillar.shortLabel} tip
                  </p>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
              <Link
                href={`/exam/${selectedPillar.recommendedQuestionId}`}
                className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3 text-[12.5px] font-semibold sm:h-9 sm:min-h-0 sm:flex-1 sm:text-[12px]"
              >
                Drill {selectedPillar.shortLabel}
                <ArrowRight size={13} />
              </Link>
              <button
                type="button"
                onClick={handleStartRecit}
                className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3 text-[12.5px] font-semibold text-ink sm:h-9 sm:min-h-0 sm:text-[12px]"
              >
                <MessageSquareText size={13} className="text-accent-primary" />
                Quick Recit
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key={`recit-${currentRecit.id}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={springs.snappy}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-accent-primary">
                  Quick Recit · 30s
                </span>
                <span className="text-[11px] font-medium text-ink-muted">
                  {currentRecit.subject}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {sessionTotal > 0 && (
                  <span className="font-mono-tabular text-[11px] font-semibold text-ink-secondary">
                    {sessionCorrect}/{sessionTotal} today
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleCloseRecit}
                  aria-label="Close Quick Recit"
                  className="rounded-[6px] p-1 text-ink-muted transition hover:bg-surface hover:text-ink"
                >
                  <X size={13} />
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:items-start">
              {showCat && (
                <div className="shrink-0">
                  <CodalCat
                    state={recitPose}
                    size={92}
                    sizeClassName="h-[64px] w-[64px] sm:h-[80px] sm:w-[80px] lg:h-[92px] lg:w-[92px]"
                    autoLateNight={false}
                    hopTrigger={hopTrigger}
                    ariaLabel={`Codal Cat Quick Recit (${recitPose})`}
                  />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="serif text-[13.5px] leading-relaxed text-ink">
                  {currentRecit.prompt}
                </p>

                {chosenAnswer === null ? (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleAnswerRecit("YES")}
                      className="apple-btn-secondary flex min-h-[44px] items-center justify-center text-sm font-semibold text-ink hover:border-accent-primary hover:text-accent-primary sm:h-9 sm:min-h-0 sm:text-xs"
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAnswerRecit("NO")}
                      className="apple-btn-secondary flex min-h-[44px] items-center justify-center text-sm font-semibold text-ink hover:border-accent-primary hover:text-accent-primary sm:h-9 sm:min-h-0 sm:text-xs"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isRecitCorrect
                            ? "bg-[var(--status-pass-bg)] text-status-pass"
                            : "bg-[var(--status-alert-bg)] text-status-alert"
                        }`}
                      >
                        {isRecitCorrect ? (
                          <>
                            <CheckCircle2 size={12} /> Correct ({currentRecit.answer})
                          </>
                        ) : (
                          <>
                            <XCircle size={12} /> Bar trap: the answer is{" "}
                            {currentRecit.answer}
                          </>
                        )}
                      </span>
                      <span className="font-mono text-[10.5px] font-semibold text-accent-primary">
                        {currentRecit.legalBasis}
                      </span>
                    </div>

                    <p className="text-[12px] leading-relaxed text-ink-secondary">
                      {currentRecit.explanation}
                    </p>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleNextRecit}
                        className="apple-btn-primary inline-flex h-8 flex-1 items-center justify-center gap-1.5 px-3 text-xs font-semibold"
                      >
                        Next Recit <ArrowRight size={12} />
                      </button>
                      <button
                        type="button"
                        onClick={handleCloseRecit}
                        className="apple-btn-secondary inline-flex h-8 items-center justify-center px-3 text-xs font-medium text-ink"
                      >
                        Done
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
