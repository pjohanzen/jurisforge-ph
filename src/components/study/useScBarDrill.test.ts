import { describe, expect, it } from "vitest";
import { pickDrillQuestion } from "./useScBarDrill";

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
});
