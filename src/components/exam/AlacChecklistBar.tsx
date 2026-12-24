"use client";

import { Check } from "lucide-react";
import type { AlacChecklistItem } from "@/components/exam/exam-helpers";

export function AlacChecklistBar({ items }: { items: AlacChecklistItem[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-border-default bg-canvas px-5 py-2">
      {items.map((item) => (
        <span
          key={item.label}
          className={`inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 font-mono text-[11px] font-medium ${
            item.done
              ? "border-transparent bg-[var(--status-pass-bg)] text-status-pass"
              : "border-border-default bg-surface text-ink-muted"
          }`}
        >
          {item.done && <Check size={11} aria-hidden="true" />}
          {item.label}
        </span>
      ))}
    </div>
  );
}
