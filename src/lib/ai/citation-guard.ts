import "server-only";
import { PH_CODALS } from "@/lib/codals/ph-codals";
import { getCorpusEntries } from "@/lib/corpus/load";
import { sampleQuestions } from "@/lib/syllabus/ph-subjects";

export type DocketPrefix =
  | "GR"
  | "AM"
  | "AC"
  | "BM"
  | "SCRA"
  | "PHIL"
  | "UDK"
  | "OCA-IPI";

export interface ExtractedCitationSpan {
  raw: string;
  start: number;
  end: number;
  prefix: DocketPrefix;
  prefixLabel: string;
  items: { canonical: string; display: string }[];
}

const MAX_RANGE_EXPANSION = 25;

// Matches G.R. No./Nos., A.M. No./Nos., A.C. No./Nos., B.M. No./Nos. followed by one or more
// docket tokens (including L-12345, UDK-12345, 22-09-01-SC, ranges with -/–/—, and & / and lists).
// Also accepts "Number", ":" and "#" between the prefix and the number, e.g. "G.R. Number 999999".
const DOCKET_TOKEN =
  "(?:(?:[A-Z]{1,4}[-\\s]?)?\\d{1,7}(?:[-–—]\\d{1,7})*(?:-[A-Z]{1,4})?)";
// "No." / "Number" and punctuation may be missing. It is then required that the digits look like
// a docket, so that "10 a.m. 5 men" is not read as an administrative matter.
const CITATION_SPAN_RE = new RegExp(
  "\\b(G\\.?\\s?R\\.?|General\\s+Register|A\\.?M\\.?|Administrative\\s+Matter|A\\.?C\\.?|Administrative\\s+Case|B\\.?M\\.?|Bar\\s+Matter)" +
    "\\s*([:#]\\s*)?" +
    "(?:(Nos?\\.?|Number)\\s*)?" +
    "([:#]\\s*)?" +
    `(${DOCKET_TOKEN}(?:(?:\\s*,\\s*(?:and\\s+)?|\\s*&\\s*|\\s+and\\s+)${DOCKET_TOKEN})*)`,
  "gi"
);

// Other reporter and docket forms that appear in Philippine case citations.
const REPORTER_SPAN_RE = /\b(\d{1,4})\s+(SCRA|Phil\.?)\s+(\d{1,5})\b/gi;
const UDK_SPAN_RE = /\bUDK[-\s]?\d{1,7}(?:[–—-]\d{1,7})*(?:-[A-Z]{1,4})?\b/gi;
const OCA_IPI_SPAN_RE =
  /\bOCA\s+IPI\s+No\.?\s*([0-9]{1,4}(?:-[0-9]{1,5})+(?:-[A-Z]{1,5})?)\b/gi;

function normalizePrefix(raw: string): DocketPrefix {
  const letters = raw.replace(/[^A-Za-z]/g, "").toUpperCase();
  if (letters === "ADMINISTRATIVEMATTER") return "AM";
  if (letters === "ADMINISTRATIVECASE") return "AC";
  if (letters === "BARMATTER") return "BM";
  if (letters === "AM") return "AM";
  if (letters === "AC") return "AC";
  if (letters === "BM") return "BM";
  return "GR";
}

function canonicalPrefixLabel(prefix: DocketPrefix, plural: boolean): string {
  switch (prefix) {
    case "GR":
      return `G.R. ${plural ? "Nos." : "No."}`;
    case "AM":
      return `A.M. ${plural ? "Nos." : "No."}`;
    case "AC":
      return `A.C. ${plural ? "Nos." : "No."}`;
    case "BM":
      return `B.M. ${plural ? "Nos." : "No."}`;
    default:
      // Reporter and standalone docket spans include their own label in `display`.
      return "";
  }
}

function formatCitationDisplay(prefix: DocketPrefix, display: string, plural = false): string {
  const label = canonicalPrefixLabel(prefix, plural);
  return label ? `${label} ${display}` : display;
}

function normalizeToken(raw: string): string {
  return raw
    .trim()
    .replace(/[–—]/g, "-")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, "-")
    .toUpperCase();
}

/**
 * Expands a single docket token into one or more canonical keys.
 * Handles:
 * - "L-12345" -> ["GR:L-12345"]
 * - "123456-58" / "123456–123458" -> ["GR:123456", "GR:123457", "GR:123458"]
 * - "L-12345–47" -> ["GR:L-12345", "GR:L-12346", "GR:L-12347"]
 * - "22-09-01-SC" (AM) -> ["AM:22-09-01-SC"] (not expanded as a numeric range)
 */
