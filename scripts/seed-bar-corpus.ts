import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { BarCorpusEntry } from "../src/lib/types/domain";
import {
  listQuamtoDataFiles,
  QUAMTO_LICENSE_FILE,
  requireQuamtoGate,
  type QuamtoGateEnv,
} from "./lib/quamto-license";

const EMBEDDING_DIM = 768;
const DEFAULT_EMBEDDING_MODEL = "gemini-embedding-001";
const UPSERT_BATCH_SIZE = 100;
const EMBED_BATCH_SIZE = 16;
const EMBED_BATCH_DELAY_MS = 400;
const MAX_EMBED_RETRIES = 4;

export const barCorpusEntrySchema: z.ZodType<BarCorpusEntry> = z
  .object({
    id: z.string().min(1).max(120),
    sourceType: z.enum(["SC_BAR", "QUAMTO", "PRACTICE_LAB"]),
    spjiSubjectId: z.enum([
      "political",
      "commercial-tax",
      "civil",
      "labor",
      "criminal",
      "remedial-ethics",
    ]),
    subject: z.string().min(1).max(200),
    barYear: z.number().int().min(1900).max(2100).nullable(),
    questionNumber: z.number().int().min(1).nullable(),
    syllabusTopic: z.string().max(400).nullable(),
    promptText: z.string().min(1),
    sourceUrl: z.string().url().nullable(),
    sourceLabel: z.string().min(1).max(200),
    contentHash: z
      .string()
      .regex(/^[a-f0-9]{64}$/i, "contentHash must be a 64-character sha256 hex digest"),
  })
  .superRefine((row, ctx) => {
    if (row.sourceType === "SC_BAR") {
      if (row.barYear === null) {
        ctx.addIssue({
          code: "custom",
          path: ["barYear"],
          message: "SC_BAR rows require barYear",
        });
      }
      if (row.questionNumber === null) {
        ctx.addIssue({
          code: "custom",
          path: ["questionNumber"],
          message: "SC_BAR rows require questionNumber",
        });
      }
      if (!row.sourceUrl) {
        ctx.addIssue({
          code: "custom",
          path: ["sourceUrl"],
          message: "SC_BAR rows require sourceUrl",
        });
      }
    }
  });

export interface CliOptions {
  dryRun: boolean;
  embed: boolean;
  help: boolean;
}

export function parseCliArgs(argv: readonly string[]): CliOptions {
  const options: CliOptions = {
    dryRun: false,
    embed: false,
    help: false,
  };

  for (const arg of argv) {
    if (arg === "--dry-run") {
      options.dryRun = true;
    } else if (arg === "--embed") {
      options.embed = true;
    } else if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else {
      throw new Error(`Unknown flag: ${arg}. Supported flags: --dry-run, --embed, --help`);
    }
  }

  return options;
}

/**
 * L2-normalizes an embedding vector so cosine distance on truncated (< 3072) dimensions
 * from `gemini-embedding-001` produces unit-length vectors.
 */
export function l2Normalize(values: readonly number[]): number[] {
  let sumSquares = 0;
  for (const value of values) {
    if (!Number.isFinite(value)) {
      throw new Error("Embedding vector contains non-finite value.");
    }
    sumSquares += value * value;
  }

  const norm = Math.sqrt(sumSquares);
  if (norm === 0) {
    throw new Error("Cannot L2-normalize a zero-magnitude embedding vector.");
  }

  return values.map((value) => value / norm);
}

export function formatPgVector(values: readonly number[]): string {
  return `[${values.join(",")}]`;
}

export interface LoadedCorpus {
  files: string[];
  entries: BarCorpusEntry[];
}

function extractRawItems(parsed: unknown, filePath: string): unknown[] {
  if (Array.isArray(parsed)) {
    return parsed;
  }
  if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.entries)) return obj.entries;
    if (Array.isArray(obj.questions)) return obj.questions;
  }
  throw new Error(
    `Expected a JSON array (or { entries } / { questions }) in ${filePath}.`
  );
}

