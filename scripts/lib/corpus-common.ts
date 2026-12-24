import crypto from "node:crypto";
import type { SpjiSubjectId } from "../../src/lib/types/domain";

export const SC_BASE_URL = "https://sc.judiciary.gov.ph";

export const SPJI_SUBJECT_IDS: readonly SpjiSubjectId[] = [
  "political",
  "commercial-tax",
  "civil",
  "labor",
  "criminal",
  "remedial-ethics",
] as const;

export const SPJI_SHORT_LABEL: Record<SpjiSubjectId, string> = {
  political: "Political Law",
  "commercial-tax": "Commercial & Tax",
  civil: "Civil Law",
  labor: "Labor Law",
  criminal: "Criminal Law",
  "remedial-ethics": "Remedial & Ethics",
};

export function isSpjiSubjectId(value: string): value is SpjiSubjectId {
  return (SPJI_SUBJECT_IDS as readonly string[]).includes(value);
}

/**
 * Normalizes whitespace for hashing so equivalent prompt texts always hash identically.
 * Collapses runs of spaces/tabs, trims lines, normalizes CRLF -> LF, and collapses 3+ newlines to 2.
 */
export function normalizeForHash(promptText: string): string {
  return promptText
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** sha256 hex of the whitespace-normalised promptText (per BarCorpusEntry contract). */
export function computeContentHash(promptText: string): string {
  return crypto
    .createHash("sha256")
    .update(normalizeForHash(promptText), "utf8")
    .digest("hex");
}

/**
 * Maps a printed Philippine Bar subject name (current 6-subject SPJI or historical 8-subject)
 * onto one of the 6 canonical SpjiSubjectId values. Returns null when unrecognized.
 */
export function mapPrintedSubjectToSpji(subject: string): SpjiSubjectId | null {
  const s = subject.toLowerCase().replace(/\s+/g, " ").trim();
  if (!s) return null;
  if (isSpjiSubjectId(s)) return s;

  if (/\b(remedial|ethics|procedure|practical exercises)\b/.test(s) && !/\b(civil|criminal)\b/.test(s)) {
    return "remedial-ethics";
  }
  if (/\b(political|constitutional|administrative|public international|election law)\b/.test(s)) {
    return "political";
  }
  if (/\b(commercial|mercantile|taxation|tax law|corporation)\b/.test(s)) {
    return "commercial-tax";
  }
  if (/\b(civil|land titles|persons|family|obligations|succession|property)\b/.test(s)) {
    return "civil";
  }
  if (/\b(labor|labour|social legislation)\b/.test(s)) {
    return "labor";
  }
  if (/\b(criminal|penal)\b/.test(s)) {
    return "criminal";
  }
  if (/\b(remedial|legal ethics|judicial ethics)\b/.test(s)) {
    return "remedial-ethics";
  }
  return null;
}

export function padTwo(n: number): string {
  return String(n).padStart(2, "0");
}