function expandDocketToken(
  prefix: DocketPrefix,
  rawToken: string
): { canonical: string; display: string }[] {
  const cleaned = normalizeToken(rawToken);
  if (!cleaned) return [];

  // Administrative matters like 22-09-01-SC or RTJ-15-2417 are never numeric ranges.
  if (prefix !== "AM") {
    const rangeMatch = cleaned.match(/^((?:[A-Z]{1,4}-)?)(\d+)-(\d+)$/);
    if (rangeMatch) {
      const lead = rangeMatch[1] ?? "";
      const startStr = rangeMatch[2];
      const endPart = rangeMatch[3];
      const startNum = Number(startStr);

      let endStr = endPart;
      if (endPart.length < startStr.length) {
        endStr = `${startStr.slice(0, startStr.length - endPart.length)}${endPart}`;
      }
      const endNum = Number(endStr);

      if (
        Number.isSafeInteger(startNum) &&
        Number.isSafeInteger(endNum) &&
        endNum >= startNum
      ) {
        const spanSize = endNum - startNum + 1;
        if (spanSize <= MAX_RANGE_EXPANSION) {
          const items: { canonical: string; display: string }[] = [];
          for (let n = startNum; n <= endNum; n++) {
            const display = `${lead}${n}`;
            items.push({ canonical: `${prefix}:${display}`, display });
          }
          return items;
        }
        return [
          { canonical: `${prefix}:${lead}${startStr}`, display: `${lead}${startStr}` },
          { canonical: `${prefix}:${lead}${endStr}`, display: `${lead}${endStr}` },
        ];
      }
    }
  }

  return [{ canonical: `${prefix}:${cleaned}`, display: cleaned }];
}

export function extractCitationSpans(text: string): ExtractedCitationSpan[] {
  const spans: ExtractedCitationSpan[] = [];
  CITATION_SPAN_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = CITATION_SPAN_RE.exec(text)) !== null) {
    const prefix = normalizePrefix(match[1]);
    const hasPunctuation = Boolean(match[2] || match[4]);
    const hasLabel = Boolean(match[3]);
    const listPart = match[5];
    const rawTokens = listPart
      .split(/\s*,\s*(?:and\s+)?|\s*&\s*|\s+and\s+/i)
      .map((s) => s.trim())
      .filter(Boolean);

    if (!hasLabel && !hasPunctuation) {
      const firstToken = rawTokens[0] ?? "";
      const looksLikeGrDocket = prefix === "GR" && /^(?:L-?)?\d{4,}/i.test(firstToken);
      const looksLikeAdminDocket = /^\d{2}-\d{1,2}-\d/.test(firstToken);
      if (!looksLikeGrDocket && !looksLikeAdminDocket) continue;
    }

    const items: { canonical: string; display: string }[] = [];
    for (const token of rawTokens) {
      items.push(...expandDocketToken(prefix, token));
    }

    if (items.length > 0) {
      spans.push({
        raw: match[0],
        start: match.index,
        end: match.index + match[0].length,
        prefix,
        prefixLabel: match[1],
        items,
      });
    }
  }

  for (const reporterMatch of text.matchAll(REPORTER_SPAN_RE)) {
    const volume = reporterMatch[1];
    const isScra = reporterMatch[2].toUpperCase().startsWith("SCRA");
    const page = reporterMatch[3];
    const prefix: DocketPrefix = isScra ? "SCRA" : "PHIL";
    const raw = reporterMatch[0];
    const start = reporterMatch.index ?? 0;
    spans.push({
      raw,
      start,
      end: start + raw.length,
      prefix,
      prefixLabel: isScra ? "SCRA" : "Phil.",
      items: [
        {
          canonical: `${prefix}:${volume}:${page}`,
          display: `${volume} ${isScra ? "SCRA" : "Phil."} ${page}`,
        },
      ],
    });
  }

  for (const udkMatch of text.matchAll(UDK_SPAN_RE)) {
    const raw = udkMatch[0];
    const token = normalizeToken(raw);
    const start = udkMatch.index ?? 0;
    spans.push({
      raw,
      start,
      end: start + raw.length,
      prefix: "UDK",
      prefixLabel: "UDK",
      items: [
        {
          canonical: `UDK:${token.replace(/^UDK-?/, "")}`,
          display: token,
        },
      ],
    });
  }

  for (const ocaMatch of text.matchAll(OCA_IPI_SPAN_RE)) {
    const raw = ocaMatch[0];
    const token = normalizeToken(ocaMatch[1]);
    const start = ocaMatch.index ?? 0;
    spans.push({
      raw,
      start,
      end: start + raw.length,
      prefix: "OCA-IPI",
      prefixLabel: "OCA IPI",
      items: [
        {
          canonical: `OCA-IPI:${token}`,
          display: `OCA IPI No. ${token}`,
        },
      ],
    });
  }

  spans.sort((a, b) => a.start - b.start);
  const unique: ExtractedCitationSpan[] = [];
  for (const span of spans) {
    const previous = unique[unique.length - 1];
    if (previous && span.start < previous.end) continue;
    unique.push(span);
  }
  return unique;
}

