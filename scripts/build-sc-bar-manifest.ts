#!/usr/bin/env tsx
/**
 * Rebuilds data/bar-corpus/sources.json from the official PDFs in data/raw/sc-bar/.
 *
 * The id -> URL pairs below were recorded when each file was downloaded from the Court's site on
 * 24 December 2026. This script works offline: it hashes the local file and checks that the Bar year
 * printed on the paper matches the year we claim.
 *
 *   npx tsx scripts/build-sc-bar-manifest.ts
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { SpjiSubjectId } from "../src/lib/types/domain";
import type { CorpusSourceManifestEntry } from "./import-sc-bar-pdf";
import { extractPaperMetadata } from "./lib/bar-pdf";
import { SC_BASE_URL, SPJI_SHORT_LABEL } from "./lib/corpus-common";
import { extractPdfFileVisual } from "./lib/pdf-extract";

const RAW_DIR = path.resolve(process.cwd(), "data/raw/sc-bar");
const OUT = path.resolve(process.cwd(), "data/bar-corpus/sources.json");

interface Paper {
  id: string;
  year: number;
  spjiSubjectId: SpjiSubjectId;
  path: string;
  label?: string;
}

const paper = (year: number, spjiSubjectId: SpjiSubjectId, p: string, part?: [string, string]): Paper => ({
  id: `${year}-${spjiSubjectId}${part ? `-${part[0]}` : ""}`,
  year,
  spjiSubjectId,
  path: `/wp-content/uploads/${p}`,
  label: part?.[1],
});

const PAPERS: Paper[] = [
  paper(2022, "political", "2023/01/Political-Law-and-International-Law.pdf"),
  paper(2022, "labor", "2023/01/Labor-Law-and-Social-Legislation.pdf"),
  paper(2022, "criminal", "2023/01/CRIMINAL-LAW.pdf"),
  paper(2022, "commercial-tax", "2023/01/COMMERCIAL-LAW.pdf"),
  paper(2022, "civil", "2023/01/CIVIL-LAW-I.pdf", ["p1", "Civil Law I"]),
  paper(2022, "civil", "2023/01/CIVIL-LAW-II.pdf", ["p2", "Civil Law II"]),
  paper(2022, "remedial-ethics", "2023/01/REMEDIAL-LAW-I.pdf", ["p1", "Remedial Law I"]),
  paper(2022, "remedial-ethics", "2023/01/REMEDIAL-LAW-II.pdf", ["p2", "Remedial Law II"]),
  paper(2023, "political", "2023/09/2023-Political-Law-and-Public-International-Law.pdf"),
  paper(2023, "commercial-tax", "2023/09/2023-Commercial-and-Taxation-Laws.pdf"),
  paper(2023, "civil", "2023/09/2023-Civil-Law.pdf"),
  paper(2023, "labor", "2023/09/2023-Labor-Law.pdf"),
  paper(2023, "criminal", "2023/09/BAR2023/09242023AM.pdf"),
  paper(2023, "remedial-ethics", "2023/09/BAR2023/09242023PM.pdf"),
  paper(2024, "political", "2024/09/1PQ6BNEEUD6.pdf"),
  paper(2024, "commercial-tax", "2024/09/2EDJ864SJGR.pdf"),
  paper(2024, "civil", "2024/09/1IURMWGOEZP.pdf"),
  paper(2024, "labor", "2024/09/2HGGBOKXAPZ.pdf"),
  paper(2024, "criminal", "2024/09/1BIJVUAWXJJ.pdf"),
  paper(2024, "remedial-ethics", "2024/09/2LUKPWKCJOR.pdf"),
  paper(2025, "political", "2025/09/IXBYUDZS3U.pdf"),
  paper(2025, "commercial-tax", "2025/09/GNFKKY9Z4Z.pdf"),
  paper(2025, "civil", "2025/09/JDCHYCLVBS.pdf"),
  paper(2025, "labor", "2025/09/6T6TZN3NY8.pdf"),
  paper(2025, "criminal", "2025/09/VU7YFGL6SR.pdf"),
  paper(2025, "remedial-ethics", "2025/09/LCXLQ3T9FF.pdf"),
  paper(2026, "political", "2026/09/2026-BAR-Political-and-Public-International-Law-Law.pdf"),
  paper(2026, "commercial-tax", "2026/09/2026-BAR-Commercial-and-Taxation-Laws.pdf"),
  paper(2026, "civil", "2026/09/2026-BAR-Civil-Law-and-Land-Titles-and-Deeds.pdf"),
  paper(2026, "labor", "2026/09/2026-BAR-Labor-Law-and-Social-Legislation.pdf"),
  paper(2026, "criminal", "2026/09/2026-BAR-Criminal-Law.pdf"),
  paper(
    2026,
    "remedial-ethics",
    "2026/09/2026-BAR-Remedial-Law-Legal-and-Judicial-Ethics-with-Practical-Exercises.pdf",
  ),
];

const sha256 = (bytes: Uint8Array) => crypto.createHash("sha256").update(bytes).digest("hex");

async function buildEntry(p: Paper): Promise<CorpusSourceManifestEntry> {
  const file = path.join(RAW_DIR, `${p.id}.pdf`);
  if (!fs.existsSync(file)) {
    throw new Error(`${p.id}: save ${SC_BASE_URL}${p.path} as ${file} first`);
  }
  const local = sha256(fs.readFileSync(file));

  const { pages } = await extractPdfFileVisual(file);
  const meta = extractPaperMetadata(pages);
  if (meta.printedYear !== p.year) {
    throw new Error(`${p.id}: printed Bar year is ${meta.printedYear}, expected ${p.year}`);
  }
  return {
    id: p.id,
    year: p.year,
    spjiSubjectId: p.spjiSubjectId,
    subject: p.label ?? SPJI_SHORT_LABEL[p.spjiSubjectId],
    printedTitle: meta.printedSubject ?? "",
    expectedCount: meta.declaredItemCount ?? 20,
    sourceUrl: `${SC_BASE_URL}${p.path}`,
    sha256: local,
  };
}

async function main() {
  const entries: CorpusSourceManifestEntry[] = [];
  const failures: string[] = [];
  for (let i = 0; i < PAPERS.length; i += 8) {
    const settled = await Promise.allSettled(PAPERS.slice(i, i + 8).map(buildEntry));
    for (const r of settled) {
      if (r.status === "fulfilled") entries.push(r.value);
      else failures.push(String(r.reason instanceof Error ? r.reason.message : r.reason));
    }
  }
  for (const e of entries) console.log(`${e.id}: ${e.expectedCount} items · ${e.printedTitle}`);
  if (failures.length) {
    console.error(failures.join("\n"));
    process.exit(1);
  }
  entries.sort((a, b) => a.id.localeCompare(b.id));
  fs.writeFileSync(OUT, `${JSON.stringify(entries, null, 2)}\n`);
  console.log(`Wrote ${entries.length} papers.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
