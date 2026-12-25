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
  it("sends remainingSeconds through the atomic RPC, which caps it at the session time", async () => {
    const row = { id: "s", questions: [], drafts: {}, total_time_seconds: 2160, remaining_seconds: 100, status: "IN_PROGRESS" };
    const state = { ...row };
    const calls: { name: string; args: Record<string, unknown> }[] = [];
    const query: Record<string, unknown> = {};
    query.select = () => query;
    query.eq = () => query;
    query.maybeSingle = async () => ({ data: { ...state }, error: null });
    const supabase = {
      rpc: async (name: string, args: Record<string, unknown>) => {
        calls.push({ name, args });
        state.remaining_seconds = Math.min(
          Number(args.p_remaining_seconds ?? state.remaining_seconds),
          state.total_time_seconds
        );
        return { data: { found: true, submitted: false, conflicts: [] }, error: null };
      },
      from: () => query,
    };

    const result = await updateSessionDrafts(supabase as never, "u", "s", { remainingSeconds: 21_600 });
    expect(calls).toEqual([
      {
        name: "save_session_drafts",
        args: {
          p_user_id: "u",
          p_session_id: "s",
          p_drafts: {},
          p_remaining_seconds: 21_600,
          p_submit: false,
        },
      },
    ]);
    expect(result?.session.remainingSeconds).toBe(2160);
    expect(result?.conflicts).toEqual([]);
  });
});