export function extractCanonicalCitations(text: string): Set<string> {
  const set = new Set<string>();
  for (const span of extractCitationSpans(text)) {
    for (const item of span.items) {
      set.add(item.canonical);
    }
  }
  return set;
}

// ---------- case names ----------

const LEFT_WORD = "(?:[A-Z][\\p{L}'’.-]*|&|of|the|de|del|dela|la|los|and|for)";
// No "and" on the right: "Tan-Andal v. Andal and Republic v. Manalo" is two cases, not one.
const RIGHT_WORD = "(?:[A-Z][\\p{L}'’-]*|of|the|de|del|dela|la)";
const CASE_CONNECTOR = "(?:Versus|versus|VS|Vs|vs|V|v)";
const CASE_NAME_RE = new RegExp(
  `\\b([A-Z][\\p{L}'’.-]*(?:,?\\s+${LEFT_WORD}){0,9})\\s+(${CASE_CONNECTOR})\\.?\\s+((?:the\\s+|Hon\\.?\\s+)?[A-Z][\\p{L}'’-]*(?:\\s+${RIGHT_WORD}(?=[\\s,.;:)\\]]|$)){0,7})`,
  "gu"
);
// Special proceedings and administrative case captions with no "v." connector.
const IN_RE_CASE_RE = new RegExp(
  `\\b(In\\s+re|Matter\\s+of)\\s*:?\\s*([A-Z][\\p{L}'’.-]*(?:\\s+(?:[A-Z][\\p{L}'’-]*|of|the|de|del|dela|la|and)){0,9})`,
  "gu"
);
const SENTENCE_BREAK = /(?<!\b(?:Inc|Corp|Co|Jr|Sr|Ltd|Phils|Sps|Atty|Dr|Hon|Bros|St|Sta|Sto|[A-Z]))\.\s+/g;
const LEAD_IN =
  /^(?:(?:In|See|Under|Per|As|And|The|Citing|Following|Applying|Unlike|Also|But|Thus|Hence|Compare|Case|Ruling|Doctrine|Court|Supreme|Yes|No|of|for|the|and|in|SC)[.,]?\s+)+/;
const USUAL_PARTIES =
  /^(?:people|republic|estate|heirs|spouses|sps|commissioner|secretary|office|city|province|municipality|court|ombudsman|sandiganbayan|nlrc|cir|comelec|coa|bir|doj|gsis|sss|senate|bank|ca|iac)$/;

interface CaseNameSpan {
  start: number;
  end: number;
  display: string;
  /** First word of each party, so "People of the Philippines v. Genosa" matches "People v. Genosa". */
  canonical: string;
}

/** Drops whatever precedes the case name: an earlier sentence, "In", "Labor Code and". */
function trimToParty(left: string): string {
  let party = left;
  for (const match of left.matchAll(SENTENCE_BREAK)) party = left.slice(match.index + match[0].length);
  const lastAnd = party.lastIndexOf(" and ");
  if (lastAnd >= 0) party = party.slice(lastAnd + 5);
  return party.replace(LEAD_IN, "");
}

const partyKey = (party: string) =>
  party
    .toLowerCase()
    .replace(/^(?:the|hon\.?)\s+/, "")
    .split(/\s+/)[0]
    .replace(/[^\p{L}]/gu, "");

let cachedCommonWords: Set<string> | null = null;
/** Words our own materials use in lower case: "void", "mandatory", "recidivism". */
function getCommonWords(): Set<string> {
  if (cachedCommonWords) return cachedCommonWords;
  const words = new Set<string>();
  const texts = [
    ...sampleQuestions.flatMap((q) => [q.factPattern, q.suggestedAnswer ?? "", ...q.controllingDoctrines.map((d) => d.summary)]),
    ...PH_CODALS.flatMap((c) => [c.content, c.keyTakeaway]),
    ...safeGetCorpusEntries().map((e) => e.promptText),
  ];
  for (const text of texts) for (const [word] of text.matchAll(/\b\p{Ll}{3,}\b/gu)) words.add(word);
  cachedCommonWords = words;
  return words;
}

