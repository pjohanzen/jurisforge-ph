// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildReport, updateSessionDrafts } from "@/lib/services/sessions";
import type { ExamAttempt, ExamQuestion, SprintItemDraft } from "@/lib/types/domain";

const question = (id: string) => ({ id, spjiSubjectId: "civil" }) as ExamQuestion;
const essay = (id: string, questionId: string, score: number) =>
  ({ id, questionId, createdAt: id, evaluation: { total_score: score } }) as ExamAttempt;
const draft = (questionId: string, attemptId: string) => ({ questionId, attemptId }) as SprintItemDraft;

describe("session report", () => {
  it("does not credit a draft that points to an essay on another question", () => {
    const drafts = { q1: draft("q1", "e2"), q2: draft("q2", "e2") };
    const report = buildReport([question("q1"), question("q2")], drafts, [essay("e2", "q2", 10)]);
    expect(report.items.map((i) => i.attemptId)).toEqual([null, "e2"]);
  });
});

describe("session clock", () => {
  it("cannot be set above the time the session started with", async () => {
    const row = { id: "s", questions: [], drafts: {}, total_time_seconds: 2160, remaining_seconds: 100, status: "IN_PROGRESS" };
    let saved: Record<string, unknown> = {};
    const q: Record<string, unknown> = {
      update: (patch: Record<string, unknown>) => ((saved = patch), q),
      maybeSingle: async () => ({ data: { ...row, ...saved }, error: null }),
    };
    for (const name of ["select", "eq"]) q[name] = () => q;
    await updateSessionDrafts({ from: () => q } as never, "u", "s", { remainingSeconds: 21_600 });
    expect(saved.remaining_seconds).toBe(2160);
  });
});
