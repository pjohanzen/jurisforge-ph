import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { BarCorpusEntry, ExamQuestion } from "@/lib/types/domain";
import { splitCall } from "./split-call";

const CORPUS_SUBDIRS = ["sc-bar", "quamto"] as const;

let cachedEntries: readonly BarCorpusEntry[] | null = null;
let cachedById: ReadonlyMap<string, BarCorpusEntry> | null = null;

function resolveCorpusRoot(): string {
  return path.join(process.cwd(), "data", "bar-corpus");
}

function loadFromDisk(): {
  entries: readonly BarCorpusEntry[];
  byId: ReadonlyMap<string, BarCorpusEntry>;
} {
  const root = resolveCorpusRoot();
  const collected: BarCorpusEntry[] = [];

  for (const subdir of CORPUS_SUBDIRS) {
    const dir = path.join(root, subdir);
    if (!fs.existsSync(dir)) continue;

    const files = fs
      .readdirSync(dir)
      .filter((name) => name.endsWith(".json"))
      .sort((a, b) => a.localeCompare(b));

    for (const file of files) {
      const fullPath = path.join(dir, file);
      const parsed: unknown = JSON.parse(fs.readFileSync(fullPath, "utf8"));
      if (!Array.isArray(parsed)) continue;
      for (const row of parsed as BarCorpusEntry[]) {
        collected.push(row);
      }
    }
  }

  collected.sort((a, b) => a.id.localeCompare(b.id));

  const byId = new Map<string, BarCorpusEntry>();
  for (const entry of collected) {
    byId.set(entry.id, entry);
  }

  return { entries: collected, byId };
}

function ensureLoaded(): {
  entries: readonly BarCorpusEntry[];
  byId: ReadonlyMap<string, BarCorpusEntry>;
} {
  if (cachedEntries === null || cachedById === null) {
    const loaded = loadFromDisk();
    cachedEntries = loaded.entries;
    cachedById = loaded.byId;
  }
  return { entries: cachedEntries, byId: cachedById };
}

/**
 * Returns every BarCorpusEntry stored under data/bar-corpus/{sc-bar,quamto}/*.json.
 * Reads from disk once per server process and caches the result in memory.
 */
export function getCorpusEntries(): readonly BarCorpusEntry[] {
  return ensureLoaded().entries;
}

/** Looks up a single BarCorpusEntry by its stable id (O(1) after initial load). */
export function getCorpusEntryById(id: string): BarCorpusEntry | undefined {
  return ensureLoaded().byId.get(id);
}

/**
 * Converts a verbatim BarCorpusEntry into an ExamQuestion ready for the simulator UI.
 * Never sets `suggestedAnswer` (the Supreme Court does not publish official answers).
 */
export function toExamQuestion(entry: BarCorpusEntry): ExamQuestion {
  const { factPattern, questionPrompt } = splitCall(entry.promptText);
  const cutOffLabel =
    entry.barYear !== null
      ? `Law as of the ${entry.barYear} Bar cut-off`
      : "Law as of the Bar cut-off";

  const question: ExamQuestion = {
    id: entry.id,
    spjiSubjectId: entry.spjiSubjectId,
    subject: entry.subject,
    topic: entry.syllabusTopic ?? entry.subject,
    yearLevel: "Bar",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel,
    sourceType: entry.sourceType,
    sourceLabel: entry.sourceLabel,
    factPattern,
    questionPrompt,
    controllingDoctrines: [],
    materialFacts: [],
    timeLimitSeconds: 720,
  };

  if (entry.sourceUrl !== null) {
    question.sourceUrl = entry.sourceUrl;
  }
  if (entry.barYear !== null) {
    question.barYear = entry.barYear;
  }
  if (entry.questionNumber !== null) {
    question.questionNumber = entry.questionNumber;
  }

  return question;
}
