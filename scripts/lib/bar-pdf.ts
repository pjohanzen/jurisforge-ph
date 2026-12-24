import type { BarCorpusEntry, SpjiSubjectId } from "../../src/lib/types/domain";
import { SPJI_SHORT_LABEL, computeContentHash, padTwo } from "./corpus-common";

export interface ParseBarPaperOptions {
  /** Paper identifier prefix for entry IDs, e.g. "2026-civil" or "2022-remedial-ethics-p2". */
  paperId?: string;
  /** Expected Bar exam year (used for verification against printed header; falls back if not printed). */
  barYear?: number;
  /** Canonical SPJI subject ID. */
  spjiSubjectId: SpjiSubjectId;
  /** Absolute official SC URL for this questionnaire PDF. */
  sourceUrl: string;
  /** Optional override for the short subject segment in sourceLabel (e.g. "Civil Law I"). */
  shortSubjectLabel?: string;
  /** Optional override for the year label in sourceLabel (e.g. "2020/2021 Bar"). */
  yearLabel?: string;
  /** Optional expected number of items (overrides auto-detection; defaults to printed count or 20). */
  expectedCount?: number;
}

export interface ParsedPaperMetadata {
  printedYear: number | null;
  printedSubject: string | null;
  declaredItemCount: number | null;
}

export interface ParsedBarItem {
  questionNumber: number;
  promptText: string;
}

export interface ParseBarPaperResult {
  metadata: ParsedPaperMetadata;
  expectedCount: number;
  items: ParsedBarItem[];
  entries: BarCorpusEntry[];
  warnings: string[];
}

const PAGE_MARKER_RE = /^(?:page\s+)?\d+\s+of\s+\d+$/i;
const END_OF_EXAM_RE = /^[-–—*\s]*(?:nothing\s+follows|oOo|end\s+of\s+exam(?:ination)?)[\s.*–—-]*$/i;
const HASHTAG_RE = /^#[A-Za-z0-9_]+$/;
const SIGNATURE_LINE_RE =
  /^(?:associate\s+justice\b.*|chairperson,\s*\d{4}(?:\/\d{2,4})?\s+bar\s+examinations?|supreme\s+court\s+of\s+the\s+philippines)$/i;
const DATE_LINE_RE =
  /^(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2},\s+\d{4}\b/i;

/**
 * Extracts printed Bar year, printed subject title, and declared item count (if present)
 * from the front-matter pages of a Supreme Court Bar questionnaire.
 */
export function extractPaperMetadata(pages: string[]): ParsedPaperMetadata {
  const frontText = pages.slice(0, 2).join("\n");
  const lines = frontText
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .filter((l) => l.length > 0 && !PAGE_MARKER_RE.test(l));

  let printedYear: number | null = null;
  let examHeaderIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/\b(20\d{2})(?:\/(20\d{2}|\d{2}))?\s+BAR\s+EXAMINATIONS?\b/i);
    if (m) {
      printedYear = m[2]
        ? Number(m[2].length === 2 ? `20${m[2]}` : m[2])
        : Number(m[1]);
      examHeaderIdx = i;
      break;
    }
  }

  let printedSubject: string | null = null;
  if (examHeaderIdx >= 0) {
    const subjectLines: string[] = [];
    for (let i = examHeaderIdx + 1; i < Math.min(lines.length, examHeaderIdx + 8); i++) {
      const l = lines[i];
      if (DATE_LINE_RE.test(l)) break;
      if (/^INSTRUCTIONS?$/i.test(l)) break;
      if (/^\(?\d{1,2}:\d{2}\s*[ap]\.?m\.?/i.test(l)) break;
      if (HASHTAG_RE.test(l)) break;
      if (/^1\.\s+/.test(l)) break;
      subjectLines.push(l);
    }
    if (subjectLines.length > 0) {
      printedSubject = subjectLines.join(" ").replace(/\s+/g, " ").trim();
    }
  }

  let declaredItemCount: number | null = null;
  const countMatch = frontText.match(
    /consisting\s+of\s+(\d{1,2})\s+(?:essay(?:-type)?\s+)?(?:questions?|items?)/i,
  );
  if (countMatch) {
    const n = Number(countMatch[1]);
    if (n >= 1 && n <= 40) declaredItemCount = n;
  }

  return { printedYear, printedSubject, declaredItemCount };
}

/**
 * Strips running headers/footers ("Page 2 of 7", "6 of 7", standalone page numbers
 * at the top/bottom of a page, "- Nothing follows -") from each page.
 */
