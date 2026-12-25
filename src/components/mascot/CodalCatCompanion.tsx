"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  CheckCircle2,
  Coffee,
  EyeOff,
  Heart,
  MessageSquareText,
  Moon,
  RotateCcw,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { QUICK_RECIT_POOL } from "@/data/quick-recit";
import { springs } from "@/lib/motion";
import {
  computeAlacSummary,
  collectStudyQuestions,
  computeSpjiGwa,
  useStudyStore,
} from "@/lib/store";
import { useSession } from "@/components/session/SessionProvider";
import { filterAttemptsForAverages } from "@/components/study/study-helpers";
import { CodalCat, type MascotState } from "./CodalCat";
import { useMascot } from "./MascotProvider";

const POSITION_STORAGE_KEY = "jurisforge-mascot-pos-v1";
const MARGIN = 12;

interface StoredPosition {
  rx: number; // 0..1 relative to available width
  ry: number; // 0..1 relative to available height
}

const PET_QUIPS_DAY = [
  "Purring for a 75% Bar average. Keep going, Counsel.",
  "Codal Cat approves your focus. One crisp ALAC at a time.",
  "Paws on the codal. Your recall is getting sharper.",
];

const PET_QUIPS_NIGHT = [
  "Fresh brew for the late-night Bar grind. One more drill, then rest.",
  "Midnight coffee delivered. Keep your categorical openings sharp.",
  "Late night, Counsel. Drink some water too.",
];

