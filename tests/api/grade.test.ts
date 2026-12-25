// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/exam/grade/route";
import { AiTimeoutError, AiUnavailableError } from "@/lib/ai/client";
import { AppHttpError } from "@/lib/http";
import type { AlacEvaluation, ExamAttempt } from "@/lib/types/domain";
import { ATTEMPT_ID, USER, call, demoEnv, liveEnv, readError } from "./helpers";

const m = vi.hoisted(() => ({
  gradeEssayWithAi: vi.fn(),
  getEssayByIdAdmin: vi.fn(),
  insertEssay: vi.fn(),
  ownsRow: vi.fn(),
  consumeQuota: vi.fn(),
  refundQuota: vi.fn(),
  enforceWriteLimit: vi.fn(),
  getUsageSnapshot: vi.fn(),
  getQuestionForUser: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({
  getAuthUser: async () => USER,
  createServerSupabase: async () => ({}),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase: () => ({}) }));
vi.mock("@/lib/ai/grade", async (original) => ({
  ...(await original<typeof import("@/lib/ai/grade")>()),
  gradeEssayWithAi: m.gradeEssayWithAi,
}));
vi.mock("@/lib/services/essays", () => ({
  getEssayByIdAdmin: m.getEssayByIdAdmin,
  insertEssay: m.insertEssay,
  ownsRow: m.ownsRow,
}));
vi.mock("@/lib/services/usage", () => ({
  consumeQuota: m.consumeQuota,
  refundQuota: m.refundQuota,
  enforceWriteLimit: m.enforceWriteLimit,
  getUsageSnapshot: m.getUsageSnapshot,
}));
vi.mock("@/lib/services/profile", () => ({
  getProfileWithPlan: async () => ({ rawPlan: { planTier: "free", planExpiresAt: null } }),
}));
vi.mock("@/lib/services/questions", async (original) => ({
  ...(await original<typeof import("@/lib/services/questions")>()),
  getQuestionForUser: m.getQuestionForUser,
}));

const evaluation = { total_score: 8 } as AlacEvaluation;
const stored = { id: ATTEMPT_ID, questionId: "civil-001", answer: "No.", evaluation } as ExamAttempt;
const body = {
  attemptId: ATTEMPT_ID,
  questionId: "civil-001",
  answer: "No. Under Article 1544 of the Civil Code, ownership passes to the first possessor in good faith.",
  timeSpentSeconds: 300,
  mode: "SC_BAR",
};

beforeEach(() => {
  liveEnv();
  m.getEssayByIdAdmin.mockResolvedValue(null);
  m.getQuestionForUser.mockResolvedValue({
    id: "civil-001",
    sourceType: "PRACTICE_LAB",
    subject: "Civil Law",
    materialFacts: [],
    controllingDoctrines: [],
  });
  m.ownsRow.mockResolvedValue(false);
  m.gradeEssayWithAi.mockResolvedValue(evaluation);
  m.insertEssay.mockResolvedValue({ attempt: stored, created: true });
  m.consumeQuota.mockResolvedValue(undefined);
  m.refundQuota.mockResolvedValue(undefined);
  m.enforceWriteLimit.mockResolvedValue(undefined);
  m.getUsageSnapshot.mockResolvedValue({ meters: {}, resetAt: "2026-12-25T00:00:00+08:00" });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("POST /api/exam/grade, live", () => {
  it("charges once and stores the essay under the caller", async () => {
    const res = await POST(call("/x", { body }));
    expect(res.status).toBe(200);
    expect(m.consumeQuota).toHaveBeenCalledTimes(1);
    expect(m.refundQuota).not.toHaveBeenCalled();
    expect(m.insertEssay.mock.calls[0][1]).toMatchObject({ userId: USER.id, attemptId: ATTEMPT_ID });
  });

  it("returns the stored grade on a retry without charging or grading again", async () => {
    m.getEssayByIdAdmin.mockResolvedValue({ userId: USER.id, attempt: stored });
    const res = await POST(call("/x", { body }));
    expect((await res.json()).attempt.id).toBe(ATTEMPT_ID);
    expect(m.consumeQuota).not.toHaveBeenCalled();
    expect(m.gradeEssayWithAi).not.toHaveBeenCalled();
  });

  it("never reveals another student's essay behind a guessed id", async () => {
    m.getEssayByIdAdmin.mockResolvedValue({ userId: "someone-else", attempt: stored });
    const res = await POST(call("/x", { body }));
    expect(res.status).toBe(409);
    expect(JSON.stringify(await res.json())).not.toContain("No.");
  });

  it("gives the quota back and stores nothing when the AI fails", async () => {
    m.gradeEssayWithAi.mockRejectedValue(new AiUnavailableError("upstream exploded: secret detail"));
    const res = await POST(call("/x", { body }));
    const error = await readError(res);
    expect(res.status).toBe(502);
    expect(error).toMatchObject({ code: "ai_unavailable", retryable: true });
    expect(error.message).not.toContain("secret detail");
    expect(m.refundQuota).toHaveBeenCalledTimes(1);
    expect(m.insertEssay).not.toHaveBeenCalled();
  });

  it("gives the quota back and returns 504 when the AI times out", async () => {
    m.gradeEssayWithAi.mockRejectedValue(new AiTimeoutError("timed out with AIzaFakeKey123456"));
    const res = await POST(call("/x", { body }));
    const error = await readError(res);
    expect(res.status).toBe(504);
    expect(error).toMatchObject({ code: "ai_timeout", retryable: true });
    expect(error.message).not.toContain("AIzaFakeKey123456");
    expect(m.refundQuota).toHaveBeenCalledTimes(1);
    expect(m.insertEssay).not.toHaveBeenCalled();
  });

  it("gives the quota back when saving fails", async () => {
    m.insertEssay.mockRejectedValue(new AppHttpError("internal"));
    expect((await POST(call("/x", { body }))).status).toBe(500);
    expect(m.refundQuota).toHaveBeenCalledTimes(1);
  });

  it("charges only the request that stored the row when two race", async () => {
    m.insertEssay.mockResolvedValue({ attempt: stored, created: false });
    expect((await POST(call("/x", { body }))).status).toBe(200);
    expect(m.refundQuota).toHaveBeenCalledTimes(1);
  });

  it("does not grade once the daily limit is reached", async () => {
    const resetAt = "2026-12-25T00:00:00+08:00";
    m.consumeQuota.mockRejectedValue(new AppHttpError("quota_exceeded", undefined, { resetAt, kind: "grade" }));
    const res = await POST(call("/x", { body }));
    expect(res.status).toBe(429);
    expect(await readError(res)).toMatchObject({ code: "quota_exceeded", resetAt });
    expect(m.gradeEssayWithAi).not.toHaveBeenCalled();
    expect(m.refundQuota).not.toHaveBeenCalled();
  });

  it("scores a blank answer zero without the AI or the quota", async () => {
    const res = await POST(call("/x", { body: { ...body, answer: "   " } }));
    expect(res.status).toBe(200);
    expect(m.insertEssay.mock.calls[0][1].evaluation.total_score).toBe(0);
    expect(m.consumeQuota).not.toHaveBeenCalled();
    expect(m.gradeEssayWithAi).not.toHaveBeenCalled();
  });

  it("ignores the client's copy of a question the server knows", async () => {
    const question = { id: "civil-001", spjiSubjectId: "civil", subject: "x", topic: "x", factPattern: "Rigged", questionPrompt: "x" };
    await POST(call("/x", { body: { ...body, question } }));
    const input = m.gradeEssayWithAi.mock.calls[0][0];
    expect(input.isClientProvidedQuestion).toBe(false);
    expect(input.question.factPattern).toBeUndefined();
  });

  it("never lets an unknown question pass as an official one", async () => {
    m.getQuestionForUser.mockResolvedValue(null);
    const question = { id: "sc-2026-civil-99", spjiSubjectId: "civil", subject: "x", topic: "x", factPattern: "Invented", questionPrompt: "x", sourceType: "SC_BAR" };
    await POST(call("/x", { body: { ...body, questionId: "sc-2026-civil-99", question } }));
    expect(m.gradeEssayWithAi.mock.calls[0][0]).toMatchObject({
      isClientProvidedQuestion: true,
      question: { sourceType: "PRACTICE_LAB" },
    });
  });

  it("drops links to essays and sessions the caller does not own", async () => {
    const foreign = "44444444-4444-4444-8444-444444444444";
    await POST(call("/x", { body: { ...body, parentAttemptId: foreign, sessionId: foreign } }));
    expect(m.insertEssay.mock.calls[0][1]).toMatchObject({ parentAttemptId: null, sessionId: null });
  });

  it("returns 404 for a question nobody knows", async () => {
    m.getQuestionForUser.mockResolvedValue(null);
    expect((await POST(call("/x", { body }))).status).toBe(404);
    expect(m.consumeQuota).not.toHaveBeenCalled();
  });
});

describe("POST /api/exam/grade, demo", () => {
  it("labels the result as a local check, never as an AI grade", async () => {
    demoEnv();
    const res = await POST(call("/x", { body }));
    const { attempt } = await res.json();
    expect(attempt.evaluation.source).toBe("local_check");
    expect(m.gradeEssayWithAi).not.toHaveBeenCalled();
  });
});
