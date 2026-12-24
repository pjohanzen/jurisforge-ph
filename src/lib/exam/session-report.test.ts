import { describe, expect, it } from "vitest";
import {
  SPJI_WEIGHTS,
  buildSessionReportFromAttempts,
  computeSessionReport,
} from "@/lib/exam/session-report";
import type { ExamAttempt } from "@/lib/types/domain";

describe("computeSessionReport", () => {
  it("uses the official weights and a pass line of 75", () => {
    expect(SPJI_WEIGHTS).toEqual({
      political: 15,
      "commercial-tax": 20,
      civil: 20,
      labor: 10,
      criminal: 10,
      "remedial-ethics": 25,
    });
    expect(computeSessionReport([]).passingLine).toBe(75);
  });

  it("weights all six subjects of a full mock", () => {
    const report = computeSessionReport([
      { questionId: "p", spjiSubjectId: "political", scoreOutOfTen: 8, attemptId: "a1" },
      { questionId: "t", spjiSubjectId: "commercial-tax", scoreOutOfTen: 7, attemptId: "a2" },
      { questionId: "c", spjiSubjectId: "civil", scoreOutOfTen: 9, attemptId: "a3" },
      { questionId: "l", spjiSubjectId: "labor", scoreOutOfTen: 6, attemptId: "a4" },
      { questionId: "k", spjiSubjectId: "criminal", scoreOutOfTen: 5, attemptId: "a5" },
      { questionId: "r", spjiSubjectId: "remedial-ethics", scoreOutOfTen: 10, attemptId: "a6" },
    ]);
    // (80*15 + 70*20 + 90*20 + 60*10 + 50*10 + 100*25) / 100
    expect(report.weightedPct).toBe(80);
    expect(report.coveredWeight).toBe(100);
  });

  it("leaves ungraded items out instead of counting them as 0", () => {
    const report = computeSessionReport([
      { questionId: "c", spjiSubjectId: "civil", scoreOutOfTen: 9, attemptId: "a1" },
      { questionId: "l", spjiSubjectId: "labor", scoreOutOfTen: null, attemptId: "pending" },
      { questionId: "r", spjiSubjectId: "remedial-ethics" },
    ]);
    expect(report.weightedPct).toBe(90);
    expect(report.coveredWeight).toBe(20);
    const ungraded = report.items.filter((item) => item.scorePct === null);
    expect(ungraded.map((item) => item.questionId)).toEqual(["l", "r"]);
    // An ungraded item never points at an attempt, even if one was pending.
    expect(ungraded.every((item) => item.attemptId === null)).toBe(true);
  });

  it("counts a graded blank answer as 0", () => {
    const report = computeSessionReport([
      { questionId: "c", spjiSubjectId: "civil", scoreOutOfTen: 8, attemptId: "a1" },
      { questionId: "k", spjiSubjectId: "criminal", scoreOutOfTen: 0, attemptId: "a2" },
    ]);
    // (80*20 + 0*10) / 30
    expect(report.weightedPct).toBe(53.3);
    expect(report.coveredWeight).toBe(30);
    expect(report.items[1]).toMatchObject({ scorePct: 0, attemptId: "a2", weight: 10 });
  });

  it("averages two answers in one subject before weighting", () => {
    const report = computeSessionReport([
      { questionId: "c1", spjiSubjectId: "civil", scoreOutOfTen: 10 },
      { questionId: "c2", spjiSubjectId: "civil", scoreOutOfTen: 6 },
      { questionId: "l", spjiSubjectId: "labor", scoreOutOfTen: 5 },
    ]);
    // civil 80 at 20, labor 50 at 10
    expect(report.weightedPct).toBe(70);
    expect(report.coveredWeight).toBe(30);
  });

  it("has no headline score when nothing is graded", () => {
    const report = computeSessionReport([{ questionId: "c", spjiSubjectId: "civil" }]);
    expect(report.weightedPct).toBeNull();
    expect(report.coveredWeight).toBe(0);
  });

  it("clamps scores and prefers scorePct", () => {
    const report = computeSessionReport([
      { questionId: "a", spjiSubjectId: "civil", scoreOutOfTen: 14 },
      { questionId: "b", spjiSubjectId: "labor", scoreOutOfTen: 2, scorePct: 75 },
      { questionId: "c", spjiSubjectId: "criminal", scoreOutOfTen: Number.NaN },
    ]);
    expect(report.items.map((item) => item.scorePct)).toEqual([100, 75, null]);
  });
});

describe("buildSessionReportFromAttempts", () => {
  const attempt = (id: string, score: number | null): ExamAttempt => ({
    id,
    questionId: id,
    answer: "",
    scratchpad: "",
    highlights: [],
    timeSpentSeconds: 1,
    createdAt: "2026-12-24T00:00:00.000Z",
    ...(score === null
      ? {}
      : { evaluation: { total_score: score } as ExamAttempt["evaluation"] }),
  });

  it("treats an attempt without an evaluation as ungraded", () => {
    const report = buildSessionReportFromAttempts(
      [
        { id: "q1", spjiSubjectId: "civil" },
        { id: "q2", spjiSubjectId: "labor" },
        { id: "q3", spjiSubjectId: "criminal" },
      ],
      { q1: attempt("q1", 7), q2: attempt("q2", null) }
    );
    expect(report.items.map((item) => item.scorePct)).toEqual([70, null, null]);
    expect(report.items.map((item) => item.attemptId)).toEqual(["q1", null, null]);
    expect(report.weightedPct).toBe(70);
  });
});
