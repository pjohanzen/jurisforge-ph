import { describe, expect, it } from "vitest";
import { PH_CODALS, searchCodals } from "@/lib/codals/ph-codals";
import {
  addHighlight,
  clearHighlights,
  formatTime,
  getFallbackEvaluation,
  tickTime,
} from "@/lib/exam-utils";
import { computeSpjiGwa } from "@/lib/store";
import {
  barSubjects,
  sampleQuestions,
  spjiBarSubjects,
} from "@/lib/syllabus/ph-subjects";
import type { ExamAttempt } from "@/types/exam";

describe("exam utilities & Philippine Bar Phase 1 invariants", () => {
  it("adds, deduplicates overlaps, and clears colored highlights", () => {
    const first = addHighlight([], {
      start: 2,
      end: 8,
      color: "yellow",
      text: "materi",
    });
    expect(first).toHaveLength(1);
    const replaced = addHighlight(first, {
      start: 4,
      end: 10,
      color: "pink",
      text: "terial",
    });
    expect(replaced).toHaveLength(1);
    expect(replaced[0].color).toBe("pink");
    expect(clearHighlights(replaced)).toEqual([]);
  });

  it("does not tick below zero and formats countdowns", () => {
    expect(tickTime(1)).toBe(0);
    expect(tickTime(0)).toBe(0);
    expect(formatTime(720)).toBe("12:00");
  });

  it("returns a complete fallback ALAC evaluation for empty and strong answers", () => {
    const empty = getFallbackEvaluation("");
    expect(empty.total_score).toBe(0);
    expect(empty.application.missed_material_facts.length).toBeGreaterThan(0);
    expect(empty.improved_version_preserving_voice).toContain("No");

    const strong = getFallbackEvaluation(
      "No. Under Article 1475 and Article 1544 of the Civil Code, notarization is not required for validity, and in a double sale of movables ownership passes to the buyer who first takes possession in good faith. Here, although Ben paid in full and Ana promised delivery on 10 January, Cara bought and received the same car in good faith. Hence, Ben should seek rescission and damages.",
      sampleQuestions[0].materialFacts
    );
    expect(strong.total_score).toBeGreaterThanOrEqual(8);
    expect(strong.application.spotted_facts.length).toBeGreaterThanOrEqual(2);
  });

  it("enforces official 6-subject SPJI Bar weights summing strictly to 100%", () => {
    expect(spjiBarSubjects).toHaveLength(6);
    const totalWeight = spjiBarSubjects.reduce((sum, s) => sum + s.weight, 0);
    expect(totalWeight).toBe(100);
    expect(barSubjects).toHaveLength(8);
    expect(sampleQuestions.length).toBeGreaterThanOrEqual(70);
    spjiBarSubjects.forEach((subject) => {
      const hasDefault = sampleQuestions.some(
        (q) => q.id === subject.defaultQuestionId
      );
      expect(hasDefault).toBe(true);
      const count = sampleQuestions.filter(
        (q) => q.spjiSubjectId === subject.id
      ).length;
      expect(count).toBeGreaterThanOrEqual(10);
      expect(count).toBeLessThanOrEqual(50);
    });
  });

  it("computes accurate weighted SPJI Projected Bar GWA against the 75% passing threshold", () => {
    const makeAttempt = (questionId: string, totalScore: number): ExamAttempt => ({
      id: `a-${questionId}`,
      questionId,
      answer: "Sample",
      scratchpad: "",
      highlights: [],
      timeSpentSeconds: 300,
      createdAt: new Date().toISOString(),
      evaluation: {
        total_score: totalScore,
        categorical_answer: { score: 2, status: "PASS", feedback: "" },
        legal_basis: {
          score: 2,
          status: "PASS",
          feedback: "",
          cited_correctly: [],
          missing_or_inaccurate: [],
        },
        application: {
          score: 3,
          status: "PASS",
          feedback: "",
          spotted_facts: [],
          missed_material_facts: [],
        },
        conclusion: { score: 1, status: "PASS", feedback: "" },
        bar_examiner_overall_note: "",
        improved_version_preserving_voice: "",
      },
    });

    // Remedial/Ethics (25% weight) at 8.0 (80%) + Civil (20% weight) at 7.0 (70%)
    // Weighted = (80*0.25 + 70*0.20) / 0.45 = (20 + 14) / 0.45 = 75.55 -> 75.6% (Passing)
    const passing = computeSpjiGwa([
      makeAttempt("remedial-001", 8.0),
      makeAttempt("civil-001", 7.0),
    ]);
    expect(passing.coveredWeight).toBe(45);
    expect(passing.projectedGwa).toBe(75.6);
    expect(passing.isPassing).toBe(true);

    // Low Remedial/Ethics pulls GWA below 75%
    const failing = computeSpjiGwa([
      makeAttempt("remedial-001", 6.0),
      makeAttempt("civil-001", 7.5),
    ]);
    expect(failing.isPassing).toBe(false);
  });

  it("covers all 6 SPJI subjects in the verified Philippine Codal library", () => {
    expect(PH_CODALS.length).toBeGreaterThanOrEqual(15);
    spjiBarSubjects.forEach((subject) => {
      const results = searchCodals("", subject.id);
      expect(results.length).toBeGreaterThan(0);
    });
    expect(searchCodals("1544").some((c) => c.id === "cc-art1544")).toBe(true);
    expect(searchCodals("CPRA").some((c) => c.id === "cpra-canon3-sec13")).toBe(
      true
    );
  });

  it("aligns Practice Lab doctrines, flashcards, and practice questions strictly to the entered coverage topic", async () => {
    const { POST } = await import("@/app/api/practice-lab/generate/route");
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const req = new Request("http://localhost/api/practice-lab/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: "Evidence",
          coverage: "Hearsay Rule and Dying Declaration",
          questionCount: 1,
        }),
      });
      const res = await POST(req);
      expect(res.status).toBe(200);
      const { pack, usage } = await res.json();
      expect(usage.meters.study_pack).toBeDefined();
      expect(pack.subject).toBe("Evidence");
      expect(pack.doctrines[0].title.toLowerCase()).toContain("dying declaration");
      expect(pack.flashcards[0].front.toLowerCase()).toContain("dying declaration");
      expect(pack.practiceQuestions).toHaveLength(1);
      expect(pack.practiceQuestions[0].topic.toLowerCase()).toContain("dying declaration");
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });
});
