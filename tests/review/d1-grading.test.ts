// @vitest-environment node
// Reviewer D1. These assert the CURRENT (unsafe) behaviour, so each should fail once its finding is fixed.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as grade } from "@/app/api/exam/grade/route";
import { getBaseCitationAllowlist, stripDisallowedCitations } from "@/lib/ai/citation-guard";
import { getUserLibrary } from "@/lib/services/library";
import { USER, call, liveEnv } from "../api/helpers";

type Row = Record<string, unknown>;
const m = vi.hoisted(() => ({
  generateJson: vi.fn(),
  rpc: vi.fn(),
  inserted: [] as Record<string, unknown>[],
  rejectNul: true,
}));

/** Minimal PostgREST stand-in: reads find nothing, inserts echo, and NUL is refused as Postgres does. */
function table() {
  let row: Row | null = null;
  const done = async () => {
    if (!row) return { data: null, error: null };
    if (m.rejectNul && JSON.stringify(row).includes("\\u0000")) {
      return { data: null, error: { code: "22P05", message: "unsupported Unicode escape sequence" } };
    }
    m.inserted.push(row);
    return { data: { bookmarked: false, created_at: "2026-12-25T00:00:00Z", ...row }, error: null };
  };
  const q: Record<string, unknown> = {
    insert: (r: Row) => ((row = r), q),
    maybeSingle: done,
    single: done,
    then: (ok: (v: unknown) => unknown) => ok({ data: [], error: null }),
  };
  for (const name of ["select", "eq", "order", "limit", "in", "or"]) q[name] = () => q;
  return q;
}
vi.mock("@/lib/supabase/server", () => ({
  getAuthUser: async () => USER,
  createServerSupabase: async () => ({ from: table, rpc: async () => ({ data: [], error: null }) }),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase: () => ({ from: table, rpc: m.rpc }) }));
vi.mock("@/lib/ai/client", async (original) => ({
  ...(await original<typeof import("@/lib/ai/client")>()),
  generateJson: m.generateJson,
  embedText: async () => null,
}));

const FAKE = "Dimaculangan v. Pagsisihan, G.R. No. 999999";
const model = (cited: string, answer = "Yes.") => ({
  categorical_answer: { score: 2, status: "PASS", feedback: "ok" },
  legal_basis: { score: 3, status: "PASS", cited_correctly: [cited], missing_or_inaccurate: [], feedback: "ok" },
  application: { score: 4, status: "PASS", spotted_facts: ["a"], missed_material_facts: [], feedback: "ok" },
  conclusion: { score: 1, status: "PASS", feedback: "ok" },
  bar_examiner_overall_note: "ok",
  improved_version_preserving_voice: answer,
  model_answer: answer,
  material_facts: [],
});
const uuid = (n: number) => `22222222-2222-4222-8222-${String(n).padStart(12, "0")}`;
const body = (n: number, extra: Row = {}) => ({
  attemptId: uuid(n),
  questionId: "unknown-question",
  question: {
    id: "unknown-question",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Sales",
    factPattern: "Ana sold a car to Ben, who did not pay.",
    questionPrompt: "May Ana rescind?",
  },
  answer: "Yes, she may rescind.",
  timeSpentSeconds: 60,
  mode: "SC_BAR",
  ...extra,
});

let used = 0;
beforeEach(() => {
  liveEnv();
  used = 0;
  m.inserted.length = 0;
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "refund_usage") return void used--, { data: null, error: null };
    if (used >= 6) return { data: [{ allowed: false, reason: "daily", used, reset_at: "2026-12-26T00:00:00Z" }], error: null };
    used++;
    return { data: [{ allowed: true, reason: null, used, reset_at: "2026-12-26T00:00:00Z" }], error: null };
  });
  m.generateJson.mockResolvedValue(model("Article 1191, Civil Code"));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

