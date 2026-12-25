"use client";

import { useEffect, useState } from "react";
import { Scale } from "lucide-react";
import { CodalCat } from "@/components/mascot/CodalCat";
import { useMascot } from "@/components/mascot/MascotProvider";

const DEFAULT_STEPS = [
  "Inspecting categorical opening...",
  "Auditing Philippine statutory citations...",
  "Mapping material facts to legal elements...",
  "Preparing examiner diagnostic notes...",
];

export function GradingLoadingPanel({
  title = "Running ALAC evaluation",
  subtitle,
  progressPct,
}: {
  title?: string;
  subtitle?: string;
  progressPct?: number;
}) {
  const { showCompanion, hydrated: mascotHydrated } = useMascot();
  const showCat = !mascotHydrated || showCompanion;
  const [stage, setStage] = useState(0);

  useEffect(() => {
    if (subtitle) return;
    const id = setInterval(
      () => setStage((s) => (s + 1) % DEFAULT_STEPS.length),
      900
    );
    return () => clearInterval(id);
  }, [subtitle]);

  const widthPct =
    typeof progressPct === "number"
      ? Math.max(8, Math.min(100, progressPct))
      : Math.min(92, (stage + 1) * 24);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[85] grid place-items-center bg-canvas/90 px-6 backdrop-blur-sm"
    >
      <div className="apple-card w-full max-w-md p-7 text-center shadow-2xl">
        <div className="flex justify-center">
          {showCat ? (
            <CodalCat
              state="analyzing"
              size={124}
              sizeClassName="h-[88px] w-[88px] sm:h-[108px] sm:w-[108px] lg:h-[124px] lg:w-[124px]"
              autoLateNight={false}
            />
          ) : (
            <Scale size={24} className="text-accent-legal" />
          )}
        </div>
        <h2 className="serif mt-3 text-xl font-medium text-ink">{title}</h2>
        <p className="mt-1.5 text-xs text-ink-secondary">
          {subtitle ?? DEFAULT_STEPS[stage]}
        </p>
        <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-track">
          <div
            className="h-full rounded-full bg-accent-primary transition-all duration-300"
            style={{ width: `${widthPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
