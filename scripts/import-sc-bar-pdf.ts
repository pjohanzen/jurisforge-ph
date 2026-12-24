#!/usr/bin/env tsx
/**
 * Official Supreme Court of the Philippines Bar Exam PDF importer.
 *
 * Modes:
 *   npx tsx scripts/import-sc-bar-pdf.ts
 *     Processes all official SC Bar questionnaire PDFs listed in data/bar-corpus/sources.json
 *     (or present in data/raw/sc-bar/) in parallel and writes deterministic JSON arrays to
 *     data/bar-corpus/sc-bar/{id}.json.
 *
 *   npx tsx scripts/import-sc-bar-pdf.ts --fetch
 *     Downloads any PDF listed in data/bar-corpus/sources.json that is missing locally in
 *     data/raw/sc-bar/, verifies its sha256, then parses all PDFs.
 *
 *   npx tsx scripts/import-sc-bar-pdf.ts --file <pdf> --year <y> --subject <spjiSubjectId> --url <url>
 *     Imports a single PDF file.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { SpjiSubjectId } from "../src/lib/types/domain";
import { parseBarPaperText } from "./lib/bar-pdf";
import { SPJI_SHORT_LABEL, isSpjiSubjectId } from "./lib/corpus-common";
import { extractPdfFileVisual } from "./lib/pdf-extract";

export interface CorpusSourceManifestEntry {
  id: string;
  year: number;
  spjiSubjectId: SpjiSubjectId;
  subject: string;
  printedTitle: string;
  expectedCount: number;
  sourceUrl: string;
  sha256: string;
  yearLabel?: string;
}

interface CliArgs {
  file?: string;
  year?: number;
  subject?: SpjiSubjectId;
  url?: string;
  paperId?: string;
  shortSubject?: string;
  expectedCount?: number;
  fetch: boolean;
  rawDir: string;
  outDir: string;
  manifestPath: string;
  concurrency: number;
}

const USER_AGENT = "bar-corpus-importer/1.0";

function parseCliArgs(argv: string[]): CliArgs {
  const args: CliArgs = {
    fetch: false,
    rawDir: path.resolve(process.cwd(), "data/raw/sc-bar"),
    outDir: path.resolve(process.cwd(), "data/bar-corpus/sc-bar"),
    manifestPath: path.resolve(process.cwd(), "data/bar-corpus/sources.json"),
    concurrency: 6,
  };

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--file") {
      args.file = path.resolve(argv[++i] ?? "");
    } else if (a === "--year") {
      const y = Number(argv[++i]);
      if (!Number.isInteger(y) || y < 1900 || y > 2100) {
        throw new Error(`Invalid --year value.`);
      }
      args.year = y;
    } else if (a === "--subject") {
      const s = argv[++i] ?? "";
      if (!isSpjiSubjectId(s)) {
        throw new Error(`Invalid --subject "${s}". Expected one of the 6 SpjiSubjectIds.`);
      }
      args.subject = s;
    } else if (a === "--url") {
      args.url = argv[++i] ?? "";
    } else if (a === "--paper-id") {
      args.paperId = argv[++i] ?? "";
    } else if (a === "--short-subject") {
      args.shortSubject = argv[++i] ?? "";
    } else if (a === "--expected") {
      const n = Number(argv[++i]);
      if (!Number.isInteger(n) || n <= 0) throw new Error("Invalid --expected count.");
      args.expectedCount = n;
    } else if (a === "--fetch") {
      args.fetch = true;
    } else if (a === "--raw-dir") {
      args.rawDir = path.resolve(argv[++i] ?? "");
    } else if (a === "--out-dir") {
      args.outDir = path.resolve(argv[++i] ?? "");
    } else if (a === "--manifest") {
      args.manifestPath = path.resolve(argv[++i] ?? "");
    } else if (a === "--concurrency") {
      const c = Number(argv[++i]);
      if (!Number.isInteger(c) || c < 1) throw new Error("Invalid --concurrency.");
      args.concurrency = c;
    } else if (a === "--help" || a === "-h") {
      console.log(
        [
          "Usage:",
          "  npx tsx scripts/import-sc-bar-pdf.ts [--fetch] [--concurrency N]",
          "  npx tsx scripts/import-sc-bar-pdf.ts --file <pdf> --year <y> --subject <id> --url <u>",
        ].join("\n"),
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }

  return args;
}

function sha256File(filePath: string): string {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function loadManifest(manifestPath: string): CorpusSourceManifestEntry[] {
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest file not found: ${manifestPath}`);
  }
  const raw: unknown = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (!Array.isArray(raw)) {
    throw new Error(`Manifest must be a JSON array: ${manifestPath}`);
  }
  return raw as CorpusSourceManifestEntry[];
}

async function runWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIdx = 0;

  async function worker(): Promise<void> {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) return;
      results[idx] = await fn(items[idx]);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

async function fetchMissingPdf(
  entry: CorpusSourceManifestEntry,
  destPath: string,
): Promise<boolean> {
  if (fs.existsSync(destPath)) {
    return false;
  }
  const res = await fetch(entry.sourceUrl, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "application/pdf,*/*;q=0.8",
    },
  });
  if (!res.ok) {
    throw new Error(
      `${entry.sourceUrl} returned HTTP ${res.status}. If the site refuses scripts, open the link in a browser and save it as ${destPath}.`,
    );
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.subarray(0, 5).toString("ascii") !== "%PDF-") {
    throw new Error(`Downloaded content for ${entry.id} is not a valid PDF (%PDF- missing).`);
  }
  const digest = crypto.createHash("sha256").update(buf).digest("hex");
  if (entry.sha256 && digest !== entry.sha256) {
    throw new Error(
      `SHA-256 mismatch for ${entry.id}: expected ${entry.sha256}, got ${digest}.`,
    );
  }
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.writeFileSync(destPath, buf);
  return true;
}