/** "Void vs. Voidable" contrasts two concepts. "Genosa vs. Santos" is a case. */
function isConceptContrast(connector: string, leftKey: string, rightKey: string): boolean {
  if (connector === "v" || USUAL_PARTIES.test(leftKey) || USUAL_PARTIES.test(rightKey)) return false;
  const common = getCommonWords();
  return common.has(leftKey) || common.has(rightKey);
}

export function extractCaseNames(text: string): CaseNameSpan[] {
  const spans: CaseNameSpan[] = [];
  for (const match of text.matchAll(CASE_NAME_RE)) {
    const party = trimToParty(match[1]);
    const leftKey = partyKey(party);
    const rightKey = partyKey(match[3]);
    const connector = match[2].toLowerCase();
    if (!leftKey || !rightKey || isConceptContrast(connector, leftKey, rightKey)) continue;
    const start = match.index + match[1].length - party.length;
    const end = match.index + match[0].length;
    spans.push({ start, end, display: text.slice(start, end), canonical: `case:${leftKey}|${rightKey}` });
  }
  for (const match of text.matchAll(IN_RE_CASE_RE)) {
    const lead = match[1].toLowerCase().replace(/\s+/g, "");
    const name = match[2].trim();
    const nameKey = partyKey(name);
    if (!nameKey) continue;
    const start = match.index;
    const end = match.index + match[0].length;
    spans.push({
      start,
      end,
      display: text.slice(start, end).trim(),
      canonical: `case:${lead}|${nameKey}`,
    });
  }
  spans.sort((a, b) => a.start - b.start);
  const unique: CaseNameSpan[] = [];
  for (const span of spans) {
    const previous = unique[unique.length - 1];
    if (previous && span.start < previous.end) continue;
    unique.push(span);
  }
  return unique;
}

/** Shown in place of a case we cannot find in our own materials, so the gap is visible and honest. */
export const UNVERIFIED_CASE_MARK = "[case name removed: not verified]";

let cachedBaseAllowlist: Set<string> | null = null;

function safeGetCorpusEntries() {
  try {
    return getCorpusEntries();
  } catch {
    return [];
  }
}

export function getBaseCitationAllowlist(): Set<string> {
  if (cachedBaseAllowlist) return cachedBaseAllowlist;

  const allowed = new Set<string>();
  const addFrom = (text: string | null | undefined) => {
    if (!text) return;
    for (const key of extractCanonicalCitations(text)) {
      allowed.add(key);
    }
    for (const { canonical } of extractCaseNames(text)) {
      allowed.add(canonical);
    }
  };

  for (const q of sampleQuestions) {
    addFrom(q.barBasis);
    addFrom(q.factPattern);
    addFrom(q.questionPrompt);
    addFrom(q.suggestedAnswer);
    for (const d of q.controllingDoctrines) {
      addFrom(d.citation);
      addFrom(d.summary);
    }
  }

  for (const c of PH_CODALS) {
    addFrom(c.codeName);
    addFrom(c.articleNumber);
    addFrom(c.title);
    addFrom(c.content);
    addFrom(c.keyTakeaway);
    addFrom(c.cutOffLabel);
  }

  for (const entry of safeGetCorpusEntries()) {
    addFrom(entry.promptText);
    addFrom(entry.syllabusTopic);
  }

  cachedBaseAllowlist = allowed;
  return allowed;
}

export function resetCitationAllowlistCache(): void {
  cachedBaseAllowlist = null;
  cachedCommonWords = null;
}

export function buildCitationAllowlist(extraAllowedTexts: string[] = []): Set<string> {
  const allowed = new Set(getBaseCitationAllowlist());
  for (const text of extraAllowedTexts) {
    if (!text) continue;
    for (const key of extractCanonicalCitations(text)) {
      allowed.add(key);
    }
    for (const { canonical } of extractCaseNames(text)) {
      allowed.add(canonical);
    }
  }
  return allowed;
}

export interface DisallowedCitation {
  canonical: string;
  display: string;
}

