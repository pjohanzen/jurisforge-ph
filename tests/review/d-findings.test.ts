// @vitest-environment node
// Reviewer D: tests that prove findings in docs/qa/D-security-review.md. They assert the CURRENT
// (unsafe) behaviour, so each one is expected to start failing once its finding is fixed.
import { createHmac } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as webhook } from "@/app/api/billing/paymongo/webhook/route";
import { buildPracticeLabExamQuestion } from "@/components/study/study-helpers";
import { getExamDraftKey } from "@/components/exam/draft-storage";
import type { StudyPack } from "@/lib/types/domain";

const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminSupabase: () => ({ rpc: m.rpc }),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("D-03: a test-mode PayMongo payment grants Pro on a live deployment", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_test");
    // The deployment is configured for real money.
    vi.stubEnv("PAYMONGO_SECRET_KEY", "sk_live_realmoney");
    vi.stubEnv("PAYMONGO_WEBHOOK_SECRET", "whsk_shared");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("passes a livemode:false event to apply_checkout_payment", async () => {
    m.rpc.mockResolvedValue({ data: "applied", error: null });
    const raw = JSON.stringify({
      data: {
        id: "evt_test_1",
        attributes: {
          type: "checkout_session.payment.paid",
          livemode: false,
          data: {
            id: "cs_test_1",
            attributes: { payments: [{ attributes: { amount: 44_900, status: "paid" } }] },
          },
        },
      },
    });
    const at = Math.floor(Date.now() / 1000);
    const sig = createHmac("sha256", "whsk_shared").update(`${at}.${raw}`).digest("hex");
    const res = await webhook(
      new Request("http://localhost:3000/api/billing/paymongo/webhook", {
        method: "POST",
        headers: { "content-type": "application/json", "paymongo-signature": `t=${at},te=${sig},li=` },
        body: raw,
      })
    );
    expect(res.status).toBe(200);
    expect(m.rpc).toHaveBeenCalledWith(
      "apply_checkout_payment",
      expect.objectContaining({ p_checkout_session_id: "cs_test_1", p_livemode: false })
    );
  });
});

describe("D-02: Practice Lab questions from different packs share one id", () => {
  const pack = (id: string, prompt: string): StudyPack =>
    ({
      id,
      createdAt: "2026-12-01T00:00:00.000Z",
      subject: "Civil Law",
      spjiSubjectId: "civil",
      coverage: "Obligations",
      doctrines: [],
      flashcards: [],
      practiceQuestions: [
        { id: "plq-1", topic: "Topic", prompt, keyIssues: ["issue"], suggestedAlacSummary: "summary" },
      ],
      source: "ai",
    }) as unknown as StudyPack;

  it("gives two different problems the same question id and the same draft key", () => {
    const a = pack("11111111-1111-4111-8111-111111111111", "Pack A facts about a sale. Is the sale valid?");
    const b = pack("22222222-2222-4222-8222-222222222222", "Pack B facts about a lease. Is the lease void?");
    const qa = buildPracticeLabExamQuestion(a, a.practiceQuestions[0]);
    const qb = buildPracticeLabExamQuestion(b, b.practiceQuestions[0]);
    expect(qa.factPattern).not.toBe(qb.factPattern);
    expect(qa.id).toBe(qb.id);
    expect(getExamDraftKey("user-1", qa.id)).toBe(getExamDraftKey("user-1", qb.id));
  });
});
