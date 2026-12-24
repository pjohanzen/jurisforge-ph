import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { BarCorpusEntry } from "@/lib/types/domain";
import { splitCall } from "./split-call";

function loadAllScBarEntries(): BarCorpusEntry[] {
  const dir = path.resolve(process.cwd(), "data/bar-corpus/sc-bar");
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort();
  return files.flatMap(
    (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as BarCorpusEntry[],
  );
}

describe("splitCall", () => {
  it("splits standard trailing question + Explain cleanly", () => {
    const prompt =
      "Spouses Kit and Rex Cruz were married on July 10, 1965. Mercy sold the property to Nelson for PHP 2 million. Is the sale by Mercy to Nelson valid? Explain.";
    const { factPattern, questionPrompt } = splitCall(prompt);
    expect(factPattern).toBe(
      "Spouses Kit and Rex Cruz were married on July 10, 1965. Mercy sold the property to Nelson for PHP 2 million.",
    );
    expect(questionPrompt).toBe("Is the sale by Mercy to Nelson valid? Explain.");
    expect(`${factPattern} ${questionPrompt}`).toBe(prompt);
  });

  it("keeps adjacent (a)/(b) sub-questions together in questionPrompt", () => {
    const prompt = [
      "[This item has two questions.] Oliver bought a parcel of land adjacent to Phil’s subdivision.",
      "(a) Is Oliver entitled to a right of way through Phil’s subdivision? Explain briefly.",
      "(b) Is there basis to have the adverse claim cancelled? Explain briefly.",
      "(5 points)",
    ].join("\n\n");

    const { factPattern, questionPrompt } = splitCall(prompt);
    expect(factPattern).toBe(
      "[This item has two questions.] Oliver bought a parcel of land adjacent to Phil’s subdivision.",
    );
    expect(questionPrompt).toContain("(a) Is Oliver entitled");
    expect(questionPrompt).toContain("(b) Is there basis");
    expect(`${factPattern}\n\n${questionPrompt}`).toBe(prompt);
  });

  it("keeps adjacent a./b. sub-questions together in questionPrompt", () => {
    const prompt =
      "Krys worked nine hours on Tuesday.\n\na. Is Rudy correct? Explain briefly.\n\nb. How much overtime pay is due? Explain briefly.\n\n(5 points)";
    const { factPattern, questionPrompt } = splitCall(prompt);
    expect(factPattern).toBe("Krys worked nine hours on Tuesday.");
    expect(questionPrompt.startsWith("a. Is Rudy correct?")).toBe(true);
    expect(questionPrompt).toContain("b. How much overtime pay");
    expect(`${factPattern}\n\n${questionPrompt}`).toBe(prompt);
  });

  it("does not treat inline (a)/(b) enumerations in a fact pattern as the call", () => {
    const prompt =
      "The partners agreed on: (a) equal shares; and (b) exemption of Barbie from losses. Should Barbie be held liable? Explain.";
    const { factPattern, questionPrompt } = splitCall(prompt);
    expect(factPattern).toContain("(a) equal shares; and (b) exemption");
    expect(questionPrompt).toBe("Should Barbie be held liable? Explain.");
    expect(`${factPattern} ${questionPrompt}`).toBe(prompt);
  });

  it("handles imperative practical-exercise calls after Q&A dialogue", () => {
    const prompt = [
      "AAA executed an affidavit:",
      "Q: What happened?",
      "A: Carson threatened me.",
      "Based on these narrations, prepare the information charging the appropriate crime. Omit the caption and certification.",
    ].join("\n\n");

    const { factPattern, questionPrompt } = splitCall(prompt);
    expect(factPattern).toContain("A: Carson threatened me.");
    expect(questionPrompt).toBe(
      "Based on these narrations, prepare the information charging the appropriate crime. Omit the caption and certification.",
    );
    expect(`${factPattern}\n\n${questionPrompt}`).toBe(prompt);
  });

  it("handles sentences ending with American-style punctuation inside quotes", () => {
    const prompt =
      "The statute states: “No law shall be made respecting an establishment of religion.” Is the ordinance valid? Explain.";
    const { factPattern, questionPrompt } = splitCall(prompt);
    expect(factPattern).toBe(
      "The statute states: “No law shall be made respecting an establishment of religion.”",
    );
    expect(questionPrompt).toBe("Is the ordinance valid? Explain.");
  });

  it("round-trips EVERY entry in the SC Bar corpus with zero words lost", () => {
    const entries = loadAllScBarEntries();
    expect(entries.length).toBeGreaterThan(0);

    for (const entry of entries) {
      const { factPattern, questionPrompt } = splitCall(entry.promptText);
      expect(questionPrompt.length, `${entry.id} has empty questionPrompt`).toBeGreaterThan(0);

      const roundTripped =
        factPattern === ""
          ? questionPrompt === entry.promptText
          : `${factPattern} ${questionPrompt}` === entry.promptText ||
            `${factPattern}\n\n${questionPrompt}` === entry.promptText;

      expect(roundTripped, `Round-trip failed for ${entry.id}`).toBe(true);

      // Must never split an adjacent (a)/(b) call across factPattern and questionPrompt
      if (/\(b\)\s+/.test(questionPrompt) && /\(a\)\s+/.test(factPattern)) {
        throw new Error(`Split between (a) and (b) in ${entry.id}`);
      }
    }
  });
});
