import type { BarCorpusEntry, SpjiSubjectId } from "../../src/lib/types/domain";
import {
  SPJI_SHORT_LABEL,
  computeContentHash,
  isSpjiSubjectId,
  mapPrintedSubjectToSpji,
  normalizeForHash,
  padTwo,
} from "./corpus-common";

export interface QuamtoRawRow {
  barYear?: string | number | null;
  year?: string | number | null;
  subject?: string | null;
  spjiSubjectId?: string | null;
  questionText?: string | null;
  promptText?: string | null;
  question?: string | null;
  questionNumber?: string | number | null;
  syllabusTopic?: string | null;
  topic?: string | null;
  sourceLabel?: string | null;
  sourceUrl?: string | null;
}

export interface QuamtoValidationError {
  rowIndex: number; // 1-indexed data row
  message: string;
}

export interface QuamtoParseResult {
  entries: BarCorpusEntry[];
  errors: QuamtoValidationError[];
}

/**
 * RFC-4180 compliant CSV parser (handles quoted values, doubled quotes, embedded newlines, CRLF/LF, UTF-8 BOM).
 */
export function parseCsvRecords(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\r" || ch === "\n") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        field = "";
        if (row.some((cell) => cell.trim() !== "")) {
          rows.push(row);
        }
        row = [];
      } else {
        field += ch;
      }
    }
  }

  if (inQuotes) {
    throw new Error("Malformed CSV: unterminated quoted field.");
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim() !== "")) {
      rows.push(row);
    }
  }
  return rows;
}

const HEADER_ALIASES: Record<string, keyof QuamtoRawRow> = {
  baryear: "barYear",
  bar_year: "barYear",
  year: "year",
  subject: "subject",
  spjisubjectid: "spjiSubjectId",
  spji_subject_id: "spjiSubjectId",
  questiontext: "questionText",
  question_text: "questionText",
  prompttext: "promptText",
  prompt_text: "promptText",
  question: "question",
  questionnumber: "questionNumber",
  question_number: "questionNumber",
  number: "questionNumber",
  syllabustopic: "syllabusTopic",
  syllabus_topic: "syllabusTopic",
  topic: "topic",
  sourcelabel: "sourceLabel",
  source_label: "sourceLabel",
  sourceurl: "sourceUrl",
  source_url: "sourceUrl",
};

export function parseQuamtoCsv(csvText: string): QuamtoRawRow[] {
  const records = parseCsvRecords(csvText);
  if (records.length === 0) return [];
  const headerRow = records[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  const mappedHeaders = headerRow.map((h) => HEADER_ALIASES[h] ?? null);

  const hasYearCol = mappedHeaders.includes("barYear") || mappedHeaders.includes("year");
  const hasSubjectCol = mappedHeaders.includes("subject");
  const hasQuestionCol =
    mappedHeaders.includes("questionText") ||
    mappedHeaders.includes("promptText") ||
    mappedHeaders.includes("question");

  if (!hasYearCol || !hasSubjectCol || !hasQuestionCol) {
    throw new Error(
      `CSV header missing required columns. Required: barYear (or year), subject, questionText (or promptText/question). Found: ${records[0].join(", ")}`,
    );
  }

  const out: QuamtoRawRow[] = [];
  for (let r = 1; r < records.length; r++) {
    const cells = records[r];
    const obj: QuamtoRawRow = {};
    for (let c = 0; c < mappedHeaders.length; c++) {
      const key = mappedHeaders[c];
      if (!key) continue;
      obj[key] = cells[c] ?? "";
    }
    out.push(obj);
  }
  return out;
}

export function parseQuamtoJson(jsonText: string): QuamtoRawRow[] {
  const parsed: unknown = JSON.parse(jsonText);
  const arr = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { rows?: unknown }).rows)
      ? (parsed as { rows: unknown[] }).rows
      : null;
  if (!arr) {
    throw new Error('JSON input must be an array of row objects or { "rows": [...] }.');
  }
  for (let i = 0; i < arr.length; i++) {
    if (!arr[i] || typeof arr[i] !== "object" || Array.isArray(arr[i])) {
      throw new Error(`JSON row ${i + 1} is not an object.`);
    }
  }
  return arr as QuamtoRawRow[];
}

function parseYear(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim();
  if (!/^\d{4}$/.test(str)) return null;
  const n = Number(str);
  if (n < 1900 || n > 2100) return null;
  return n;
}

function parseOptionalQuestionNumber(
  raw: string | number | null | undefined,
): { ok: true; value: number | null } | { ok: false; error: string } {
  if (raw === null || raw === undefined || String(raw).trim() === "") {
    return { ok: true, value: null };
  }
  const str = String(raw).trim();
  if (!/^\d+$/.test(str)) {
    return { ok: false, error: `Invalid questionNumber "${str}" (must be a positive integer).` };
  }
  const n = Number(str);
  if (!Number.isSafeInteger(n) || n <= 0) {
    return { ok: false, error: `Invalid questionNumber "${str}" (must be > 0).` };
  }
  return { ok: true, value: n };
}

/**
 * Validates and converts operator-supplied QuAMTO rows into BarCorpusEntry records.
 * Refuses any row missing a valid year, subject (or SPJI mapping), or question text.
 */