export function loadCorpusFiles(
  rootDir: string,
  env: QuamtoGateEnv = process.env
): LoadedCorpus {
  const scBarDir = path.join(rootDir, "data", "bar-corpus", "sc-bar");
  const quamtoDir = path.join(rootDir, "data", "bar-corpus", "quamto");

  const files: string[] = [];
  if (existsSync(scBarDir)) {
    files.push(
      ...readdirSync(scBarDir)
        .filter((name) => name.endsWith(".json"))
        .sort()
        .map((name) => path.join(scBarDir, name))
    );
  }

  const quamtoFiles = listQuamtoDataFiles(quamtoDir);
  if (quamtoFiles.length > 0) {
    requireQuamtoGate(path.join(quamtoDir, QUAMTO_LICENSE_FILE), "seed", env);
    files.push(...quamtoFiles.map((name) => path.join(quamtoDir, name)));
  }

  const entries: BarCorpusEntry[] = [];
  const seenIds = new Map<string, string>();
  const seenHashes = new Map<string, string>();

  for (const filePath of files) {
    const rawText = readFileSync(filePath, "utf8");
    const parsed: unknown = JSON.parse(rawText);
    const items = extractRawItems(parsed, filePath);

    items.forEach((item, index) => {
      const result = barCorpusEntrySchema.safeParse(item);
      if (!result.success) {
        const issues = result.error.issues
          .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
          .join("; ");
        throw new Error(
          `Validation failed in ${path.relative(rootDir, filePath)}[${index}]: ${issues}`
        );
      }

      const entry = result.data;
      const existingIdFile = seenIds.get(entry.id);
      if (existingIdFile) {
        throw new Error(
          `Duplicate corpus entry id "${entry.id}" in ${path.relative(rootDir, filePath)} (already seen in ${existingIdFile}).`
        );
      }
      seenIds.set(entry.id, path.relative(rootDir, filePath));

      const existingHashId = seenHashes.get(entry.contentHash);
      if (existingHashId) {
        throw new Error(
          `Duplicate contentHash for "${entry.id}" in ${path.relative(rootDir, filePath)} (matches "${existingHashId}").`
        );
      }
      seenHashes.set(entry.contentHash, entry.id);

      entries.push(entry);
    });
  }

  return { files, entries };
}

interface BarQuestionUpsertRow {
  id: string;
  source_type: BarCorpusEntry["sourceType"];
  spji_subject_id: BarCorpusEntry["spjiSubjectId"];
  subject: string;
  bar_year: number | null;
  question_number: number | null;
  syllabus_topic: string | null;
  prompt_text: string;
  source_url: string | null;
  source_label: string;
  content_hash: string;
  owner_id: null;
}

function toDbRow(entry: BarCorpusEntry): BarQuestionUpsertRow {
  return {
    id: entry.id,
    source_type: entry.sourceType,
    spji_subject_id: entry.spjiSubjectId,
    subject: entry.subject,
    bar_year: entry.barYear,
    question_number: entry.questionNumber,
    syllabus_topic: entry.syllabusTopic,
    prompt_text: entry.promptText,
    source_url: entry.sourceUrl,
    source_label: entry.sourceLabel,
    content_hash: entry.contentHash,
    owner_id: null,
  };
}

function rowsEqual(
  existing: Omit<BarQuestionUpsertRow, "owner_id">,
  incoming: BarQuestionUpsertRow
): boolean {
  return (
    existing.source_type === incoming.source_type &&
    existing.spji_subject_id === incoming.spji_subject_id &&
    existing.subject === incoming.subject &&
    existing.bar_year === incoming.bar_year &&
    existing.question_number === incoming.question_number &&
    existing.syllabus_topic === incoming.syllabus_topic &&
    existing.prompt_text === incoming.prompt_text &&
    existing.source_url === incoming.source_url &&
    existing.source_label === incoming.source_label &&
    existing.content_hash === incoming.content_hash
  );
}

function loadLocalEnvFile(rootDir: string): void {
  const envLocalPath = path.join(rootDir, ".env.local");
  if (!existsSync(envLocalPath)) {
    return;
  }
  if (typeof process.loadEnvFile === "function") {
    process.loadEnvFile(envLocalPath);
  }
}

function printSummary(loaded: LoadedCorpus): void {
  const bySource: Record<string, number> = {};
  const bySubject: Record<string, number> = {};

  for (const entry of loaded.entries) {
    bySource[entry.sourceType] = (bySource[entry.sourceType] ?? 0) + 1;
    bySubject[entry.spjiSubjectId] = (bySubject[entry.spjiSubjectId] ?? 0) + 1;
  }

  console.log(`Files read: ${loaded.files.length}`);
  console.log(`Valid entries: ${loaded.entries.length}`);
  if (Object.keys(bySource).length > 0) {
    console.log(
      `By source: ${Object.entries(bySource)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}=${v}`)
        .join(", ")}`
    );
  }
  if (Object.keys(bySubject).length > 0) {
    console.log(
      `By subject: ${Object.entries(bySubject)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}=${v}`)
        .join(", ")}`
    );
  }
}

