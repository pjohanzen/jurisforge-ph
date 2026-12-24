"use client";

import React, { useEffect, useMemo, useState } from "react";
import "./mascot.css";

export type MascotState =
  | "idle"
  | "welcome"
  | "generating"
  | "exam-mode"
  | "analyzing"
  | "late-night"
  | "passed";

export interface CodalCatProps {
  /** Current contextual scenario for Codal Cat */
  state?: MascotState;
  /** Square display size in pixels (default 56) */
  size?: number;
  /** Optional status message shown beside or above the mascot */
  message?: string;
  /** Auto-swap idle -> late-night between 10 PM and 4 AM local time */
  autoLateNight?: boolean;
  /** Allow clicking Codal Cat for a quick hop + helpful PH Bar tip */
  interactive?: boolean;
  /** Use WebP by default with PNG fallback */
  format?: "webp" | "png";
  className?: string;
}

const DEFAULT_TIPS: Record<MascotState, string[]> = {
  idle: [
    "Answer squarely in sentence one.",
    "Map every material fact to a legal element.",
    "Ready for a quick 12-minute Bar drill?",
  ],
  welcome: [
    "Welcome back, Counsel. Pick a subject to start.",
    "Consistent short drills beat last-minute cramming.",
  ],
  generating: [
    "Cross-checking QuAMTO recurring doctrines...",
    "Drafting an SC Bar-style factual scenario...",
    "Pulling codal elements and exceptions...",
  ],
  "exam-mode": ["Timer running. Keep it categorical and concise."],
  analyzing: [
    "Checking Categorical Answer & Legal Basis...",
    "Reviewing fact-to-law application...",
  ],
  "late-night": [
    "Late-night Bar grind. One more drill, then rest.",
    "Focus on your weakest ALAC pillar tonight.",
  ],
  passed: [
    "Bar-ready answer! Keep that 75%+ momentum.",
    "Strong doctrinal recall, Counsel!",
  ],
};

export function CodalCat({
  state = "idle",
  size = 56,
  message,
  autoLateNight = true,
  interactive = true,
  format = "webp",
  className = "",
}: CodalCatProps) {
  const [hopping, setHopping] = useState(false);
  const [tip, setTip] = useState<string | null>(null);
  const [isLateNight, setIsLateNight] = useState(false);

  useEffect(() => {
    if (!autoLateNight) return;
    const hour = new Date().getHours();
    setIsLateNight(hour >= 22 || hour < 4);
  }, [autoLateNight]);

  const effectiveState: MascotState =
    state === "idle" && autoLateNight && isLateNight ? "late-night" : state;

  const src = useMemo(() => {
    const ext = format === "png" ? "png" : "webp";
    return `/mascot/${ext}/${effectiveState}.${ext}`;
  }, [effectiveState, format]);

  const motionClass = useMemo(() => {
    if (hopping) return "codal-cat-hop";
    if (effectiveState === "exam-mode") return ""; // Zero distraction during timed exams
    if (effectiveState === "generating" || effectiveState === "analyzing") {
      return "codal-cat-working";
    }
    if (effectiveState === "passed") return "codal-cat-hop";
    return "codal-cat-float";
  }, [effectiveState, hopping]);

  const handlePoke = () => {
    if (!interactive || effectiveState === "exam-mode") return;
    setHopping(true);
    const pool = DEFAULT_TIPS[effectiveState] ?? DEFAULT_TIPS.idle;
    const nextTip = pool[Math.floor(Math.random() * pool.length)];
    setTip(nextTip);
    window.setTimeout(() => setHopping(false), 560);
    window.setTimeout(() => setTip((curr) => (curr === nextTip ? null : curr)), 3800);
  };

  const activeMessage = message ?? tip;

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <button
        type="button"
        onClick={handlePoke}
        disabled={!interactive || effectiveState === "exam-mode"}
        aria-label={`Codal Cat (${effectiveState})`}
        title={interactive && effectiveState !== "exam-mode" ? "Click for a quick Bar tip" : undefined}
        className={`relative shrink-0 select-none rounded-xl transition-transform duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0066CC] dark:focus-visible:ring-[#0A84FF] ${
          interactive && effectiveState !== "exam-mode"
            ? "cursor-pointer active:scale-95"
            : "cursor-default"
        }`}
        style={{ width: size, height: size }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={`Codal Cat — ${effectiveState}`}
          width={size}
          height={size}
          draggable={false}
          className={`h-full w-full object-contain ${motionClass}`}
        />
      </button>

      {activeMessage && (
        <div className="max-w-[260px] rounded-[10px] border border-black/[0.08] bg-white px-3 py-1.5 text-xs font-medium text-[#1D1D1F] shadow-sm dark:border-white/[0.10] dark:bg-[#1C1C1E] dark:text-[#F5F5F7]">
          {activeMessage}
        </div>
      )}
    </div>
  );
}

export default CodalCat;
