import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { corpusEntryToQuestion, getCorpusEntries, getCorpusEntry } from "./load";
import { splitCall } from "./split-call";

interface Source {
  id: string;
  year: number;
  spjiSubjectId: string;
  expectedCount: number;
  sourceUrl: string;
}
const sources = JSON.parse(readFileSync("data/bar-corpus/sources.json", "utf8")) as Source[];
const official = getCorpusEntries().filter((e) => e.sourceType === "SC_BAR");

describe("official Bar corpus", () => {
  it("contains every numbered item of every paper in the manifest, and nothing else", () => {
    let total = 0;
    for (const source of sources) {
      const items = official.filter((e) => e.sourceUrl === source.sourceUrl);
      expect(items.map((e) => e.questionNumber), source.id).toEqual(
        Array.from({ length: source.expectedCount }, (_, i) => i + 1),
      );
      expect(new Set(items.map((e) => `${e.barYear}|${e.spjiSubjectId}`))).toEqual(
        new Set([`${source.year}|${source.spjiSubjectId}`]),
      );
      total += items.length;
    }
    expect(official).toHaveLength(total);
  });

  it("points every item at the Supreme Court site and has unique ids", () => {
    expect(official.every((e) => e.sourceUrl?.startsWith("https://sc.judiciary.gov.ph/"))).toBe(true);
    expect(new Set(official.map((e) => e.id)).size).toBe(official.length);
  });

  it("has not been edited since import", () => {
    for (const e of official) {
      const normalised = e.promptText
        .split("\n")
        .map((l) => l.replace(/[ \t]+/g, " ").trim())
        .join("\n")
        .trim();
      expect(createHash("sha256").update(normalised).digest("hex"), e.id).toBe(e.contentHash);
    }
  });

  it("keeps raised ordinals in place", () => {
    expect(getCorpusEntry("sc-2022-civil-p1-01")?.promptText).toContain("For Noel’s 7th birthday");
    expect(official.filter((e) => /\s(?:st|nd|rd|th)\s/.test(e.promptText)).map((e) => e.id)).toEqual([]);
  });

  it("ships no QuAMTO content", () => {
    if (existsSync("data/bar-corpus/quamto/.gitignore")) {
      expect(readFileSync("data/bar-corpus/quamto/.gitignore", "utf8")).toMatch(/^\*$/m);
    }
  });

  it("never invents an answer, doctrine or fact list for an official question", () => {
    for (const e of official) {
      const q = corpusEntryToQuestion(e);
      expect(q.suggestedAnswer).toBeUndefined();
      expect(q.controllingDoctrines).toEqual([]);
      expect(q.materialFacts).toEqual([]);
    }
  });
});

describe("splitCall", () => {
  it("rebuilds every official question exactly", () => {
    for (const e of official) {
      const s = splitCall(e.promptText);
      expect(s.factPattern + s.separator + s.questionPrompt, e.id).toBe(e.promptText);
      expect(s.factPattern.length, e.id).toBeGreaterThan(0);
    }
  });

  it("never cuts a sentence at a title or a case number", () => {
    expect(splitCall("Ana sued. Is Atty. Cruz liable under R.A. No. 3019? Explain.")).toMatchObject({
      factPattern: "Ana sued.",
      questionPrompt: "Is Atty. Cruz liable under R.A. No. 3019? Explain.",
    });
  });

  it("splits after a company name when a question follows", () => {
    expect(splitCall("Ben sued XYZ Corp. Will the suit prosper? Explain.").questionPrompt).toBe(
      "Will the suit prosper? Explain.",
    );
  });

  it("keeps lettered sub-questions together", () => {
    const s = splitCall("Ana sold a car.\n\n(a) Is the sale valid? (5 points)\n\n(b) Who owns the car? (5 points)");
    expect(s.factPattern).toBe("Ana sold a car.");
    expect(s.questionPrompt).toContain("(a)");
    expect(s.questionPrompt).toContain("(b)");
  });

  it("treats a bare question as the whole problem", () => {
    expect(splitCall("Define laches.")).toEqual({
      factPattern: "Define laches.",
      separator: "",
      questionPrompt: "",
    });
  });
});
