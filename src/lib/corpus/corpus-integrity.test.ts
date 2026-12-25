import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { BarCorpusEntry } from "@/lib/types/domain";
import { computeContentHash, isSpjiSubjectId } from "../../../scripts/lib/corpus-common";

interface SourceManifestEntry {
  id: string;
  year: number;
  spjiSubjectId: string;
  subject: string;
  printedTitle: string;
  expectedCount: number;
  sourceUrl: string;
  sha256: string;
}

const CORPUS_DIR = path.resolve(process.cwd(), "data/bar-corpus");
const SC_BAR_DIR = path.join(CORPUS_DIR, "sc-bar");
const MANIFEST_PATH = path.join(CORPUS_DIR, "sources.json");

const DOCUMENTED_NON_20_EXCEPTIONS: Record<string, number> = {
  // 2022 Bar Examinations used 15-item 4-hour papers and 12-item 3-hour papers
  // across 8 subjects (Civil Law and Remedial Law were split into Part I & Part II).
  "2022-civil-p1": 15,
  "2022-civil-p2": 12,
  "2022-commercial-tax": 12,
  "2022-criminal": 15,
  "2022-labor": 12,
  "2022-political": 15,
  "2022-remedial-ethics-p1": 15,
  "2022-remedial-ethics-p2": 12,
};

const RESIDUE_PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: "Page X of Y header/footer", re: /\bPage\s+\d+\s+of\s+\d+\b/i },
  { name: "X of Y footer line", re: /^\d+\s+of\s+\d+$/m },
  { name: "Nothing follows marker", re: /nothing\s+follows/i },
  { name: "Examplify instruction", re: /\bExamplify\b/i },
  { name: "Proctor instruction", re: /\bproctor\b/i },
  { name: "Green screen instruction", re: /\bgreen\s+screen\b/i },
  { name: "Cover page hashtag", re: /#BarNiJLo|#HaveFaith|#AMYing|#MostValuable|#MarVeLousBar|#AJustBar/i },
  { name: "Justice signature block", re: /\bAssociate\s+Justice,\s+Supreme\s+Court/i },
  { name: "Bar Chair signature", re: /\bChairperson,\s*\d{4}\s+Bar\s+Examinations\b/i },
  { name: "Replacement character U+FFFD", re: /\uFFFD/ },
];

describe("SC Bar corpus integrity", () => {
  const manifest = JSON.parse(
    fs.readFileSync(MANIFEST_PATH, "utf8"),
  ) as SourceManifestEntry[];
  const jsonFiles = fs
    .readdirSync(SC_BAR_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();

  it("matches every manifest entry 1:1 with a JSON file in data/bar-corpus/sc-bar/", () => {
    expect(jsonFiles).toEqual(manifest.map((m) => `${m.id}.json`).sort());
    for (const m of manifest) {
      expect(m.sourceUrl.startsWith("https://sc.judiciary.gov.ph/")).toBe(true);
      expect(m.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(isSpjiSubjectId(m.spjiSubjectId)).toBe(true);
    }
  });

  it("has exactly 20 items per paper (or a documented 2022 exception) in strict 1..N order", () => {
    for (const m of manifest) {
      const entries = JSON.parse(
        fs.readFileSync(path.join(SC_BAR_DIR, `${m.id}.json`), "utf8"),
      ) as BarCorpusEntry[];

      const expected = DOCUMENTED_NON_20_EXCEPTIONS[m.id] ?? 20;
      expect(m.expectedCount, `${m.id} manifest expectedCount`).toBe(expected);
      expect(entries.length, `${m.id} item count`).toBe(expected);
      expect(entries.map((e) => e.questionNumber)).toEqual(
        Array.from({ length: expected }, (_, i) => i + 1),
      );
    }
  });

  it("has globally unique ids, unique verified contentHashes, valid provenance, and zero header/footer residue", () => {
    const seenIds = new Set<string>();
    const seenHashes = new Set<string>();
    let totalEntries = 0;

    for (const m of manifest) {
      const entries = JSON.parse(
        fs.readFileSync(path.join(SC_BAR_DIR, `${m.id}.json`), "utf8"),
      ) as BarCorpusEntry[];

      for (const e of entries) {
        totalEntries++;
        expect(seenIds.has(e.id), `Duplicate id ${e.id}`).toBe(false);
        seenIds.add(e.id);

        expect(seenHashes.has(e.contentHash), `Duplicate contentHash on ${e.id}`).toBe(false);
        seenHashes.add(e.contentHash);

        expect(e.contentHash, `Hash mismatch on ${e.id}`).toBe(computeContentHash(e.promptText));
        expect(e.sourceType).toBe("SC_BAR");
        expect(e.spjiSubjectId).toBe(m.spjiSubjectId);
        expect(e.subject).toBe(m.printedTitle);
        expect(e.barYear).toBe(m.year);
        expect(e.syllabusTopic).toBeNull();
        expect(e.sourceUrl).toBe(m.sourceUrl);
        expect(e.sourceLabel).toBe(`${m.year} Bar · ${m.subject} · Q${e.questionNumber}`);
        expect(e.promptText.trim().length).toBeGreaterThanOrEqual(40);

        for (const { name, re } of RESIDUE_PATTERNS) {
          expect(re.test(e.promptText), `${e.id} matched residue "${name}"`).toBe(false);
        }
      }
    }

    expect(totalEntries).toBe(588);
  });
});
