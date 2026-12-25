"use client";

import { CodalCat, type MascotState } from "@/components/mascot/CodalCat";
import { useMascot } from "@/components/mascot/MascotProvider";

/** Zero-data state: one sentence on what will appear here and one way to start. */
export function EmptyState({
  title,
  children,
  action,
  mascot = "welcome",
  showMascot = true,
  heading: Heading = "h2",
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  mascot?: MascotState;
  /** Set false where the page already shows an inline Codal Cat. */
  showMascot?: boolean;
  /** Use h1 where this is the whole page. */
  heading?: "h1" | "h2";
}) {
  const { showCompanion } = useMascot();
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-8 text-center sm:py-10">
      {showMascot && showCompanion && (
        <CodalCat
          state={mascot}
          size={108}
          sizeClassName="h-[88px] w-[88px] sm:h-[108px] sm:w-[108px]"
          autoLateNight={false}
        />
      )}
      <Heading className="mt-3 text-[17px] font-semibold tracking-[-0.015em] text-ink">{title}</Heading>
      <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-secondary">{children}</p>
      {action && <div className="mt-5 w-full sm:w-auto">{action}</div>}
    </div>
  );
}