export function validateAndNormalizeQuamtoRows(rows: QuamtoRawRow[]): QuamtoParseResult {
  const errors: QuamtoValidationError[] = [];
  const prelim: Array<{
    barYear: number;
    spjiSubjectId: SpjiSubjectId;
    subject: string;
    questionNumber: number | null;
    syllabusTopic: string | null;
    promptText: string;
    sourceLabel: string;
    sourceUrl: string | null;
    contentHash: string;
    rowIndex: number;
  }> = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowIndex = i + 1;

    const barYear = parseYear(row.barYear ?? row.year);
    if (barYear === null) {
      errors.push({ rowIndex, message: "Missing or invalid barYear (expected 4-digit year 1900-2100)." });
    }

    const subject = String(row.subject ?? "").replace(/\s+/g, " ").trim();
    if (!subject) {
      errors.push({ rowIndex, message: "Missing required subject." });
    }

    let spjiSubjectId: SpjiSubjectId | null = null;
    const explicitSpji = String(row.spjiSubjectId ?? "").trim();
    if (explicitSpji) {
      if (isSpjiSubjectId(explicitSpji)) {
        spjiSubjectId = explicitSpji;
      } else {
        errors.push({ rowIndex, message: `Invalid spjiSubjectId "${explicitSpji}".` });
      }
    } else if (subject) {
      spjiSubjectId = mapPrintedSubjectToSpji(subject);
      if (!spjiSubjectId) {
        errors.push({
          rowIndex,
          message: `Cannot map subject "${subject}" to an SPJI subject ID; supply spjiSubjectId explicitly.`,
        });
      }
    }

    const rawPrompt = row.questionText ?? row.promptText ?? row.question ?? "";
    const promptText = normalizeForHash(String(rawPrompt));
    if (!promptText) {
      errors.push({ rowIndex, message: "Missing required questionText / promptText." });
    }

    const qNumRes = parseOptionalQuestionNumber(row.questionNumber);
    if (!qNumRes.ok) {
      errors.push({ rowIndex, message: qNumRes.error });
    }

    const rawTopic = row.syllabusTopic ?? row.topic;
    const syllabusTopic =
      rawTopic !== undefined && rawTopic !== null && String(rawTopic).trim() !== ""
        ? String(rawTopic).replace(/\s+/g, " ").trim()
        : null;

    const rawUrl = row.sourceUrl;
    const sourceUrl =
      rawUrl !== undefined && rawUrl !== null && String(rawUrl).trim() !== ""
        ? String(rawUrl).trim()
        : null;
    if (sourceUrl && !/^https?:\/\//i.test(sourceUrl)) {
      errors.push({ rowIndex, message: `Invalid sourceUrl "${sourceUrl}" (must start with http:// or https://).` });
    }

    if (barYear !== null && spjiSubjectId && subject && promptText && qNumRes.ok) {
      const qNum = qNumRes.value;
      const customLabel = String(row.sourceLabel ?? "").replace(/\s+/g, " ").trim();
      const defaultLabel =
        `QuAMTO · ${barYear} Bar · ${SPJI_SHORT_LABEL[spjiSubjectId]}` +
        (qNum !== null ? ` · Q${qNum}` : "");
      prelim.push({
        barYear,
        spjiSubjectId,
        subject,
        questionNumber: qNum,
        syllabusTopic,
        promptText,
        sourceLabel: customLabel || defaultLabel,
        sourceUrl,
        contentHash: computeContentHash(promptText),
        rowIndex,
      });
    }
  }

  if (errors.length > 0) {
    return { entries: [], errors };
  }

  // Deterministic ordering by (spjiSubjectId, barYear, questionNumber ?? Infinity, contentHash)
  prelim.sort((a, b) => {
    if (a.spjiSubjectId !== b.spjiSubjectId) return a.spjiSubjectId.localeCompare(b.spjiSubjectId);
    if (a.barYear !== b.barYear) return a.barYear - b.barYear;
    const qa = a.questionNumber ?? Number.MAX_SAFE_INTEGER;
    const qb = b.questionNumber ?? Number.MAX_SAFE_INTEGER;
    if (qa !== qb) return qa - qb;
    return a.contentHash.localeCompare(b.contentHash);
  });

  // Assign stable unique IDs and check for duplicate content hashes
  const seenIds = new Set<string>();
  const seenHashes = new Map<string, number>();
  const seqPerGroup = new Map<string, number>();
  const entries: BarCorpusEntry[] = [];

  for (const item of prelim) {
    const prevRow = seenHashes.get(item.contentHash);
    if (prevRow !== undefined) {
      errors.push({
        rowIndex: item.rowIndex,
        message: `Duplicate question text (identical contentHash to row ${prevRow}).`,
      });
      continue;
    }
    seenHashes.set(item.contentHash, item.rowIndex);

    const groupKey = `${item.barYear}-${item.spjiSubjectId}`;
    const nextSeq = (seqPerGroup.get(groupKey) ?? 0) + 1;
    seqPerGroup.set(groupKey, nextSeq);

    let id =
      item.questionNumber !== null
        ? `quamto-${item.barYear}-${item.spjiSubjectId}-${padTwo(item.questionNumber)}`
        : `quamto-${item.barYear}-${item.spjiSubjectId}-${padTwo(nextSeq)}`;

    if (seenIds.has(id)) {
      id = `${id}-${item.contentHash.slice(0, 6)}`;
    }
    seenIds.add(id);

    entries.push({
      id,
      sourceType: "QUAMTO",
      spjiSubjectId: item.spjiSubjectId,
      subject: item.subject,
      barYear: item.barYear,
      questionNumber: item.questionNumber,
      syllabusTopic: item.syllabusTopic,
      promptText: item.promptText,
      sourceUrl: item.sourceUrl,
      sourceLabel: item.sourceLabel,
      contentHash: item.contentHash,
    });
  }

  return errors.length > 0 ? { entries: [], errors } : { entries, errors: [] };
}