export function stripRunningHeadersAndFooters(pages: string[]): string[] {
  return pages.map((rawPage) => {
    const lines = rawPage
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((l) => l.replace(/\u00A0/g, " ").replace(/[ \t]+/g, " ").trim());

    // Trim leading/trailing blank lines for edge page-number inspection
    let start = 0;
    while (start < lines.length && lines[start] === "") start++;
    let end = lines.length - 1;
    while (end >= start && lines[end] === "") end--;

    // Strip standalone page number (e.g. "2", "6") at very top or very bottom of a page
    if (start <= end && /^\d{1,2}$/.test(lines[start])) {
      lines[start] = "";
      while (start <= end && lines[start] === "") start++;
    }
    if (start <= end && /^\d{1,2}$/.test(lines[end])) {
      lines[end] = "";
      while (end >= start && lines[end] === "") end--;
    }

    const cleaned: string[] = [];
    for (let i = start; i <= end; i++) {
      const line = lines[i];
      if (PAGE_MARKER_RE.test(line)) continue;
      if (END_OF_EXAM_RE.test(line)) continue;
      cleaned.push(line);
    }

    return cleaned.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  });
}

function isLikelyInstructionLine(line: string): boolean {
  return (
    /\b(?:hour\s+examination\s+consisting\s+of|examplify|proctor|green\s+screen|notes\s+box|hide\s+screen|distinguishing\s+marks|disqualify\s+you|allocate\s+your\s+time|read\s+each\s+question\s+carefully|you\s+can\s+do\s+it)\b/i.test(
      line,
    ) ||
    /^answer\s+the\s+questions\s+clearly\s+and\s+concisely/i.test(line) ||
    /^provide\s+a\s+clear\s+and\s+concise\s+answer/i.test(line)
  );
}

interface IndexedLine {
  line: string;
  pageIndex: number;
  precededByBlank: boolean;
}

/**
 * Flattens cleaned pages into lines while preserving blank-line paragraph boundaries
 * across page breaks: if the end of page p does NOT end a sentence (or continues mid-sentence),
 * no artificial paragraph break is inserted across the page break; otherwise preserve paragraph
 * break if next page starts an item or indented/new paragraph.
 */
function flattenPagesToLines(cleanedPages: string[]): IndexedLine[] {
  const result: IndexedLine[] = [];

  for (let p = 0; p < cleanedPages.length; p++) {
    const pageText = cleanedPages[p];
    if (!pageText) continue;
    const rawLines = pageText.split("\n");
    let pendingBlank = false;

    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      if (line === "") {
        pendingBlank = true;
        continue;
      }

      if (i === 0 && result.length > 0) {
        const prevLine = result[result.length - 1].line;
        // Across a page boundary: only treat as paragraph break if the new line starts
        // a numbered item, sub-question, or the previous page clearly ended a complete sentence
        // AND the new line starts with a new paragraph cue (like "(a)", "(b)", "Q:", "A:",
        // or the previous line was short/ended with "(5 points)" or "Explain."/"Explain briefly.").
        const startsNewBlock =
          /^\d{1,2}\.(?:\s+|$)/.test(line) ||
          /^\([a-z]\)\s+/i.test(line) ||
          /^(?:Q|A):\s+/i.test(line) ||
          /\(\d+\s+points?\)$/i.test(prevLine) ||
          /(?:Explain(?:\s+briefly)?|Discuss|Reason\(s\)|SO ORDERED)\.$/.test(prevLine);

        result.push({
          line,
          pageIndex: p,
          precededByBlank: startsNewBlock,
        });
      } else {
        result.push({
          line,
          pageIndex: p,
          precededByBlank: pendingBlank,
        });
      }
      pendingBlank = false;
    }
  }

  return result;
}

/**
 * Joins wrapped PDF lines inside a single paragraph while normalizing whitespace and
 * handling soft hyphens and end-of-line compound hyphens without corrupting real hyphens.
 */
export function joinWrappedLines(lines: string[]): string {
  let out = "";
  for (let i = 0; i < lines.length; i++) {
    const part = lines[i].replace(/\u00A0/g, " ").replace(/[ \t]+/g, " ").trim();
    if (!part) continue;
    if (!out) {
      out = part;
      continue;
    }
    // Soft hyphen (U+00AD): strip and join directly
    if (out.endsWith("\u00AD")) {
      out = out.slice(0, -1) + part;
      continue;
    }
    // Regular hyphen directly after a word character and next line starts with a word char:
    // preserve the hyphen and join directly (e.g. "two-" + "storey" -> "two-storey",
    // "Unicameral-" + "Parliamentary" -> "Unicameral-Parliamentary").
    if (/[A-Za-z0-9]-$/.test(out) && /^[A-Za-z0-9]/.test(part)) {
      out = out + part;
      continue;
    }
    out = `${out} ${part}`;
  }
  return out.replace(/[ \t]+/g, " ").trim();
}