export function CodalCatCompanion() {
  const pathname = usePathname() ?? "/";
  const {
    state,
    thought,
    showCompanion,
    isSleeping,
    inlineVisible,
    moodEnergy,
    hydrated,
    isLateNight,
    examMode,
    react,
    clearThought,
    addEnergy,
    setIsSleeping,
    setShowCompanion,
  } = useMascot();

  const attempts = useStudyStore((s) => s.attempts);
  const customQuestions = useStudyStore((s) => s.customQuestions);
  const sprints = useStudyStore((s) => s.sprints);

  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: 1280,
    h: 800,
  });
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [hasCustomPos, setHasCustomPos] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [open, setOpen] = useState(false);
  const [panelView, setPanelView] = useState<"menu" | "recit">("menu");
  const [popoverHeight, setPopoverHeight] = useState(224);
  const [hopTrigger, setHopTrigger] = useState(0);
  const [cueBadge, setCueBadge] = useState<string | null>(null);
  const [examWoken, setExamWoken] = useState(false);

  const { isDemo } = useSession();

  // Popover Quick Recit state
  const [recitIndex, setRecitIndex] = useState(0);
  const [recitChoice, setRecitChoice] = useState<"YES" | "NO" | null>(null);
  const [recitCorrectCount, setRecitCorrectCount] = useState(0);
  const [recitTotalCount, setRecitTotalCount] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);
  const tapTimesRef = useRef<number[]>([]);
  const quipIdxRef = useRef(0);

  const isPublicRoute =
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/reset-password" ||
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname.startsWith("/auth/");

  const isExamRoute =
    examMode ||
    pathname.startsWith("/exam/") ||
    pathname === "/exam" ||
    (pathname.startsWith("/sprint/") && !pathname.endsWith("/review")) ||
    pathname === "/sprint";

  const isBelowMd = viewport.w < 768;
  const catSize = viewport.w < 640 ? 56 : viewport.w < 1024 ? 68 : 80;

  const clampPos = useCallback(
    (x: number, y: number, w: number, h: number, size: number) => {
      const bottomSafe = w < 768 ? 92 : 24;
      const maxX = Math.max(MARGIN, w - size - MARGIN);
      const maxY = Math.max(72, h - size - bottomSafe);
      return {
        x: Math.min(Math.max(MARGIN, x), maxX),
        y: Math.min(Math.max(72, y), maxY),
      };
    },
    []
  );

  // Hydrate viewport & saved normalized ratio position strictly from innerWidth (never scrollWidth)
  useEffect(() => {
    const readViewportAndPos = () => {
      const vw = window.visualViewport?.width ?? window.innerWidth;
      const vh = window.visualViewport?.height ?? window.innerHeight;
      const w = Math.floor(Math.min(window.innerWidth, vw));
      const h = Math.floor(Math.min(window.innerHeight, vh));
      const size = w < 640 ? 56 : w < 1024 ? 68 : 80;
      const bottomSafe = w < 768 ? 92 : 24;
      setViewport({ w, h });

      try {
        const raw = localStorage.getItem(POSITION_STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as Partial<StoredPosition>;
          if (
            typeof saved.rx === "number" &&
            typeof saved.ry === "number" &&
            saved.rx >= 0 &&
            saved.rx <= 1 &&
            saved.ry >= 0 &&
            saved.ry <= 1
          ) {
            const availW = Math.max(1, w - size - MARGIN * 2);
            const availH = Math.max(1, h - size - 72 - bottomSafe);
            setPos(
              clampPos(
                MARGIN + saved.rx * availW,
                72 + saved.ry * availH,
                w,
                h,
                size
              )
            );
            setHasCustomPos(true);
            return;
          }
        }
      } catch {
        // Ignore malformed or legacy storage
      }

      setPos(clampPos(w - size - MARGIN, h - size - bottomSafe, w, h, size));
      setHasCustomPos(false);
    };

    readViewportAndPos();
    window.addEventListener("resize", readViewportAndPos);
    window.addEventListener("orientationchange", readViewportAndPos);
    window.visualViewport?.addEventListener("resize", readViewportAndPos);
    return () => {
      window.removeEventListener("resize", readViewportAndPos);
      window.removeEventListener("orientationchange", readViewportAndPos);
      window.visualViewport?.removeEventListener("resize", readViewportAndPos);
    };
  }, [clampPos]);

  // Reset popover & exam wake on route changes
  useEffect(() => {
    setOpen(false);
    setPanelView("menu");
    setRecitChoice(null);
    setExamWoken(false);
  }, [pathname]);

  // Close popover on outside pointerdown or Escape (checking both cat container and portaled popover)
  useEffect(() => {
    if (!open) return;
    function onOutsidePointerDown(e: PointerEvent) {
      const target = e.target as Node;
      const inContainer = containerRef.current?.contains(target) ?? false;
      const inPopover = popoverRef.current?.contains(target) ?? false;
      if (!inContainer && !inPopover) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onOutsidePointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onOutsidePointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Measure live portaled popover height for accurate vertical flip & viewport clamping
  useEffect(() => {
    if (!open) return;
    const measure = () => {
      const el = popoverRef.current;
      if (!el) return;
      const h = Math.ceil(el.getBoundingClientRect().height);
      if (h > 0) setPopoverHeight(h);
    };
    measure();
    const rafId = window.requestAnimationFrame(measure);
    if (typeof ResizeObserver === "undefined" || !popoverRef.current) {
      return () => window.cancelAnimationFrame(rafId);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(popoverRef.current);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [open, panelView, recitChoice, viewport.w, viewport.h]);

  // The same essays the Overview and Progress pages count.
  const counted = useMemo(
    () => filterAttemptsForAverages(attempts, isDemo).filter((a) => a.evaluation),
    [attempts, isDemo]
  );
  const alac = useMemo(() => computeAlacSummary(counted), [counted]);
  const gwaQuestions = useMemo(
    () => collectStudyQuestions(customQuestions, sprints),
    [customQuestions, sprints]
  );
  const gwa = useMemo(
    () => computeSpjiGwa(counted, gwaQuestions),
    [counted, gwaQuestions]
  );

  const pageNote = useMemo(() => {
    if (isExamRoute) {
      return "Exam timer is active. Lead with a categorical Yes or No, cite the rule, and map every material fact.";
    }
    if (counted.length === 0) {
      return "Finish one graded essay and I can tell you which part of your ALAC to work on.";
    }
    if (pathname.startsWith("/subjects")) {
      return `Remedial Law & Ethics holds 25% of the SPJI Bar GWA, with Civil & Commercial-Tax at 20% each. Priority subject: ${gwa.prioritySubject.shortTitle}.`;
    }
    if (pathname.startsWith("/practice-lab")) {
      return "Use Test Mode on Doctrines for blind recall, then press Space / 1 / 2 / 3 in Flashcards to drill rapidly.";
    }
    if (pathname.startsWith("/progress")) {
      if (gwa.isPassing) {
        return `Projected GWA is ${gwa.projectedGwa.toFixed(1)}% (passing). Lifting ${alac.weakestPillar.label} locks in an even wider Bar margin.`;
      }
      const gap = Math.max(0.5, 75 - gwa.projectedGwa).toFixed(1);
      return `You're ${gap}% away from the 75% Bar line. Fastest gain: drill ${gwa.prioritySubject.shortTitle} (${gwa.prioritySubject.weight}%) and strengthen ${alac.weakestPillar.label}.`;
    }
    if (pathname.startsWith("/history")) {
      return "Re-drilling any essay below 7.5/10 right after reading its ALAC X-Ray turns missed facts into permanent recall.";
    }
    if (pathname.startsWith("/review/") || pathname.endsWith("/review")) {
      return "Check every missed material fact below, then run a quick rewrite to push your score past 75%.";
    }
    return `Weakest ALAC pillar: ${alac.weakestPillar.label}. ${alac.weakestPillar.advice}`;
  }, [isExamRoute, pathname, counted.length, gwa, alac]);

  const currentRecit = QUICK_RECIT_POOL[recitIndex % QUICK_RECIT_POOL.length];
  const isRecitCorrect =
    recitChoice !== null && recitChoice === currentRecit.answer;

  // Yield automatically if disabled, unhydrated, inline cat visible, on public pages, or during timed exams
  if (
    !hydrated ||
    !showCompanion ||
    inlineVisible ||
    !pos ||
    isPublicRoute ||
    isExamRoute
  ) {
    return null;
  }

  const effectiveTucked = isSleeping || (isExamRoute && !examWoken);

  function triggerCue(label: string) {
    setCueBadge(label);
    window.setTimeout(() => {
      setCueBadge((curr) => (curr === label ? null : curr));
    }, 1500);
  }

  function handlePetOrCoffee() {
    setHopTrigger((n) => n + 1);
    addEnergy(1, true);
    const pool = isLateNight ? PET_QUIPS_NIGHT : PET_QUIPS_DAY;
    const quip = pool[quipIdxRef.current % pool.length];
    quipIdxRef.current += 1;
    triggerCue(isLateNight ? "Coffee +1" : "Purr +1");
    react("passed", quip, 3600);
  }

  function handleResetSpot() {
    try {
      localStorage.removeItem(POSITION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setPos(
      clampPos(
        viewport.w - catSize - 24,
        viewport.h - catSize - 24,
        viewport.w,
        viewport.h,
        catSize
      )
    );
    setHasCustomPos(false);
    triggerCue("Spot reset");
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (!pos) return;
    e.stopPropagation();
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pos.x,
      originY: pos.y,
      moved: false,
    };
    // Capture now, not after the first move: a quick mouse drag leaves the cat before a move reaches it.
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 8) {
      drag.moved = true;
      setDragging(true);
      setOpen(false);
    }
    if (drag.moved) {
      const next = clampPos(
        drag.originX + dx,
        drag.originY + dy,
        viewport.w,
        viewport.h,
        catSize
      );
      setPos(next);
    }
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const wasMoved = drag.moved;
    dragRef.current = null;
    setDragging(false);

    if (wasMoved && pos) {
      const bottomSafe = viewport.w < 768 ? 92 : 24;
      const availW = Math.max(1, viewport.w - catSize - MARGIN * 2);
      const availH = Math.max(1, viewport.h - catSize - 72 - bottomSafe);
      const stored: StoredPosition = {
        rx: Math.min(1, Math.max(0, (pos.x - MARGIN) / availW)),
        ry: Math.min(1, Math.max(0, (pos.y - 72) / availH)),
      };
      try {
        localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(stored));
      } catch {
        // Ignore storage errors
      }
      setHasCustomPos(true);
      return;
    }

    // Tap / Click interaction
    if (!isExamRoute) {
      setHopTrigger((n) => n + 1);
      const now = Date.now();
      const recent = [...tapTimesRef.current, now].filter(
        (t) => now - t <= 1400
      );
      if (recent.length >= 3) {
        tapTimesRef.current = [];
        handlePetOrCoffee();
        return;
      }
      tapTimesRef.current = recent;
    }

    setOpen((prev) => !prev);
  }

  function handlePointerCancel(e: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setDragging(false);
  }

  function handleKeyDownTrigger(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!isExamRoute) setHopTrigger((n) => n + 1);
      setOpen((prev) => !prev);
    }
  }

  function handleAnswerRecit(choice: "YES" | "NO") {
    if (recitChoice !== null) return;
    setRecitChoice(choice);
    setRecitTotalCount((c) => c + 1);
    setHopTrigger((n) => n + 1);
    if (choice === currentRecit.answer) {
      setRecitCorrectCount((c) => c + 1);
      addEnergy(2, false);
      triggerCue("+2 Energy");
    }
  }

  // Quiet tucked edge pill (Sleep Mode or Exam Room default)
  if (effectiveTucked) {
    return (
      <div className="pointer-events-none fixed bottom-[84px] right-0 z-40 md:bottom-5">
        <button
          type="button"
          onClick={() => {
            if (isExamRoute) {
              setExamWoken(true);
              setOpen(true);
            } else {
              setIsSleeping(false);
            }
          }}
          aria-label={
            isExamRoute
              ? "Codal Cat is quiet during exams. Open"
              : "Wake Codal Cat"
          }
          className="apple-chrome pointer-events-auto flex items-center gap-2 rounded-l-[12px] border border-r-0 border-border-strong px-3 py-2 text-[11.5px] font-semibold text-ink-secondary shadow-md transition hover:bg-surface hover:text-ink"
        >
          <Moon size={12} className="text-accent-primary" />
          <span>{isExamRoute ? "Exam Focus" : "Wake Codal Cat"}</span>
        </button>
      </div>
    );
  }

  const effectiveCatState: MascotState =
    open && panelView === "recit"
      ? recitChoice === null
        ? "analyzing"
        : isRecitCorrect
        ? "passed"
        : "analyzing"
      : isExamRoute
      ? "exam-mode"
      : state;

  // Smart viewport-clamped positioning around Codal Cat (unified across mobile, foldable, tablet, desktop)
  const alignRight = pos.x + catSize / 2 > viewport.w / 2;
  const openAboveThought = pos.y > viewport.h * 0.45;
  const popoverWidth = Math.min(
    viewport.w >= 1024 ? 360 : 352,
    Math.max(280, viewport.w - 24)
  );
  const catCenterX = pos.x + catSize / 2;
  const popoverLeft = Math.max(
    12,
    Math.min(catCenterX - popoverWidth / 2, viewport.w - popoverWidth - 12)
  );
  const topBound = 64;
  const bottomBound = viewport.h - (isBelowMd ? 84 : 16);
  const catBottom = pos.y + catSize;
  const canPlaceBelow = catBottom + 10 + popoverHeight <= bottomBound;
  const desiredTop = canPlaceBelow
    ? catBottom + 10
    : pos.y - 10 - popoverHeight;
  const popoverTop = Math.max(
    topBound,
    Math.min(desiredTop, Math.max(topBound, bottomBound - popoverHeight))
  );

  const panelInner =
    panelView === "menu" ? (
      <div>
        <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="whitespace-nowrap rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[10.5px] font-semibold text-accent-primary">
              {isExamRoute
                ? "Exam Focus"
                : isLateNight
                ? "Late-Night"
                : "Codal Cat"}
            </span>
            <span
              title="Daily companion energy"
              className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-subtle px-1.5 py-0.5 font-mono-tabular text-[10.5px] font-semibold text-ink-secondary"
            >
              <Zap size={10} className="text-status-caution" />
              {moodEnergy}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {hasCustomPos && (
              <button
                type="button"
                onClick={handleResetSpot}
                title="Reset perched spot"
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-[6px] px-1.5 py-1 text-[11px] font-medium text-ink-muted transition hover:bg-subtle hover:text-ink"
              >
                <RotateCcw size={11} />
                Reset spot
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close Codal Cat menu"
              className="rounded-[6px] p-1 text-ink-muted transition hover:bg-subtle hover:text-ink"
            >
              <X size={13} />
            </button>
          </div>
        </div>

        <p className="mt-2.5 text-[13px] leading-relaxed text-ink sm:text-sm">
          {pageNote}
        </p>

        {!isExamRoute && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setRecitChoice(null);
                setPanelView("recit");
              }}
              className="apple-btn-primary inline-flex min-h-[40px] items-center justify-center gap-1.5 px-2.5 text-[13px] font-semibold sm:min-h-[42px] sm:text-sm"
            >
              <MessageSquareText size={13} />
              Quick Recit
            </button>
            <button
              type="button"
              onClick={handlePetOrCoffee}
              className="apple-btn-secondary inline-flex min-h-[40px] items-center justify-center gap-1.5 px-2.5 text-[13px] font-semibold text-ink sm:min-h-[42px] sm:text-sm"
            >
              {isLateNight ? (
                <>
                  <Coffee size={13} className="text-status-caution" />
                  Give Coffee
                </>
              ) : (
                <>
                  <Heart size={13} className="text-status-alert" />
                  Pet
                </>
              )}
            </button>
          </div>
        )}

        <div className="mt-3 flex items-center justify-between border-t border-border-default pt-2.5 text-[12px]">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              if (isExamRoute) setExamWoken(false);
              else setIsSleeping(true);
            }}
            className="inline-flex items-center gap-1 font-medium text-ink-secondary transition hover:text-ink"
          >
            <Moon size={12} />
            Tuck Away
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setShowCompanion(false);
            }}
            className="inline-flex items-center gap-1 font-medium text-ink-muted transition hover:text-ink"
          >
            <EyeOff size={12} />
            Hide in Settings
          </button>
        </div>
      </div>
    ) : (
      <div>
        <div className="flex items-center justify-between gap-1.5 text-[11px] sm:text-xs">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="whitespace-nowrap rounded-full bg-accent-soft px-2 py-0.5 font-mono text-[10.5px] font-semibold text-accent-primary">
              Quick Recit · 30s
            </span>
            <span className="truncate font-medium text-ink-muted">
              {currentRecit.subject}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {recitTotalCount > 0 && (
              <span className="font-mono-tabular text-[10.5px] font-semibold text-ink-secondary">
                {recitCorrectCount}/{recitTotalCount}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setPanelView("menu");
                setRecitChoice(null);
              }}
              aria-label="Back to companion menu"
              className="rounded-[6px] p-1 text-ink-muted transition hover:bg-subtle hover:text-ink"
            >
              <X size={13} />
            </button>
          </div>
        </div>

        <p className="serif mt-2.5 text-[13.5px] leading-relaxed text-ink sm:text-[14px]">
          {currentRecit.prompt}
        </p>

        {recitChoice === null ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleAnswerRecit("YES")}
              className="apple-btn-secondary flex min-h-[40px] items-center justify-center text-[13px] font-semibold text-ink hover:border-accent-primary hover:text-accent-primary sm:min-h-[42px] sm:text-sm"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => handleAnswerRecit("NO")}
              className="apple-btn-secondary flex min-h-[40px] items-center justify-center text-[13px] font-semibold text-ink hover:border-accent-primary hover:text-accent-primary sm:min-h-[42px] sm:text-sm"
            >
              No
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  isRecitCorrect
                    ? "bg-[var(--status-pass-bg)] text-status-pass"
                    : "bg-[var(--status-alert-bg)] text-status-alert"
                }`}
              >
                {isRecitCorrect ? (
                  <>
                    <CheckCircle2 size={11} /> Correct ({currentRecit.answer})
                  </>
                ) : (
                  <>
                    <XCircle size={11} /> Bar trap: the answer is {currentRecit.answer}
                  </>
                )}
              </span>
              <span className="font-mono text-[10.5px] font-semibold text-accent-primary">
                {currentRecit.legalBasis}
              </span>
            </div>
            <p className="text-[12.5px] leading-relaxed text-ink-secondary sm:text-[13px]">
              {currentRecit.explanation}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setRecitChoice(null);
                  setRecitIndex((i) => (i + 1) % QUICK_RECIT_POOL.length);
                }}
                className="apple-btn-primary inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 px-3 text-[13px] font-semibold sm:min-h-[42px]"
              >
                Next Recit <ArrowRight size={13} />
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecitChoice(null);
                  setPanelView("menu");
                }}
                className="apple-btn-secondary inline-flex min-h-[40px] items-center justify-center px-3 text-[13px] font-medium text-ink sm:min-h-[42px]"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    );

  const floatingPopoverPortal =
    typeof document !== "undefined"
      ? createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                key="codal-floating-popover"
                ref={popoverRef}
                initial={{
                  opacity: 0,
                  y: canPlaceBelow ? -8 : 8,
                  scale: 0.97,
                }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{
                  opacity: 0,
                  y: canPlaceBelow ? -6 : 6,
                  scale: 0.97,
                }}
                transition={springs.snappy}
                role="dialog"
                aria-label="Codal Cat study companion menu"
                style={{
                  left: popoverLeft,
                  top: popoverTop,
                  width: popoverWidth,
                }}
                className="apple-chrome pointer-events-auto fixed z-[70] max-h-[calc(100dvh-150px)] overflow-y-auto rounded-[16px] border border-border-strong p-3.5 shadow-xl sm:p-4"
              >
                {panelInner}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )
      : null;

  return (
    <>
      {floatingPopoverPortal}
      <div
        ref={containerRef}
        className="pointer-events-none fixed inset-0 z-[71] overflow-hidden"
      >
        <div
          style={{
            transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
            width: catSize,
            height: catSize,
          }}
          className="pointer-events-none absolute left-0 top-0"
        >
          {/* Subtle floating micro-feedback cue (Pet / Coffee / Energy) */}
          {cueBadge && (
            <span className="codal-cue-rise pointer-events-none absolute -top-4 left-1/2 z-20 whitespace-nowrap rounded-full border border-border-strong bg-surface px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-accent-primary shadow-sm">
              {cueBadge}
            </span>
          )}

          {/* Non-blocking 1-line thought bubble */}
          <AnimatePresence>
            {thought && !open && !dragging && !isExamRoute && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.96 }}
                transition={springs.snappy}
                style={{
                  ...(alignRight ? { right: 0 } : { left: 0 }),
                  ...(openAboveThought
                    ? { bottom: catSize + 10 }
                    : { top: catSize + 10 }),
                }}
                className="apple-chrome pointer-events-auto absolute z-10 flex w-max max-w-[min(240px,calc(100vw-2rem))] items-start gap-2 rounded-[12px] border border-border-strong px-3 py-2 text-[12px] font-medium leading-snug text-ink shadow-lg"
              >
                <span className="flex-1">{thought}</span>
                <button
                  type="button"
                  onClick={clearThought}
                  aria-label="Dismiss thought"
                  className="mt-0.5 shrink-0 rounded p-0.5 text-ink-muted hover:text-ink"
                >
                  <X size={11} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Uncropped, Draggable Codal Cat Character (NO circular frame) */}
          <div
            role="button"
            tabIndex={0}
            aria-expanded={open}
            aria-label={`Codal Cat study companion (${effectiveCatState}). Tap to open, drag to move`}
            title={
              isExamRoute
                ? "Codal Cat (Exam Focus)"
                : "Tap Codal Cat for Quick Recit & tips, or drag anywhere"
            }
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onKeyDown={handleKeyDownTrigger}
            style={{ touchAction: "none" }}
            className={`pointer-events-auto relative select-none rounded-xl transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary focus-visible:ring-offset-2 ${
              dragging
                ? "cursor-grabbing scale-105"
                : "cursor-grab hover:scale-105 active:scale-95"
            } drop-shadow-[0_4px_10px_rgba(0,0,0,0.12)] dark:drop-shadow-[0_6px_14px_rgba(0,0,0,0.28)]`}
          >
            <CodalCat
              state={effectiveCatState}
              size={catSize}
              autoLateNight={false}
              animated={!isExamRoute}
              hopTrigger={hopTrigger}
            />
          </div>
        </div>
      </div>
    </>
  );
}
