#!/usr/bin/env tsx
/**
 * Operator-supplied QuAMTO corpus importer.
 *
 * UST holds the copyright to QuAMTO compilations; this repository ships NO QuAMTO
 * content. Operators with a licensed/authorized copy can convert their CSV or JSON
 * export into normalized BarCorpusEntry files under data/bar-corpus/quamto/
 * (which is git-ignored except for README.md and .gitignore).
 *
 * Usage:
 *   npx tsx scripts/import-quamto.ts --input /path/to/quamto.csv
 *   npx tsx scripts/import-quamto.ts --input /path/to/quamto.json [--out data/bar-corpus/quamto] [--dry-run]
 */

import fs from "node:fs";
import path from "node:path";
import type { BarCorpusEntry, SpjiSubjectId } from "../src/lib/types/domain";
import { SPJI_SUBJECT_IDS } from "./lib/corpus-common";
import {
  parseQuamtoCsv,
  parseQuamtoJson,
  validateAndNormalizeQuamtoRows,
} from "./lib/quamto";
import { quamtoLicensePath, requireQuamtoGate } from "./lib/quamto-license";

interface CliOptions {
  input: string;
  outDir: string;
  format?: "csv" | "json";
  dryRun: boolean;
}

function parseArgs(argv: string[]): CliOptions {
  let input = "";
  let outDir = path.resolve(process.cwd(), "data/bar-corpus/quamto");
  let format: "csv" | "json" | undefined;
  let dryRun = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--input" || arg === "-i") {
      input = argv[++i] ?? "";
    } else if (arg === "--out" || arg === "-o") {
      outDir = path.resolve(argv[++i] ?? "");
    } else if (arg === "--format" || arg === "-f") {
      const f = (argv[++i] ?? "").toLowerCase();
      if (f !== "csv" && f !== "json") {
        throw new Error(`Unsupported --format "${f}". Expected "csv" or "json".`);
      }
      format = f;
    } else if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg === "--help" || arg === "-h") {
      console.log(
        [
          "Usage: npx tsx scripts/import-quamto.ts --input <file.csv|file.json> [options]",
          "",
          "Options:",
          "  --input, -i <path>      Path to operator-supplied QuAMTO CSV or JSON file (required)",
          "  --out, -o <dir>         Output directory (default: data/bar-corpus/quamto)",
          "  --format, -f <csv|json> Override format detection by file extension",
          "  --dry-run               Validate all rows without writing files",
        ].join("\n"),
      );
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!input) {
    throw new Error("Missing required --input <path> argument. Run with --help for usage.");
  }

  return { input: path.resolve(input), outDir, format, dryRun };
}

function detectFormat(filePath: string, override?: "csv" | "json"): "csv" | "json" {
  if (override) return override;
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".csv") return "csv";
  if (ext === ".json") return "json";
  throw new Error(
    `Cannot infer format from extension "${ext}". Use .csv/.json or pass --format csv|json.`,
  );
}

function main(): void {
  const opts = parseArgs(process.argv.slice(2));
  requireQuamtoGate(quamtoLicensePath(process.cwd()), "import");
  if (!fs.existsSync(opts.input)) {
    throw new Error(`Input file not found: ${opts.input}`);
  }

  const format = detectFormat(opts.input, opts.format);
  const rawText = fs.readFileSync(opts.input, "utf8");
  const rows = format === "csv" ? parseQuamtoCsv(rawText) : parseQuamtoJson(rawText);

  if (rows.length === 0) {
    throw new Error("Input file contains zero data rows.");
  }

  const { entries, errors } = validateAndNormalizeQuamtoRows(rows);
  if (errors.length > 0) {
    console.error(`QuAMTO import refused: ${errors.length} validation error(s):`);
    for (const err of errors) {
      console.error(`  Row ${err.rowIndex}: ${err.message}`);
    }
    process.exit(1);
  }

  const grouped = new Map<SpjiSubjectId, BarCorpusEntry[]>();
  for (const subjectId of SPJI_SUBJECT_IDS) grouped.set(subjectId, []);
  for (const entry of entries) {
    grouped.get(entry.spjiSubjectId)!.push(entry);
  }

  if (opts.dryRun) {
    console.log(`Dry run succeeded: ${entries.length} valid QuAMTO entries.`);
    for (const [subjectId, list] of grouped.entries()) {
      if (list.length > 0) console.log(`  ${subjectId}: ${list.length}`);
    }
    return;
  }

  fs.mkdirSync(opts.outDir, { recursive: true });
  let filesWritten = 0;
  for (const [subjectId, list] of grouped.entries()) {
    if (list.length === 0) continue;
    const outPath = path.join(opts.outDir, `${subjectId}.json`);
    fs.writeFileSync(outPath, `${JSON.stringify(list, null, 2)}\n`, "utf8");
    filesWritten++;
    console.log(`Wrote ${list.length} entries -> ${path.relative(process.cwd(), outPath)}`);
  }

  console.log(`Imported ${entries.length} QuAMTO entries across ${filesWritten} file(s).`);
}

try {
  main();
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
}
