import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  getCorpusEntries,
  getCorpusEntryById,
  toExamQuestion,
} from "./load";

describe("corpus loader", () => {
  it("loads all SC Bar entries from disk once and caches the array", () => {
    const first = getCorpusEntries();
    const second = getCorpusEntries();

    expect(first.length).toBe(588);
    expect(second).toBe(first);
  });

  it("looks up entries by stable id and returns undefined for missing ids", () => {
    const civil2026Q1 = getCorpusEntryById("sc-2026-civil-01");
    expect(civil2026Q1).toBeDefined();
    expect(civil2026Q1?.barYear).toBe(2026);
    expect(civil2026Q1?.spjiSubjectId).toBe("civil");
    expect(civil2026Q1?.sourceLabel).toBe("2026 Bar · Civil Law · Q1");

    const rem2022P2Q7 = getCorpusEntryById("sc-2022-remedial-ethics-p2-07");
    expect(rem2022P2Q7).toBeDefined();
    expect(rem2022P2Q7?.barYear).toBe(2022);
    expect(rem2022P2Q7?.spjiSubjectId).toBe("remedial-ethics");

    expect(getCorpusEntryById("sc-1999-nonexistent-01")).toBeUndefined();
  });

  it("converts a BarCorpusEntry to an ExamQuestion matching the domain contract", () => {
    const entry = getCorpusEntryById("sc-2026-civil-01");
    expect(entry).toBeDefined();

    const q = toExamQuestion(entry!);
    expect(q.id).toBe("sc-2026-civil-01");
    expect(q.spjiSubjectId).toBe("civil");
    expect(q.subject).toBe(entry!.subject);
    expect(q.topic).toBe(entry!.subject); // syllabusTopic is null -> falls back to printed subject
    expect(q.yearLevel).toBe("Bar");
    expect(q.mode).toBe("SC_BAR");
    expect(q.difficulty).toBe("BAR_STANDARD");
    expect(q.cutOffLabel).toBe("Law as of the 2026 Bar cut-off");
    expect(q.sourceType).toBe("SC_BAR");
    expect(q.sourceLabel).toBe("2026 Bar · Civil Law · Q1");
    expect(q.sourceUrl).toBe(entry!.sourceUrl);
    expect(q.barYear).toBe(2026);
    expect(q.questionNumber).toBe(1);
    expect(q.timeLimitSeconds).toBe(720);
    expect(q.materialFacts).toEqual([]);
    expect(q.controllingDoctrines).toEqual([]);
    expect(q.suggestedAnswer).toBeUndefined();
    expect("suggestedAnswer" in q).toBe(false);
    expect(q.factPattern.length).toBeGreaterThan(50);
    expect(q.questionPrompt).toBe("Is the sale by Mercy to Nelson valid? Explain.");
  });

  it("uses syllabusTopic when present instead of printed subject", () => {
    const entry = getCorpusEntryById("sc-2026-civil-01")!;
    const withTopic = toExamQuestion({ ...entry, syllabusTopic: "Property Relations" });
    expect(withTopic.topic).toBe("Property Relations");
  });
});
