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
  /** Square display size in pixels (default 56, ignored when sizeClassName is provided) */
  size?: number;
  /** Responsive Tailwind size classes (e.g. "h-[68px] w-[68px] sm:h-[84px] sm:w-[84px]") */
  sizeClassName?: string;
  /** Optional status message shown beside the mascot */
  message?: string;
  /** Auto-swap idle -> late-night between 10 PM and 4 AM local time */
  autoLateNight?: boolean;
  /** Use animated WebP when available (generating, passed) if motion is allowed */
  animated?: boolean;
  /** Allow clicking Codal Cat directly for a quick spring hop */
  interactive?: boolean;
  /** Increment to imperatively trigger a spring hop animation */
  hopTrigger?: number;
  /** Optional custom click handler */
  onClick?: () => void;
  /** Optional accessible label override */
  ariaLabel?: string;
  /** Use WebP by default with PNG fallback */
  format?: "webp" | "png";
  className?: string;
}

const ANIMATED_WEBP_MAP: Partial<Record<MascotState, string>> = {
  generating: "/mascot/animated/generating-loop.webp",
  passed: "/mascot/animated/passed-hop.webp",
};

export function CodalCat({
  state = "idle",
  size = 56,
  sizeClassName,
  message,
  autoLateNight = true,
  animated = true,
  interactive = false,
  hopTrigger = 0,
  onClick,
  ariaLabel,
  format = "webp",
  className = "",
}: CodalCatProps) {
  const [hopping, setHopping] = useState(false);
  const [isLateNight, setIsLateNight] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    if (typeof window !== "undefined" && window.matchMedia) {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      setPrefersReducedMotion(mq.matches);
      const onChange = (event: MediaQueryListEvent) =>
        setPrefersReducedMotion(event.matches);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    }
  }, []);

  useEffect(() => {
    if (!autoLateNight) {
      setIsLateNight(false);
      return;
    }
    const checkHour = () => {
      const hour = new Date().getHours();
      setIsLateNight(hour >= 22 || hour < 4);
    };
    checkHour();
    const id = window.setInterval(checkHour, 60_000);
    return () => window.clearInterval(id);
  }, [autoLateNight]);

  useEffect(() => {
    if (hopTrigger <= 0 || prefersReducedMotion) return;
    setHopping(true);
    const id = window.setTimeout(() => setHopping(false), 540);
    return () => window.clearTimeout(id);
  }, [hopTrigger, prefersReducedMotion]);

  const effectiveState: MascotState =
    state === "idle" && autoLateNight && isLateNight ? "late-night" : state;

  const src = useMemo(() => {
    const animatedAsset = ANIMATED_WEBP_MAP[effectiveState];
    if (
      mounted &&
      animated &&
      !prefersReducedMotion &&
      format === "webp" &&
      animatedAsset
    ) {
      return animatedAsset;
    }
    const ext = format === "png" ? "png" : "webp";
    return `/mascot/${ext}/${effectiveState}.${ext}`;
  }, [effectiveState, format, mounted, animated, prefersReducedMotion]);

  const motionClass = useMemo(() => {
    if (prefersReducedMotion || effectiveState === "exam-mode") return "";
    if (hopping) return "codal-cat-hop";
    if (effectiveState === "generating" || effectiveState === "analyzing") {
      return "codal-cat-working";
    }
    if (effectiveState === "passed") return "codal-cat-hop";
    return "codal-cat-float";
  }, [effectiveState, hopping, prefersReducedMotion]);

  const handleClick = () => {
    if (effectiveState !== "exam-mode" && !prefersReducedMotion) {
      setHopping(true);
      window.setTimeout(() => setHopping(false), 540);
    }
    onClick?.();
  };

  const imgEl = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={`Codal Cat — ${effectiveState}`}
      width={size}
      height={size}
      draggable={false}
      className={`h-full w-full select-none object-contain ${motionClass}`}
    />
  );

  const isButton = Boolean(onClick || interactive);
  const inlineSizeStyle = sizeClassName ? undefined : { width: size, height: size };

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      {isButton ? (
        <button
          type="button"
          onClick={handleClick}
          disabled={effectiveState === "exam-mode" && !onClick}
          aria-label={ariaLabel ?? `Codal Cat (${effectiveState})`}
          className={`relative shrink-0 select-none rounded-xl transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary ${
            sizeClassName ?? ""
          }`}
          style={inlineSizeStyle}
        >
          {imgEl}
        </button>
      ) : (
        <span
          aria-hidden={!ariaLabel}
          aria-label={ariaLabel}
          className={`relative inline-block shrink-0 select-none ${
            sizeClassName ?? ""
          }`}
          style={inlineSizeStyle}
        >
          {imgEl}
        </span>
      )}

      {message && (
        <div className="max-w-[260px] rounded-[10px] border border-border-default bg-surface px-3 py-1.5 text-xs font-medium text-ink shadow-sm">
          {message}
        </div>
      )}
    </div>
  );
}

export default CodalCat;