async function fetchExistingSharedRows(
  supabase: SupabaseClient
): Promise<Map<string, Omit<BarQuestionUpsertRow, "owner_id">>> {
  const existing = new Map<string, Omit<BarQuestionUpsertRow, "owner_id">>();
  const pageSize = 1000;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("bar_questions")
      .select(
        "id, source_type, spji_subject_id, subject, bar_year, question_number, syllabus_topic, prompt_text, source_url, source_label, content_hash"
      )
      .is("owner_id", null)
      .range(offset, offset + pageSize - 1);

    if (error) {
      throw new Error(`Failed to fetch existing bar_questions: ${error.message}`);
    }

    const rows = (data ?? []) as Omit<BarQuestionUpsertRow, "owner_id">[];
    for (const row of rows) {
      existing.set(row.id, row);
    }

    if (rows.length < pageSize) {
      break;
    }
    offset += pageSize;
  }

  return existing;
}

async function upsertCorpus(
  supabase: SupabaseClient,
  entries: BarCorpusEntry[]
): Promise<{ upserted: number; unchanged: number }> {
  const existing = await fetchExistingSharedRows(supabase);
  const toUpsert: BarQuestionUpsertRow[] = [];
  let unchanged = 0;

  for (const entry of entries) {
    const incoming = toDbRow(entry);
    const current = existing.get(entry.id);
    if (current && rowsEqual(current, incoming)) {
      unchanged += 1;
      continue;
    }
    toUpsert.push(incoming);
  }

  for (let i = 0; i < toUpsert.length; i += UPSERT_BATCH_SIZE) {
    const batch = toUpsert.slice(i, i + UPSERT_BATCH_SIZE);
    const { error } = await supabase
      .from("bar_questions")
      .upsert(batch, { onConflict: "id" });

    if (error) {
      throw new Error(
        `Failed to upsert batch ${i}-${i + batch.length - 1}: ${error.message}`
      );
    }
  }

  return { upserted: toUpsert.length, unchanged };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(cause: unknown): boolean {
  if (!(cause instanceof Error)) return false;
  const status = (cause as { status?: number }).status;
  if (status === 429 || (typeof status === "number" && status >= 500)) {
    return true;
  }
  const message = cause.message.toLowerCase();
  return (
    message.includes("429") ||
    message.includes("rate limit") ||
    message.includes("resource_exhausted") ||
    message.includes("unavailable") ||
    message.includes("timeout") ||
    message.includes("econnreset") ||
    message.includes("fetch failed")
  );
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (cause) {
      attempt += 1;
      if (attempt > MAX_EMBED_RETRIES || !isRetryableError(cause)) {
        throw cause;
      }
      const backoffMs = Math.min(1000 * 2 ** (attempt - 1), 16_000) + Math.floor(Math.random() * 250);
      console.warn(
        `Transient embedding error (attempt ${attempt}/${MAX_EMBED_RETRIES}); retrying in ${backoffMs}ms...`
      );
      await sleep(backoffMs);
    }
  }
}

interface UnembeddedRow {
  id: string;
  subject: string;
  syllabus_topic: string | null;
  prompt_text: string;
}

async function fetchUnembeddedRows(
  supabase: SupabaseClient
): Promise<UnembeddedRow[]> {
  const rows: UnembeddedRow[] = [];
  const pageSize = 500;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase
      .from("bar_questions")
      .select("id, subject, syllabus_topic, prompt_text")
      .is("owner_id", null)
      .is("embedding", null)
      .order("id", { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) {
      throw new Error(`Failed to query unembedded rows: ${error.message}`);
    }

    const page = (data ?? []) as UnembeddedRow[];
    rows.push(...page);
    if (page.length < pageSize) {
      break;
    }
    offset += pageSize;
  }

  return rows;
}

function buildEmbeddingText(row: UnembeddedRow): string {
  return [row.subject, row.syllabus_topic, row.prompt_text]
    .filter((part): part is string => Boolean(part && part.trim().length > 0))
    .join("\n\n");
}