describe("grading", () => {
  it("control: a normal free student is stopped after 6 AI calls", async () => {
    for (let i = 0; i < 6; i++) expect((await grade(call("/x", { body: body(i) }))).status).toBe(200);
    expect((await grade(call("/x", { body: body(7) }))).status).toBe(429);
    expect(m.generateJson).toHaveBeenCalledTimes(6);
  });

  it("a NUL character in the answer buys unlimited AI calls", async () => {
    for (let i = 0; i < 30; i++) {
      expect((await grade(call("/x", { body: body(i, { answer: "Yes.\u0000" }) }))).status).toBe(500);
    }
    expect(m.generateJson).toHaveBeenCalledTimes(30);
    expect(used).toBe(0);
  });

  it("blank answers are stored without any limit, at up to about 250 KB each", async () => {
    const highlights = Array.from({ length: 28 }, () => ({ start: 0, end: 1, color: "green", text: "x".repeat(8000) }));
    for (let i = 0; i < 50; i++) {
      expect((await grade(call("/x", { body: body(i, { answer: "", highlights }) }))).status).toBe(200);
    }
    expect(m.inserted).toHaveLength(50);
    expect(JSON.stringify(m.inserted[0]).length).toBeGreaterThan(220_000);
    expect(m.rpc).not.toHaveBeenCalled();
  });

  it("control: a case nobody vouches for is removed", async () => {
    m.generateJson.mockResolvedValue(model(FAKE, `Yes, under ${FAKE}.`));
    const { attempt } = await (await grade(call("/x", { body: body(1) }))).json();
    expect(JSON.stringify(attempt.evaluation)).not.toContain("999999");
  });

  it("a case in the client's own suggestedAnswer is endorsed as cited correctly", async () => {
    m.generateJson.mockResolvedValue(model(FAKE, `Yes, under ${FAKE}.`));
    const b = body(1);
    const res = await grade(call("/x", { body: { ...b, question: { ...b.question, suggestedAnswer: `See ${FAKE}.` } } }));
    const { attempt } = await res.json();
    expect(attempt.evaluation.legal_basis.cited_correctly).toEqual([FAKE]);
    expect(attempt.evaluation.improved_version_preserving_voice).toContain("G.R. No. 999999");
  });
});

describe("citation guard gaps", () => {
  const kept = (cite: string) => stripDisallowedCitations(`As held in ${cite}, yes.`, getBaseCitationAllowlist()).includes(cite);

  it.each([
    "G.R. No.: 999999",
    "G.R. Number 999999",
    "G.R. #999999",
    "UDK-99999",
    "OCA IPI No. 99-9999-RTJ",
    "999 SCRA 999",
    "999 Phil. 999",
    "In re Dimaculangan",
    "PEOPLE V. DIMACULANGAN",
    "the Dimaculangan doctrine",
  ])("lets the invented authority %s through", (cite) => expect(kept(cite)).toBe(true));

  it.each(["G.R. No. 999999", "A.M. No. RTJ-99-9999", "Dimaculangan v. Pagsisihan", "Heirs of Dimaculangan v. Court of Appeals"])(
    "control: removes %s",
    (cite) => expect(kept(cite)).toBe(false),
  );
});

describe("library", () => {
  it("returns one question for two essays written on different study pack problems", async () => {
    const row = (id: string, facts: string) => ({
      id, user_id: USER.id, question_id: "plq-1", answer: "x", highlights: [], feedback: null, mode: "SC_BAR", created_at: id,
      question_snapshot: { id: "plq-1", factPattern: facts },
    });
    const rows = [row("2", "Pack B: a lease."), row("1", "Pack A: a sale.")];
    const from = (name: string) => {
      const q: Record<string, unknown> = {
        then: (ok: (v: unknown) => unknown) => ok({ data: name === "essay_submissions" ? rows : [], error: null }),
      };
      for (const k of ["select", "eq", "order", "limit"]) q[k] = () => q;
      return q;
    };
    const library = await getUserLibrary({ from } as never, USER.id);
    expect(library.attempts).toHaveLength(2);
    expect(library.questions.map((q) => q.factPattern)).toEqual(["Pack B: a lease."]);
  });
});
