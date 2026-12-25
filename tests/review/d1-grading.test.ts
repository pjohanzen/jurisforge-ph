// @vitest-environment node
// Reviewer D1 findings, flipped to assert the fixed (safe) behaviour.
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

interface UsageEntry {
  used: number;
  refunded: number;
  windowCount: number;
}
let usage: Record<string, UsageEntry>;
const entryFor = (kind: string): UsageEntry =>
  (usage[kind] ??= { used: 0, refunded: 0, windowCount: 0 });

beforeEach(() => {
  liveEnv();
  usage = {};
  m.inserted.length = 0;
  m.rpc.mockImplementation(async (name: string, args?: Record<string, unknown>) => {
    if (name === "refund_usage") {
      const entry = entryFor(String(args?.p_kind ?? ""));
      if (entry.used > 0 && entry.refunded < 12) {
        entry.used -= 1;
        entry.refunded += 1;
      }
      return { data: null, error: null };
    }
    if (name === "consume_usage") {
      const kind = String(args?.p_kind ?? "");
      const daily = Number(args?.p_daily_limit ?? 0);
      const minute = Number(args?.p_minute_limit ?? 0);
      const entry = entryFor(kind);
      if (entry.used >= daily) {
        return {
          data: [{ allowed: false, reason: "daily", used: entry.used, reset_at: "2026-12-26T00:00:00Z" }],
          error: null,
        };
      }
      if (entry.windowCount >= minute) {
        return {
          data: [{ allowed: false, reason: "burst", used: entry.used, reset_at: "2026-12-26T00:01:00Z" }],
          error: null,
        };
      }
      entry.used += 1;
      entry.windowCount += 1;
      return {
        data: [{ allowed: true, reason: null, used: entry.used, reset_at: "2026-12-26T00:00:00Z" }],
        error: null,
      };
    }
    return { data: null, error: null };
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
    expect(usage.grade.used).toBe(6);
  });

  it("cleans a NUL character instead of letting it buy unlimited AI calls", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 30; i++) {
      statuses.push((await grade(call("/x", { body: body(i, { answer: "Yes.\u0000" }) }))).status);
    }
    expect(statuses.filter((status) => status === 200)).toHaveLength(6);
    expect(statuses.slice(6).every((status) => status === 429)).toBe(true);
    expect(m.generateJson).toHaveBeenCalledTimes(6);
    expect(usage.grade.used).toBe(6);
    expect(m.inserted[0].answer).toBe("Yes.");
  });

  it("cleans a lone surrogate before it can reach Postgres", async () => {
    const res = await grade(call("/x", { body: body(1, { answer: "Yes.\ud800" }) }));
    expect(res.status).toBe(200);
    expect(m.inserted[0].answer).toBe("Yes.\uFFFD");
  });

  it("limits blank answers and large highlights that skip the AI", async () => {
    const highlights = Array.from({ length: 28 }, () => ({ start: 0, end: 1, color: "green", text: "x".repeat(8000) }));
    const statuses: number[] = [];
    for (let i = 0; i < 50; i++) {
      statuses.push((await grade(call("/x", { body: body(i, { answer: "", highlights }) }))).status);
    }
    expect(statuses.filter((status) => status === 200)).toHaveLength(30);
    expect(statuses.slice(30).every((status) => status === 429)).toBe(true);
    expect(m.inserted).toHaveLength(30);
    expect(JSON.stringify(m.inserted[0]).length).toBeGreaterThan(220_000);
    expect(usage.blank_essay.used).toBe(30);
    const calls = m.rpc.mock.calls as [string, Record<string, unknown> | undefined][];
    const writeCalls = calls.filter(
      ([name, args]) => name === "consume_usage" && args?.p_kind === "blank_essay",
    );
    expect(writeCalls).toHaveLength(50);
  });

  it("control: a case nobody vouches for is removed", async () => {
    m.generateJson.mockResolvedValue(model(FAKE, `Yes, under ${FAKE}.`));
    const { attempt } = await (await grade(call("/x", { body: body(1) }))).json();
    expect(JSON.stringify(attempt.evaluation)).not.toContain("999999");
  });

  it("does not endorse a case supplied in the client's own suggestedAnswer", async () => {
    m.generateJson.mockResolvedValue(model(FAKE, `Yes, under ${FAKE}.`));
    const b = body(1);
    const res = await grade(call("/x", { body: { ...b, question: { ...b.question, suggestedAnswer: `See ${FAKE}.` } } }));
    const { attempt } = await res.json();
    expect(attempt.evaluation.legal_basis.cited_correctly).toEqual([]);
    expect(attempt.evaluation.improved_version_preserving_voice).not.toContain("999999");
    expect(attempt.evaluation.improved_version_preserving_voice).not.toContain("Dimaculangan v. Pagsisihan");
  });

  it("strips Bar-year and QuAMTO claims from AI grading output", async () => {
    m.generateJson.mockResolvedValue({
      ...model("Article 1191, Civil Code"),
      categorical_answer: { score: 2, status: "PASS", feedback: "Based on the 2020 Bar Exam." },
      bar_examiner_overall_note: "This is from the 2019 Bar Exam and the UST QuAMTO.",
      improved_version_preserving_voice: "Yes. This 2021 Bar Question is answered under Article 1191, Civil Code.",
      model_answer: "This answer comes from the UST QuAMTO.",
    });
    const res = await grade(call("/x", { body: body(1) }));
    expect(res.status).toBe(200);
    const { attempt } = await res.json();
    const output = JSON.stringify(attempt.evaluation);
    expect(output).not.toMatch(/Bar Exam|Bar Question|QuAMTO|2019|2020|2021/);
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
    "Matter of Dimaculangan",
    "PEOPLE V. DIMACULANGAN",
  ])("removes the invented authority %s", (cite) => expect(kept(cite)).toBe(false));

  it("still keeps a verified reporter citation from our own materials", () => {
    expect(kept("15 Phil. 488")).toBe(true);
  });

  it("documents the remaining limitation: a bare doctrine nickname is not a citation pattern", () => {
    expect(kept("the Dimaculangan doctrine")).toBe(true);
  });

  it.each(["G.R. No. 999999", "A.M. No. RTJ-99-9999", "Dimaculangan v. Pagsisihan", "Heirs of Dimaculangan v. Court of Appeals"])(
    "control: removes %s",
    (cite) => expect(kept(cite)).toBe(false),
  );
});

describe("library", () => {
  it("keeps each legacy Practice Lab essay paired with its own problem snapshot", async () => {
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
    expect(library.questions).toHaveLength(2);
    expect(library.questions.map((q) => q.factPattern).sort()).toEqual(
      ["Pack A: a sale.", "Pack B: a lease."].sort(),
    );
    const [attemptB, attemptA] = library.attempts;
    expect(attemptB.questionId).not.toBe("plq-1");
    expect(attemptA.questionId).not.toBe("plq-1");
    expect(attemptB.questionId).not.toBe(attemptA.questionId);
    const byId = new Map(library.questions.map((q) => [q.id, q]));
    expect(byId.get(attemptB.questionId)?.factPattern).toBe("Pack B: a lease.");
    expect(byId.get(attemptA.questionId)?.factPattern).toBe("Pack A: a sale.");
  });
});