async function embedMissingRows(
  supabase: SupabaseClient,
  geminiApiKey: string,
  embeddingModel: string
): Promise<number> {
  const missing = await fetchUnembeddedRows(supabase);
  if (missing.length === 0) {
    console.log("Embeddings: all shared rows already have embeddings.");
    return 0;
  }

  console.log(
    `Embeddings: generating ${EMBEDDING_DIM}-dim vectors for ${missing.length} rows using ${embeddingModel}...`
  );

  const ai = new GoogleGenAI({ apiKey: geminiApiKey });
  const supportsBatchList = embeddingModel === "gemini-embedding-001";
  let embeddedCount = 0;

  for (let i = 0; i < missing.length; i += EMBED_BATCH_SIZE) {
    const batch = missing.slice(i, i + EMBED_BATCH_SIZE);
    const texts = batch.map(buildEmbeddingText);

    const vectors: number[][] = [];
    if (supportsBatchList) {
      const response = await withRetry(() =>
        ai.models.embedContent({
          model: embeddingModel,
          contents: texts,
          config: {
            outputDimensionality: EMBEDDING_DIM,
            taskType: "RETRIEVAL_DOCUMENT",
          },
        })
      );

      const embeddings = response.embeddings ?? [];
      if (embeddings.length !== batch.length) {
        throw new Error(
          `Expected ${batch.length} embeddings from ${embeddingModel}, received ${embeddings.length}.`
        );
      }

      for (const emb of embeddings) {
        const values = emb.values ?? [];
        if (values.length !== EMBEDDING_DIM) {
          throw new Error(
            `Expected ${EMBEDDING_DIM} dimensions, received ${values.length}.`
          );
        }
        vectors.push(l2Normalize(values));
      }
    } else {
      for (const text of texts) {
        const response = await withRetry(() =>
          ai.models.embedContent({
            model: embeddingModel,
            contents: text,
            config: {
              outputDimensionality: EMBEDDING_DIM,
            },
          })
        );
        const values = response.embeddings?.[0]?.values ?? [];
        if (values.length !== EMBEDDING_DIM) {
          throw new Error(
            `Expected ${EMBEDDING_DIM} dimensions, received ${values.length}.`
          );
        }
        vectors.push(l2Normalize(values));
      }
    }

    for (let j = 0; j < batch.length; j += 1) {
      const { error } = await supabase
        .from("bar_questions")
        .update({ embedding: formatPgVector(vectors[j]) })
        .eq("id", batch[j].id);

      if (error) {
        throw new Error(
          `Failed to store embedding for ${batch[j].id}: ${error.message}`
        );
      }
      embeddedCount += 1;
    }

    if (i + EMBED_BATCH_SIZE < missing.length) {
      await sleep(EMBED_BATCH_DELAY_MS);
    }
  }

  console.log(`Embeddings updated: ${embeddedCount}`);
  return embeddedCount;
}

async function main(): Promise<void> {
  const rootDir = process.cwd();
  loadLocalEnvFile(rootDir);

  const options = parseCliArgs(process.argv.slice(2));
  if (options.help) {
    console.log(
      "Usage: npx tsx scripts/seed-bar-corpus.ts [--dry-run] [--embed]\n" +
        "  --dry-run  Validate corpus JSON files and print counts without touching the database.\n" +
        "  --embed    Generate 768-dim L2-normalized embeddings for rows without one."
    );
    return;
  }

  const loaded = loadCorpusFiles(rootDir);
  printSummary(loaded);

  if (options.dryRun) {
    console.log("Dry run complete. No database writes were performed.");
    return;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim();

  const missingVars: string[] = [];
  if (!supabaseUrl) missingVars.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!serviceRoleKey) {
    missingVars.push("SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY)");
  }

  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  if (options.embed && !geminiApiKey) {
    missingVars.push("GEMINI_API_KEY");
  }

  if (missingVars.length > 0) {
    console.error(
      `Missing required environment variable(s): ${missingVars.join(", ")}.\n` +
        "Add them to .env.local or pass --dry-run to validate files without keys."
    );
    process.exitCode = 1;
    return;
  }

  const supabase = createClient(supabaseUrl!, serviceRoleKey!, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  if (loaded.entries.length > 0) {
    const { upserted, unchanged } = await upsertCorpus(supabase, loaded.entries);
    console.log(`Upserted: ${upserted}, unchanged: ${unchanged}`);
  } else {
    console.log("No corpus entries found to upsert.");
  }

  if (options.embed) {
    const embeddingModel =
      process.env.GEMINI_EMBEDDING_MODEL?.trim() || DEFAULT_EMBEDDING_MODEL;
    await embedMissingRows(supabase, geminiApiKey!, embeddingModel);
  }
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  main().catch((cause) => {
    const message = cause instanceof Error ? cause.message : String(cause);
    console.error(`Seed failed: ${message}`);
    process.exitCode = 1;
  });
}