async function importSinglePdf(params: {
  pdfPath: string;
  paperId: string;
  barYear: number;
  spjiSubjectId: SpjiSubjectId;
  sourceUrl: string;
  shortSubjectLabel?: string;
  yearLabel?: string;
  expectedCount?: number;
  expectedSha256?: string;
  outDir: string;
}): Promise<{ paperId: string; count: number; expected: number; printedTitle: string; warnings: string[] }> {
  if (!fs.existsSync(params.pdfPath)) {
    throw new Error(`PDF file not found: ${params.pdfPath}`);
  }
  if (params.expectedSha256) {
    const actualSha = sha256File(params.pdfPath);
    if (actualSha !== params.expectedSha256) {
      throw new Error(
        `SHA-256 mismatch for ${params.paperId}: manifest=${params.expectedSha256}, local=${actualSha}`,
      );
    }
  }

  const { pages } = await extractPdfFileVisual(params.pdfPath);
  const parsed = parseBarPaperText(pages, {
    paperId: params.paperId,
    barYear: params.barYear,
    spjiSubjectId: params.spjiSubjectId,
    sourceUrl: params.sourceUrl,
    shortSubjectLabel: params.shortSubjectLabel ?? SPJI_SHORT_LABEL[params.spjiSubjectId],
    yearLabel: params.yearLabel,
    expectedCount: params.expectedCount,
  });

  fs.mkdirSync(params.outDir, { recursive: true });
  const outPath = path.join(params.outDir, `${params.paperId}.json`);
  const serialized = `${JSON.stringify(parsed.entries, null, 2)}\n`;
  fs.writeFileSync(outPath, serialized, "utf8");

  return {
    paperId: params.paperId,
    count: parsed.entries.length,
    expected: parsed.expectedCount,
    printedTitle: parsed.metadata.printedSubject ?? parsed.entries[0].subject,
    warnings: parsed.warnings,
  };
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));

  // Single-file mode
  if (args.file) {
    if (!args.year || !args.subject || !args.url) {
      throw new Error("Single-file mode requires --file, --year, --subject, and --url.");
    }
    const paperId = args.paperId || `${args.year}-${args.subject}`;
    const res = await importSinglePdf({
      pdfPath: args.file,
      paperId,
      barYear: args.year,
      spjiSubjectId: args.subject,
      sourceUrl: args.url,
      shortSubjectLabel: args.shortSubject,
      expectedCount: args.expectedCount,
      outDir: args.outDir,
    });
    console.log(
      `Imported ${res.paperId}: ${res.count}/${res.expected} questions (${res.printedTitle})`,
    );
    for (const w of res.warnings) console.warn(`  [warn] ${w}`);
    return;
  }

  // Batch mode driven by manifest (sorted deterministically by id)
  const manifest = loadManifest(args.manifestPath).sort((a, b) => a.id.localeCompare(b.id));

  if (args.fetch) {
    const fetchResults = await runWithConcurrency(manifest, args.concurrency, async (entry) => {
      const destPath = path.join(args.rawDir, `${entry.id}.pdf`);
      const downloaded = await fetchMissingPdf(entry, destPath);
      return { id: entry.id, downloaded };
    });
    const downloadedCount = fetchResults.filter((r) => r.downloaded).length;
    console.log(`Fetch check complete: ${downloadedCount} missing PDF(s) downloaded.`);
  }

  // Verify every manifest entry exists locally (or skip missing if not --fetch, reporting clearly)
  const available: CorpusSourceManifestEntry[] = [];
  const missing: CorpusSourceManifestEntry[] = [];
  for (const entry of manifest) {
    const pdfPath = path.join(args.rawDir, `${entry.id}.pdf`);
    if (fs.existsSync(pdfPath)) {
      available.push(entry);
    } else {
      missing.push(entry);
    }
  }

  if (missing.length > 0) {
    console.warn(
      `Skipping ${missing.length} manifest PDF(s) missing locally (re-run with --fetch): ${missing
        .map((m) => m.id)
        .join(", ")}`,
    );
  }

  const results = await runWithConcurrency(available, args.concurrency, async (entry) => {
    const pdfPath = path.join(args.rawDir, `${entry.id}.pdf`);
    return importSinglePdf({
      pdfPath,
      paperId: entry.id,
      barYear: entry.year,
      spjiSubjectId: entry.spjiSubjectId,
      sourceUrl: entry.sourceUrl,
      shortSubjectLabel: entry.subject,
      yearLabel: entry.yearLabel,
      expectedCount: entry.expectedCount,
      expectedSha256: entry.sha256,
      outDir: args.outDir,
    });
  });

  results.sort((a, b) => a.paperId.localeCompare(b.paperId));
  let totalQuestions = 0;
  for (const r of results) {
    totalQuestions += r.count;
    console.log(`${r.paperId}: ${r.count}/${r.expected} — ${r.printedTitle}`);
    for (const w of r.warnings) {
      console.warn(`  [warn] ${r.paperId}: ${w}`);
    }
  }
  console.log(`\nTotal: ${totalQuestions} questions imported across ${results.length} papers.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
