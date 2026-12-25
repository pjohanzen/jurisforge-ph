// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PATCH } from "@/app/api/sessions/[id]/route";
import { updateSessionRequestSchema } from "@/lib/contracts/api";
import type { ExamSprintSession } from "@/lib/types/domain";
import { USER, call, liveEnv, params, readError } from "./helpers";

const m = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  getAuthUser: async () => USER,
  createServerSupabase: async () => ({ rpc: m.rpc, from: m.from }),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabase: () => ({}) }));

const ROW_ID = "33333333-3333-4333-8333-333333333333";
const session = (overrides: Partial<ExamSprintSession> = {}): ExamSprintSession => ({
  id: ROW_ID,
  title: "3-Question Sprint",
  kind: "SPRINT_3",
  mode: "SC_BAR",
  questionIds: ["q1", "q2"],
  totalTimeSeconds: 2160,
  remainingSeconds: 1800,
  drafts: {
    q1: {
      questionId: "q1",
      answer: "server copy",
      scratchpad: "",
      highlights: [],
      flagged: false,
      rev: 1,
    },
  },
  status: "IN_PROGRESS",
  questions: [{ id: "q1" }, { id: "q2" }] as ExamSprintSession["questions"],
  createdAt: "2026-12-25T00:00:00.000Z",
  ...overrides,
});

const draft = {
  questionId: "q1",
  answer: "client copy",
  scratchpad: "",
  highlights: [],
  flagged: false,
};

const patch = (body: unknown) => PATCH(call("/api/sessions/x", { method: "PATCH", body }), params(ROW_ID));

let row: Record<string, unknown>;

beforeEach(() => {
  liveEnv();
  row = {
    id: ROW_ID,
    user_id: USER.id,
    kind: "SPRINT_3",
    title: "3-Question Sprint",
    mode: "SC_BAR",
    questions: [{ id: "q1" }, { id: "q2" }],
    drafts: {
      q1: {
        questionId: "q1",
        answer: "server copy",
        scratchpad: "",
        highlights: [],
        flagged: false,
        rev: 1,
      },
    },
    total_time_seconds: 2160,
    remaining_seconds: 1800,
    status: "IN_PROGRESS",
    report: null,
    submitted_at: null,
    created_at: "2026-12-25T00:00:00.000Z",
    updated_at: "2026-12-25T00:00:00.000Z",
  };
  m.from.mockImplementation(() => {
    const query: Record<string, unknown> = {};
    query.select = () => query;
    query.eq = () => query;
    query.maybeSingle = async () => ({ data: { ...row }, error: null });
    return query;
  });
  m.rpc.mockResolvedValue({
    data: { found: true, submitted: false, conflicts: [] },
    error: null,
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("PATCH /api/sessions/[id]", () => {
  it("returns { session, conflicts } when the server keeps a conflicting question copy", async () => {
    m.rpc.mockResolvedValue({
      data: { found: true, submitted: false, conflicts: ["q1"] },
      error: null,
    });
    const res = await patch({ drafts: { q1: { ...draft, baseRev: 0 } } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ session: session(), conflicts: ["q1"] });
    expect(m.rpc).toHaveBeenCalledWith("save_session_drafts", {
      p_user_id: USER.id,
      p_session_id: ROW_ID,
      p_drafts: { q1: { ...draft, baseRev: 0 } },
      p_remaining_seconds: null,
      p_submit: false,
    });
  });

  it("omits conflicts when every draft was saved", async () => {
    const res = await patch({ drafts: { q1: { ...draft, baseRev: 1 } } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ session: session() });
    expect(body).not.toHaveProperty("conflicts");
  });

  it("still accepts old clients that send drafts without baseRev", async () => {
    const res = await patch({ drafts: { q1: draft }, remainingSeconds: 1200 });
    expect(res.status).toBe(200);
    expect(m.rpc).toHaveBeenCalledWith("save_session_drafts", {
      p_user_id: USER.id,
      p_session_id: ROW_ID,
      p_drafts: { q1: draft },
      p_remaining_seconds: 1200,
      p_submit: false,
    });
  });

  it("does not accept a client-supplied rev in a draft", () => {
    const parsed = updateSessionRequestSchema.parse({
      drafts: { q1: { ...draft, rev: 99, baseRev: 1 } },
    });
    expect(parsed.drafts?.q1).not.toHaveProperty("rev");
    expect(parsed.drafts?.q1?.baseRev).toBe(1);
  });

  it("keeps the already-submitted conflict error", async () => {
    m.rpc.mockResolvedValue({
      data: { found: true, submitted: true, conflicts: [] },
      error: null,
    });
    const res = await patch({ drafts: { q1: draft } });
    expect(res.status).toBe(409);
    expect((await readError(res)).code).toBe("conflict");
  });

  it("returns 404 when the session is missing or belongs to another user", async () => {
    m.rpc.mockResolvedValue({
      data: { found: false, submitted: false, conflicts: [] },
      error: null,
    });
    const res = await patch({ drafts: { q1: draft } });
    expect(res.status).toBe(404);
  });

  it("returns 400 for a malformed draft", async () => {
    const res = await patch({ drafts: { q1: { ...draft, baseRev: -1 } } });
    expect(res.status).toBe(400);
    expect(m.rpc).not.toHaveBeenCalled();
  });
});
