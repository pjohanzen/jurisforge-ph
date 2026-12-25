// @vitest-environment node
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  barCorpusEntrySchema,
  formatPgVector,
  l2Normalize,
  loadCorpusFiles,
  parseCliArgs,
} from "../../scripts/seed-bar-corpus";

describe("scripts/seed-bar-corpus helpers", () => {
  it("validates BarCorpusEntry rows and enforces SC_BAR provenance rules", () => {
    const validSc = {
      id: "sc-2026-civil-01",
      sourceType: "SC_BAR",
      spjiSubjectId: "civil",
      subject: "Civil Law",
      barYear: 2026,
      questionNumber: 1,
      syllabusTopic: "Double Sale",
      promptText: "A sold land to B and then to C. Who has the better right?",
      sourceUrl: "https://sc.judiciary.gov.ph/bar/2026-civil.pdf",
      sourceLabel: "2026 Bar · Civil Law · Q1",
      contentHash: "a".repeat(64),
    };
    expect(barCorpusEntrySchema.safeParse(validSc).success).toBe(true);

    // SC_BAR missing sourceUrl fails
    expect(
      barCorpusEntrySchema.safeParse({ ...validSc, sourceUrl: null }).success
    ).toBe(false);

    // Invalid contentHash fails
    expect(
      barCorpusEntrySchema.safeParse({ ...validSc, contentHash: "short" }).success
    ).toBe(false);

    // QUAMTO without sourceUrl is valid
    const validQuamto = {
      ...validSc,
      id: "quamto-civil-01",
      sourceType: "QUAMTO",
      barYear: null,
      questionNumber: null,
      sourceUrl: null,
      sourceLabel: "UST QuAMTO · Civil Law",
    };
    expect(barCorpusEntrySchema.safeParse(validQuamto).success).toBe(true);
  });

  it("L2-normalizes 768-dim embeddings to unit length and formats pgvector literals", () => {
    const raw = Array.from({ length: 768 }, (_, i) => (i % 5) - 2 + 0.5);
    const normalized = l2Normalize(raw);
    expect(normalized).toHaveLength(768);

    const norm = Math.sqrt(
      normalized.reduce((acc, value) => acc + value * value, 0)
    );
    expect(norm).toBeCloseTo(1, 10);

    expect(() => l2Normalize([0, 0, 0])).toThrow(/zero-magnitude/i);
    expect(formatPgVector([0.5, -0.5])).toBe("[0.5,-0.5]");
  });

  it("loads JSON files from sc-bar and quamto and rejects duplicate ids or hashes", () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "jurisforge-seed-"));
    try {
      const scDir = path.join(tmpDir, "data", "bar-corpus", "sc-bar");
      const qDir = path.join(tmpDir, "data", "bar-corpus", "quamto");
      mkdirSync(scDir, { recursive: true });
      mkdirSync(qDir, { recursive: true });

      writeFileSync(
        path.join(scDir, "2026-civil.json"),
        JSON.stringify([
          {
            id: "sc-2026-civil-01",
            sourceType: "SC_BAR",
            spjiSubjectId: "civil",
            subject: "Civil Law",
            barYear: 2026,
            questionNumber: 1,
            syllabusTopic: null,
            promptText: "Civil fact pattern",
            sourceUrl: "https://sc.judiciary.gov.ph/2026-civil.pdf",
            sourceLabel: "2026 Bar · Civil Law · Q1",
            contentHash: "1".repeat(64),
          },
        ])
      );

      writeFileSync(
        path.join(qDir, "sample.json"),
        JSON.stringify([
          {
            id: "quamto-labor-01",
            sourceType: "QUAMTO",
            spjiSubjectId: "labor",
            subject: "Labor Law",
            barYear: 2019,
            questionNumber: 3,
            syllabusTopic: "Illegal Dismissal",
            promptText: "Labor fact pattern",
            sourceUrl: null,
            sourceLabel: "UST QuAMTO · Labor Law",
            contentHash: "2".repeat(64),
          },
        ])
      );

      expect(() => loadCorpusFiles(tmpDir, {})).toThrow(/QuAMTO seed refused/);

      writeFileSync(
        path.join(qDir, "LICENSE.json"),
        JSON.stringify({
          licensor: "Example Licensor",
          licensee: "Example Licensee",
          scope: "Local review use only",
          grantedOn: "2026-12-01",
          confirmedBy: "Example Reviewer",
          evidence: "Signed agreement ref 123",
        })
      );

      const loaded = loadCorpusFiles(tmpDir, {});
      expect(loaded.files).toHaveLength(2);
      expect(loaded.entries).toHaveLength(2);
      expect(
        loadCorpusFiles(tmpDir, { ALLOW_UNLICENSED_QUAMTO: "true" }).entries
      ).toHaveLength(2);

      // Adding duplicate contentHash throws
      writeFileSync(
        path.join(scDir, "dup.json"),
        JSON.stringify([
          {
            id: "sc-2026-civil-02",
            sourceType: "SC_BAR",
            spjiSubjectId: "civil",
            subject: "Civil Law",
            barYear: 2026,
            questionNumber: 2,
            syllabusTopic: null,
            promptText: "Civil fact pattern",
            sourceUrl: "https://sc.judiciary.gov.ph/2026-civil.pdf",
            sourceLabel: "2026 Bar · Civil Law · Q2",
            contentHash: "1".repeat(64),
          },
        ])
      );
      expect(() => loadCorpusFiles(tmpDir)).toThrow(/Duplicate contentHash/);
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("parses CLI flags cleanly", () => {
    expect(parseCliArgs(["--dry-run"])).toEqual({
      dryRun: true,
      embed: false,
      help: false,
    });
    expect(parseCliArgs(["--embed"])).toEqual({
      dryRun: false,
      embed: true,
      help: false,
    });
    expect(() => parseCliArgs(["--bogus"])).toThrow(/Unknown flag/);
  });
});
