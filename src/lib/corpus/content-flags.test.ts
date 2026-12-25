import { afterEach, describe, expect, it, vi } from "vitest";
import {
  filterVisibleQuestions,
  isHiddenSensitiveQuestion,
  isSensitiveQuestion,
  SENSITIVE_QUESTIONS,
  sensitiveContentNote,
  sensitiveMode,
} from "./content-flags";
import { getCorpusEntry } from "./load";

const SENSITIVE_ID = "sc-2024-criminal-20";
const NOTE = "Content note: this question involves the sexual abuse of a minor.";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sensitive question config", () => {
  it("maps sc-2024-criminal-20 and confirms it exists in the corpus", () => {
    expect(SENSITIVE_QUESTIONS[SENSITIVE_ID]).toEqual({
      theme: "sexual abuse of a minor",
    });
    expect(isSensitiveQuestion(SENSITIVE_ID)).toBe(true);
    expect(isSensitiveQuestion("sc-2024-criminal-19")).toBe(false);
    expect(getCorpusEntry(SENSITIVE_ID)).toBeDefined();
  });

  it("defaults to note mode and shows one quiet content note", () => {
    vi.stubEnv("NEXT_PUBLIC_SENSITIVE_QUESTIONS", "");
    expect(sensitiveMode()).toBe("note");
    expect(isHiddenSensitiveQuestion(SENSITIVE_ID)).toBe(false);
    expect(sensitiveContentNote(SENSITIVE_ID)).toBe(NOTE);
    expect(sensitiveContentNote("sc-2024-criminal-19")).toBeNull();
    expect(filterVisibleQuestions([{ id: SENSITIVE_ID }, { id: "other" }])).toHaveLength(2);
  });

  it("treats unknown values as note mode", () => {
    vi.stubEnv("NEXT_PUBLIC_SENSITIVE_QUESTIONS", "nonsense");
    expect(sensitiveMode()).toBe("note");
    expect(sensitiveContentNote(SENSITIVE_ID)).toBe(NOTE);
  });

  it("hides the flagged question from lists in hide mode with no content note", () => {
    vi.stubEnv("NEXT_PUBLIC_SENSITIVE_QUESTIONS", "hide");
    expect(sensitiveMode()).toBe("hide");
    expect(isHiddenSensitiveQuestion(SENSITIVE_ID)).toBe(true);
    expect(isHiddenSensitiveQuestion("sc-2024-criminal-19")).toBe(false);
    expect(sensitiveContentNote(SENSITIVE_ID)).toBeNull();
    expect(
      filterVisibleQuestions([{ id: SENSITIVE_ID }, { id: "sc-2024-criminal-19" }]).map(
        (item) => item.id
      )
    ).toEqual(["sc-2024-criminal-19"]);
  });
});
