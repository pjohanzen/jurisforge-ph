import { afterEach, describe, expect, it, vi } from "vitest";
import { pickDrillQuestion } from "./useScBarDrill";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("pickDrillQuestion", () => {
  it("opens the first question the student has not answered", () => {
    expect(pickDrillQuestion(["q1", "q2", "q3"], ["q1"])).toBe("q2");
  });
  it("returns to the one answered longest ago when all are answered", () => {
    expect(pickDrillQuestion(["q1", "q2", "q3"], ["q2", "q3", "q1", "q2"])).toBe("q1");
  });
  it("has nothing to offer without official questions", () => {
    expect(pickDrillQuestion([], ["q1"])).toBeUndefined();
  });
  it("skips a hidden sensitive question in hide mode", () => {
    vi.stubEnv("NEXT_PUBLIC_SENSITIVE_QUESTIONS", "hide");
    expect(pickDrillQuestion(["sc-2024-criminal-20", "q2"], [])).toBe("q2");
    expect(pickDrillQuestion(["sc-2024-criminal-20"], [])).toBeUndefined();
  });
  it("keeps a sensitive question eligible in note mode", () => {
    vi.stubEnv("NEXT_PUBLIC_SENSITIVE_QUESTIONS", "note");
    expect(pickDrillQuestion(["sc-2024-criminal-20", "q2"], [])).toBe(
      "sc-2024-criminal-20"
    );
  });
});
