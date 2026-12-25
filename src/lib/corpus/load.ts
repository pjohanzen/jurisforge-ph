import "server-only";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { SC_BAR_CUTOFF_LABEL } from "@/lib/syllabus/ph-subjects";
import type { BarCorpusEntry, ExamQuestion } from "@/lib/types/domain";
import { splitCall } from "./split-call";

/** data/ is copied into the serverless bundle by `outputFileTracingIncludes` in next.config.ts. */
const CORPUS_DIRS = ["sc-bar", "quamto"] as const;
const LICENSE_FILES = new Set(["LICENSE.json", "LICENSE.example.json"]);

const entrySchema = z.object({
  id: z.string().min(1),
  sourceType: z.enum(["SC_BAR", "QUAMTO"]),
  spjiSubjectId: z.enum(["political", "commercial-tax", "civil", "labor", "criminal", "remedial-ethics"]),
  subject: z.string().min(1),
  barYear: z.number().int().nullable(),
  questionNumber: z.number().int().nullable(),
  syllabusTopic: z.string().nullable(),
  promptText: z.string().min(1),
  sourceUrl: z.string().nullable(),
  sourceLabel: z.string().min(1),
  contentHash: z.string().length(64),
});

const MINUTES_PER_ITEM = 12;

let cache: { entries: BarCorpusEntry[]; byId: Map<string, BarCorpusEntry> } | null = null;
let questionCache: Map<string, ExamQuestion> | null = null;

function load() {
  if (cache) return cache;
  const root = path.join(process.cwd(), "data", "bar-corpus");
  const entries: BarCorpusEntry[] = [];
  for (const dir of CORPUS_DIRS) {
    const full = path.join(root, dir);
    if (!existsSync(full)) continue;
    for (const file of readdirSync(full)
      .filter((f) => f.endsWith(".json") && !LICENSE_FILES.has(f))
      .sort()) {
      entries.push(...z.array(entrySchema).parse(JSON.parse(readFileSync(path.join(full, file), "utf8"))));
    }
  }
  if (entries.length === 0) {
    console.error(`[corpus] No Bar questions found in ${root}. Check outputFileTracingIncludes.`);
  }
  cache = { entries, byId: new Map(entries.map((entry) => [entry.id, entry])) };
  return cache;
}

export function getCorpusEntries(): BarCorpusEntry[] {
  return load().entries;
}

export function getCorpusEntry(id: string): BarCorpusEntry | undefined {
  return load().byId.get(id);
}

/** Every corpus question, ready to show. Built once per process. */
export function getCorpusQuestions(): ExamQuestion[] {
  return [...questionsById().values()];
}

export function getCorpusQuestion(id: string): ExamQuestion | undefined {
  return questionsById().get(id);
}

function questionsById(): Map<string, ExamQuestion> {
  questionCache ??= new Map(load().entries.map((entry) => [entry.id, corpusEntryToQuestion(entry)]));
  return questionCache;
}

/**
 * No suggested answer, doctrines or material facts are filled in: the Court publishes none, and
 * anything we added would look official.
 */
export function corpusEntryToQuestion(entry: BarCorpusEntry): ExamQuestion {
  const { factPattern, questionPrompt } = splitCall(entry.promptText);
  return {
    id: entry.id,
    spjiSubjectId: entry.spjiSubjectId,
    subject: entry.subject,
    topic: entry.syllabusTopic ?? (entry.questionNumber ? `Question ${entry.questionNumber}` : entry.subject),
    yearLevel: "Bar Review",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: entry.sourceType,
    sourceLabel: entry.sourceLabel,
    ...(entry.sourceUrl ? { sourceUrl: entry.sourceUrl } : {}),
    ...(entry.barYear !== null ? { barYear: entry.barYear } : {}),
    ...(entry.questionNumber !== null ? { questionNumber: entry.questionNumber } : {}),
    factPattern,
    questionPrompt,
    controllingDoctrines: [],
    materialFacts: [],
    timeLimitSeconds: MINUTES_PER_ITEM * 60,
  };
}