export function findDisallowedCitationsInStrings(
  texts: string[],
  allowed: Set<string>
): DisallowedCitation[] {
  const seen = new Set<string>();
  const offending: DisallowedCitation[] = [];

  for (const text of texts) {
    for (const span of extractCitationSpans(text)) {
      for (const item of span.items) {
        if (!allowed.has(item.canonical) && !seen.has(item.canonical)) {
          seen.add(item.canonical);
          offending.push({
            canonical: item.canonical,
            display: formatCitationDisplay(span.prefix, item.display, false),
          });
        }
      }
    }
    for (const { canonical, display } of extractCaseNames(text)) {
      if (!allowed.has(canonical) && !seen.has(canonical)) {
        seen.add(canonical);
        offending.push({ canonical, display });
      }
    }
  }

  return offending;
}

function cleanupPunctuation(text: string): string {
  return text
    .replace(/\(\s*[,;:.·–-]*\s*\)/g, "")
    .replace(/\[\s*[,;:.·–-]*\s*\]/g, "")
    .replace(/,\s*,+/g, ",")
    .replace(/\(\s*,\s*/g, "(")
    .replace(/\s*,\s*\)/g, ")")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .trim();
}

function stripDisallowedCaseNames(text: string, allowed: Set<string>): string {
  let result = "";
  let cursor = 0;
  for (const span of extractCaseNames(text)) {
    if (allowed.has(span.canonical)) continue;
    result += text.slice(cursor, span.start) + UNVERIFIED_CASE_MARK;
    cursor = span.end;
  }
  return result + text.slice(cursor);
}

/** Removes docket numbers and case names that are not in `allowed`. */
export function stripDisallowedCitations(
  text: string,
  allowed: Set<string>
): string {
  return stripDisallowedCaseNames(stripDisallowedDockets(text, allowed), allowed);
}

function stripDisallowedDockets(
  text: string,
  allowed: Set<string>
): string {
  const spans = extractCitationSpans(text);
  if (spans.length === 0) return text;

  let result = "";
  let cursor = 0;

  for (const span of spans) {
    const kept = span.items.filter((item) => allowed.has(item.canonical));
    if (kept.length === span.items.length) {
      continue;
    }

    result += text.slice(cursor, span.start);
    if (kept.length > 0) {
      const label = canonicalPrefixLabel(span.prefix, kept.length > 1);
      const joined = kept.map((item) => item.display).join(" & ");
      result += label ? `${label} ${joined}` : joined;
    }
    cursor = span.end;
  }

  if (cursor === 0) return text;
  result += text.slice(cursor);
  return cleanupPunctuation(result);
}

const PROVENANCE_PATTERNS: RegExp[] = [
  /(?:\b(?:from|in|per|based on|adapted from|lifted from|taken from|modeled (?:on|after))\s+)?(?:the\s+)?(?:19|20)\d{2}\s+(?:Philippine\s+|SC\s+|Supreme\s+Court\s+)?Bar\s+(?:Exam(?:ination)?|Question|Problem)s?(?:\s*(?:Q\.?|No\.?|#)\s*\d+)?/gi,
  /(?:\b(?:from|in|per|based on|adapted from|modeled (?:on|after))\s+)?(?:the\s+)?(?:UST\s+)?QuAMTO(?:\s*\(\d{4}(?:[–-]\d{4})?\))?/gi,
  /\bofficial\s+(?:SC|Supreme\s+Court)\s+(?:Bar\s+)?(?:suggested\s+)?(?:answer|question|problem)\b/gi,
];

/**
 * Strips claims that AI-generated material came from a specific Bar year, QuAMTO,
 * or is an official Supreme Court question/answer.
 */
export function stripProvenanceClaims(text: string): string {
  let cleaned = text;
  for (const pattern of PROVENANCE_PATTERNS) {
    cleaned = cleaned.replace(pattern, "");
  }
  return cleanupPunctuation(cleaned);
}

export function collectStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(collectStrings);
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(collectStrings);
  }
  return [];
}

export function transformStrings<T>(
  value: T,
  transform: (input: string) => string
): T {
  if (typeof value === "string") {
    return transform(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => transformStrings(item, transform)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      out[key] = transformStrings(val, transform);
    }
    return out as T;
  }
  return value;
}

export function buildCitationRetryInstruction(
  offending: DisallowedCitation[]
): string {
  const list = offending.map((item) => item.display).join(", ");
  return [
    `CITATION CORRECTION REQUIRED: Your previous draft cited authorities we cannot verify: ${list}.`,
    "Remove every one of them completely. Do NOT substitute another case name, G.R. No., A.M. No., A.C. No., or B.M. No. unless it appears verbatim in the material provided to you.",
    "Cite exact Philippine codal articles, Rules of Court sections, or settled doctrinal names instead.",
  ].join("\n");
}
