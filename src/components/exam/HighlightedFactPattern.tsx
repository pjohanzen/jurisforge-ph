"use client";

import React, { useMemo } from "react";
import type { Highlight } from "@/lib/types/domain";

export function HighlightedFactPattern({
  text,
  highlights,
  fontSize,
  factRef,
}: {
  text: string;
  highlights: Highlight[];
  fontSize: number;
  factRef: React.RefObject<HTMLParagraphElement | null>;
}) {
  const nodes = useMemo(() => {
    let cursor = 0;
    const rendered: React.ReactNode[] = [];
    const sorted = [...highlights].sort((a, b) => a.start - b.start);

    sorted.forEach((h, i) => {
      const safeStart = Math.max(cursor, h.start);
      const safeEnd = Math.min(text.length, h.end);
      if (safeEnd <= safeStart) return;
      const before = text.slice(cursor, safeStart);
      if (before) rendered.push(before);
      rendered.push(
        <mark key={`${safeStart}-${safeEnd}-${i}`} className={`highlight-${h.color}`}>
          {text.slice(safeStart, safeEnd)}
        </mark>
      );
      cursor = safeEnd;
    });

    const tail = text.slice(cursor);
    if (tail) rendered.push(tail);
    return rendered;
  }, [highlights, text]);

  return (
    <p
      ref={factRef}
      style={{ fontSize: `${fontSize}px` }}
      className="serif whitespace-pre-wrap leading-[1.85] text-ink"
    >
      {nodes}
    </p>
  );
}