/**
 * Finds the exact start indices for items 1..expectedCount in strict sequential order,
 * skipping cover pages, numbered exam instructions, signature blocks, and in-body lists.
 */
function locateStrictItemSequence(
  lines: IndexedLine[],
  expectedCount: number,
): number[] | null {
  // Collect all candidate line indices for each item number 1..expectedCount
  const candidatesByNum = new Map<number, number[]>();
  for (let n = 1; n <= expectedCount; n++) {
    candidatesByNum.set(n, []);
  }

  for (let idx = 0; idx < lines.length; idx++) {
    const { line } = lines[idx];
    const m = line.match(/^(\d{1,2})\.(?:\s+(.*))?$/);
    if (!m) continue;
    const n = Number(m[1]);
    if (n < 1 || n > expectedCount) continue;
    // Reject obvious instruction lines immediately
    const rest = m[2] ?? "";
    const lookahead = `${rest} ${lines[idx + 1]?.line ?? ""}`;
    if (isLikelyInstructionLine(lookahead)) continue;
    candidatesByNum.get(n)!.push(idx);
  }

  // Find candidate starting indices for item 1, trying from LAST to FIRST so that
  // front-matter numbered instructions (1..10) are naturally skipped if any instruction
  // line did not match our keyword heuristic.
  const startCandidates = [...(candidatesByNum.get(1) ?? [])].reverse();

  for (const startIdx of startCandidates) {
    // Also skip if there is a Chairperson signature block AFTER startIdx within the next 40 lines
    // (that would mean startIdx is still inside front-matter instructions).
    let hasSignatureRightAfter = false;
    for (let j = startIdx + 1; j < Math.min(lines.length, startIdx + 50); j++) {
      if (/^Chairperson,\s*\d{4}/i.test(lines[j].line)) {
        hasSignatureRightAfter = true;
        break;
      }
    }
    if (hasSignatureRightAfter) continue;

    // Backtracking / greedy DP to find strictly increasing positions pos[1] < pos[2] < ... < pos[N]
    // Preferring candidates preceded by a blank line / page break / sentence ending.
    const chosen: number[] = [startIdx];
    let ok = true;

    for (let n = 2; n <= expectedCount; n++) {
      const prevIdx = chosen[chosen.length - 1];
      const nextNumCandidates = (candidatesByNum.get(n) ?? []).filter((idx) => idx > prevIdx);
      if (nextNumCandidates.length === 0) {
        ok = false;
        break;
      }

      // Filter candidates that still allow all remaining items n+1..expectedCount to exist after them
      const viable = nextNumCandidates.filter((candIdx) => {
        let cursor = candIdx;
        for (let future = n + 1; future <= expectedCount; future++) {
          const nextPos = (candidatesByNum.get(future) ?? []).find((x) => x > cursor);
          if (nextPos === undefined) return false;
          cursor = nextPos;
        }
        return true;
      });

      if (viable.length === 0) {
        ok = false;
        break;
      }

      if (viable.length === 1) {
        chosen.push(viable[0]);
      } else {
        // Score multiple candidates: prefer precededByBlank, non-empty distance from prevIdx,
        // and previous line ending a sentence or "(5 points)".
        let bestIdx = viable[0];
        let bestScore = -Infinity;
        for (const candIdx of viable) {
          let score = 0;
          if (lines[candIdx].precededByBlank) score += 4;
          const prevLine = lines[candIdx - 1]?.line ?? "";
          if (/[.?!”"\])]$/.test(prevLine)) score += 3;
          if (/\(\d+\s+points?\)$/i.test(prevLine)) score += 2;
          if (candIdx - prevIdx >= 2) score += 1;
          // Prefer earlier viable candidate on ties
          if (score > bestScore) {
            bestScore = score;
            bestIdx = candIdx;
          }
        }
        chosen.push(bestIdx);
      }
    }

    if (ok && chosen.length === expectedCount) {
      return chosen;
    }
  }

  return null;
}

/**
 * Pure parser: takes extracted page texts (array of pages, or a single string split by \f)
 * and returns verified sequential BarCorpusEntry items.
 */
export function parseBarPaperText(
  pagesInput: string | string[],
  options: ParseBarPaperOptions,
): ParseBarPaperResult {
  const rawPages = Array.isArray(pagesInput) ? pagesInput : pagesInput.split("\f");
  const warnings: string[] = [];

  const metadata = extractPaperMetadata(rawPages);
  const barYear = metadata.printedYear ?? options.barYear ?? null;

  if (
    options.barYear !== undefined &&
    metadata.printedYear !== null &&
    options.barYear !== metadata.printedYear
  ) {
    throw new Error(
      `Year mismatch: expected ${options.barYear}, but printed header says ${metadata.printedYear}.`,
    );
  }
  if (barYear === null) {
    throw new Error("Unable to determine Bar exam year from printed text or options.");
  }

  const printedSubject = metadata.printedSubject;
  if (!printedSubject) {
    warnings.push("Could not detect printed subject title on page 1; using SPJI short label.");
  }

  const expectedCount = options.expectedCount ?? metadata.declaredItemCount ?? 20;
  const cleanedPages = stripRunningHeadersAndFooters(rawPages);
  const flatLines = flattenPagesToLines(cleanedPages);

  const itemIndices = locateStrictItemSequence(flatLines, expectedCount);
  if (!itemIndices) {
    throw new Error(
      `Could not locate strict sequential items 1..${expectedCount} in paper (${options.paperId ?? options.spjiSubjectId}).`,
    );
  }

  const items: ParsedBarItem[] = [];
  for (let i = 0; i < itemIndices.length; i++) {
    const startIdx = itemIndices[i];
    const endIdx = i + 1 < itemIndices.length ? itemIndices[i + 1] : flatLines.length;
    const questionNumber = i + 1;

    // Strip the leading "N." prefix from the first line of this item
    const firstLine = flatLines[startIdx].line;
    const prefixRe = new RegExp(`^${questionNumber}\\.\\s*`);
    const firstRest = firstLine.replace(prefixRe, "").trim();

    const paragraphs: string[][] = [];
    let currentPara: string[] = [];

    if (firstRest) {
      currentPara.push(firstRest);
    }

    for (let idx = startIdx + 1; idx < endIdx; idx++) {
      const { line, precededByBlank } = flatLines[idx];
      // Strip any trailing signature block if it somehow appeared after the final item
      if (i === itemIndices.length - 1 && SIGNATURE_LINE_RE.test(line)) {
        break;
      }
      if (END_OF_EXAM_RE.test(line)) {
        continue;
      }

      const prevLine = currentPara[currentPara.length - 1] ?? "";
      const prevEndedSentence = /[.?!:”"\])]$/.test(prevLine);
      const prevIsSubListLine =
        /^(?:\([a-z]\)|[a-z]\.)\s+/i.test(prevLine) &&
        !/(?:,|;|;\s*and|;\s*or)$/i.test(prevLine);
      const startsSubItem =
        /^(?:Q|A):\s+/i.test(line) ||
        ((prevEndedSentence || prevIsSubListLine) && /^(?:\([a-z]\)|[a-z]\.)\s+/i.test(line));

      if ((precededByBlank || startsSubItem) && currentPara.length > 0) {
        paragraphs.push(currentPara);
        currentPara = [line];
      } else {
        currentPara.push(line);
      }
    }
    if (currentPara.length > 0) {
      paragraphs.push(currentPara);
    }

    const promptText = paragraphs
      .map((paraLines) => joinWrappedLines(paraLines))
      .filter((p) => p.length > 0)
      .join("\n\n")
      .trim();

    if (!promptText) {
      throw new Error(`Item ${questionNumber} extracted as empty text.`);
    }

    items.push({ questionNumber, promptText });
  }

  const idPrefix = options.paperId
    ? `sc-${options.paperId}`
    : `sc-${barYear}-${options.spjiSubjectId}`;
  const shortSubject = options.shortSubjectLabel ?? SPJI_SHORT_LABEL[options.spjiSubjectId];
  const yearLabel = options.yearLabel ?? `${barYear} Bar`;
  const subject = printedSubject ?? SPJI_SHORT_LABEL[options.spjiSubjectId];

  const entries: BarCorpusEntry[] = items.map(({ questionNumber, promptText }) => ({
    id: `${idPrefix}-${padTwo(questionNumber)}`,
    sourceType: "SC_BAR",
    spjiSubjectId: options.spjiSubjectId,
    subject,
    barYear,
    questionNumber,
    syllabusTopic: null,
    promptText,
    sourceUrl: options.sourceUrl,
    sourceLabel: `${yearLabel} · ${shortSubject} · Q${questionNumber}`,
    contentHash: computeContentHash(promptText),
  }));

  return {
    metadata,
    expectedCount,
    items,
    entries,
    warnings,
  };
}
