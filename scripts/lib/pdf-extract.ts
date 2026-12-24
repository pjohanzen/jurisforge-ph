import fs from "node:fs";
import { getDocumentProxy } from "unpdf";

interface TextSpan {
  x: number;
  y: number;
  width: number;
  height: number;
  str: string;
}

interface VisualLine {
  y: number;
  xMin: number;
  xMax: number;
  height: number;
  spans: TextSpan[];
}

export interface ExtractedPdfPages {
  totalPages: number;
  pages: string[];
}

/**
 * Ordinals such as "7th" are typeset with a smaller, raised "th". Left alone, the raised letters form
 * their own visual line and land in the wrong place ("For th Noel's 7 birthday"). Give each raised
 * span the baseline of the full-size span it directly follows.
 */
function snapSuperscriptsToBaseline(spans: TextSpan[]): void {
  const heights = spans.filter((s) => s.str.trim()).map((s) => s.height).sort((a, b) => a - b);
  if (heights.length === 0) return;
  const bodyHeight = heights[Math.floor(heights.length / 2)];

  for (const span of spans) {
    if (!span.str.trim() || span.height > bodyHeight * 0.8) continue;
    let base: TextSpan | null = null;
    let bestGap = 4;
    for (const other of spans) {
      if (other === span || other.height <= bodyHeight * 0.8 || !other.str.trim()) continue;
      const raise = span.y - other.y;
      const gap = Math.abs(span.x - (other.x + other.width));
      if (raise > 0.5 && raise <= bodyHeight * 0.8 && gap < bestGap) {
        base = other;
        bestGap = gap;
      }
    }
    if (base) span.y = base.y;
  }
}

/**
 * Extracts text from a PDF in strict visual reading order (top-to-bottom by Y,
 * left-to-right by X), preserving paragraph breaks from vertical line gaps and
 * first-line paragraph indents.
 *
 * Visual sorting avoids PDF content-stream ordering bugs (e.g. 2022 Civil Law I
 * page 6 where item 11 appears after item 13 in the raw stream despite rendering
 * above item 12 on the page).
 */
export async function extractPdfPagesVisual(
  pdfBytes: Uint8Array,
): Promise<ExtractedPdfPages> {
  const pdf = await getDocumentProxy(pdfBytes);
  const pages: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();

    const spans: TextSpan[] = [];
    for (const raw of tc.items as Array<{
      str?: string;
      transform?: number[];
      width?: number;
      height?: number;
    }>) {
      if (typeof raw.str !== "string" || raw.str.length === 0) continue;
      if (!Array.isArray(raw.transform) || raw.transform.length < 6) continue;
      const x = raw.transform[4];
      const y = raw.transform[5];
      const height = Math.abs(raw.transform[3]) || raw.height || 12;
      const width = typeof raw.width === "number" ? raw.width : 0;
      spans.push({ x, y, width, height, str: raw.str });
    }

    snapSuperscriptsToBaseline(spans);

    // Group spans into visual lines within 3pt vertical tolerance.
    spans.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines: VisualLine[] = [];
    for (const sp of spans) {
      let line: VisualLine | undefined;
      for (let i = lines.length - 1; i >= 0; i--) {
        if (Math.abs(lines[i].y - sp.y) <= 3) {
          line = lines[i];
          break;
        }
        if (lines[i].y - sp.y > 6) break;
      }
      if (!line) {
        lines.push({
          y: sp.y,
          xMin: sp.x,
          xMax: sp.x + sp.width,
          height: sp.height,
          spans: [sp],
        });
      } else {
        line.spans.push(sp);
        if (sp.x < line.xMin) line.xMin = sp.x;
        if (sp.x + sp.width > line.xMax) line.xMax = sp.x + sp.width;
      }
    }

    lines.sort((a, b) => b.y - a.y);

    // Build trimmed line strings and filter empty lines
    const renderedLines: Array<{
      y: number;
      xMin: number;
      xMax: number;
      text: string;
    }> = [];

    for (const line of lines) {
      line.spans.sort((a, b) => a.x - b.x);
      let text = "";
      for (let j = 0; j < line.spans.length; j++) {
        const cur = line.spans[j];
        if (j > 0) {
          const prev = line.spans[j - 1];
          const gap = cur.x - (prev.x + prev.width);
          if (gap > 2.2 && !/\s$/.test(text) && !/^\s/.test(cur.str)) {
            text += " ";
          }
        }
        text += cur.str;
      }
      const trimmed = text.replace(/\u00A0/g, " ").replace(/[ \t]+/g, " ").trim();
      if (!trimmed) continue;
      renderedLines.push({
        y: line.y,
        xMin: line.xMin,
        xMax: line.xMax,
        text: trimmed,
      });
    }

    // Compute median single-line vertical spacing and body left margin
    const gaps: number[] = [];
    const xMins: number[] = [];
    for (let i = 0; i < renderedLines.length; i++) {
      const cur = renderedLines[i];
      // Ignore header/footer margin zones when computing body stats
      if (cur.y > 60 && cur.y < viewport.height - 50) {
        xMins.push(cur.xMin);
      }
      if (i > 0) {
        const dy = renderedLines[i - 1].y - cur.y;
        if (dy > 6 && dy < 35) gaps.push(dy);
      }
    }
    gaps.sort((a, b) => a - b);
    const medianGap = gaps.length > 0 ? gaps[Math.floor(gaps.length / 2)] : 16;

    // Body left margin is near the 25th percentile of xMin (most wrapped lines start at body left margin)
    xMins.sort((a, b) => a - b);
    const bodyLeftX = xMins.length > 0 ? xMins[Math.floor(xMins.length * 0.25)] : 72;

    const outLines: string[] = [];
    for (let i = 0; i < renderedLines.length; i++) {
      const cur = renderedLines[i];
      if (i > 0) {
        const prev = renderedLines[i - 1];
        const dy = prev.y - cur.y;
        const isLargeVerticalGap = dy > medianGap * 1.42;
        // Detect first-line paragraph indent (cur starts noticeably further right than prev,
        // avoiding false breaks inside hanging-indented blocks like "(a) ...")
        const prevEndedSentence = /[.?!:”"\])]$/.test(prev.text);
        const curIndented =
          cur.xMin - prev.xMin >= 18 &&
          cur.xMin - bodyLeftX >= 18 &&
          cur.xMin < viewport.width * 0.45;
        const prevNotIndentedHeader = !/^\d{1,2}\.$/.test(prev.text);
        const curNotItemOnly = !/^\d{1,2}\.$/.test(cur.text);

        if (
          isLargeVerticalGap ||
          (prevEndedSentence && curIndented && prevNotIndentedHeader && curNotItemOnly)
        ) {
          outLines.push("");
        }
      }
      outLines.push(cur.text);
    }

    pages.push(outLines.join("\n"));
  }

  return { totalPages: pdf.numPages, pages };
}

export async function extractPdfFileVisual(filePath: string): Promise<ExtractedPdfPages> {
  const bytes = new Uint8Array(fs.readFileSync(filePath));
  return extractPdfPagesVisual(bytes);
}
