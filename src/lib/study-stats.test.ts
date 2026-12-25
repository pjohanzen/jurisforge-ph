import { describe, expect, it } from "vitest";
import { computeStreakDays, computeTodayCount } from "./study-stats";
import type { ExamAttempt } from "./types/domain";

const at = (...times: string[]) =>
  times.map((createdAt, i) => ({ id: String(i), createdAt }) as ExamAttempt);

// 16:00 UTC is midnight in Manila.
const NOW = new Date("2026-12-24T03:00:00Z"); // 11:00, Dec 24 in Manila

describe("study days follow Manila time", () => {
  it("counts an essay written just after Manila midnight as today", () => {
    expect(computeTodayCount(at("2026-12-23T16:00:00Z"), NOW)).toBe(1);
    expect(computeTodayCount(at("2026-12-23T15:59:59Z"), NOW)).toBe(0);
  });

  it("counts consecutive days, whatever the order and however many essays a day", () => {
    const attempts = at(
      "2026-12-22T05:00:00Z",
      "2026-12-24T01:00:00Z",
      "2026-12-23T05:00:00Z",
      "2026-12-23T06:00:00Z"
    );
    expect(computeStreakDays(attempts, NOW)).toBe(3);
  });

  it("keeps yesterday's streak alive until today ends, then drops it", () => {
    const attempts = at("2026-12-23T05:00:00Z", "2026-12-22T05:00:00Z");
    expect(computeStreakDays(attempts, NOW)).toBe(2);
    expect(computeStreakDays(attempts, new Date("2026-12-24T16:00:00Z"))).toBe(0);
  });

  it("is zero for a new student and ignores broken dates", () => {
    expect(computeStreakDays([], NOW)).toBe(0);
    expect(computeStreakDays(at("not a date"), NOW)).toBe(0);
  });
});
