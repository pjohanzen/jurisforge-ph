// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as account from "@/app/api/account/route";
import * as checkout from "@/app/api/billing/paymongo/checkout/route";
import * as essay from "@/app/api/essays/[id]/route";
import * as generate from "@/app/api/exam/generate/route";
import * as grade from "@/app/api/exam/grade/route";
import * as library from "@/app/api/me/library/route";
import * as me from "@/app/api/me/route";
import * as packGenerate from "@/app/api/practice-lab/generate/route";
import * as question from "@/app/api/questions/[id]/route";
import * as questions from "@/app/api/questions/route";
import * as session from "@/app/api/sessions/[id]/route";
import * as sessions from "@/app/api/sessions/route";
import * as pack from "@/app/api/study-packs/[id]/route";
import { ROW_ID, USER, call, demoEnv, liveEnv, params, readError } from "./helpers";

const auth = vi.hoisted(() => ({ getAuthUser: vi.fn(), createServerSupabase: vi.fn() }));
const admin = vi.hoisted(() => ({ createAdminSupabase: vi.fn() }));
vi.mock("@/lib/supabase/server", () => auth);
vi.mock("@/lib/supabase/admin", () => admin);

type Handler = (request: Request) => Promise<Response>;
const withId =
  (handler: (request: Request, context: ReturnType<typeof params>) => Promise<Response>): Handler =>
  (request) =>
    handler(request, params(ROW_ID));

const MUTATIONS: [string, string, Handler][] = [
  ["grade", "POST", grade.POST],
  ["generate question", "POST", generate.POST],
  ["generate pack", "POST", packGenerate.POST],
  ["create session", "POST", sessions.POST],
  ["update session", "PATCH", withId(session.PATCH)],
  ["update profile", "PATCH", me.PATCH],
  ["bookmark essay", "PATCH", withId(essay.PATCH)],
  ["delete essay", "DELETE", withId(essay.DELETE)],
  ["update pack", "PATCH", withId(pack.PATCH)],
  ["delete pack", "DELETE", withId(pack.DELETE)],
  ["delete account", "DELETE", account.DELETE],
  ["checkout", "POST", checkout.POST],
];
const READS: [string, Handler][] = [
  ["me", me.GET],
  ["library", library.GET],
  ["questions", questions.GET],
  ["question", withId(question.GET)],
];
const HAS_BODY = MUTATIONS.filter(([name]) => !name.startsWith("delete essay") && !name.startsWith("delete pack"));

beforeEach(() => {
  liveEnv();
  auth.getAuthUser.mockResolvedValue(USER);
  auth.createServerSupabase.mockResolvedValue({});
  admin.createAdminSupabase.mockImplementation(() => {
    throw new Error("The service role client must not be created for a rejected request.");
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("every mutating route", () => {
  it.each(MUTATIONS)("%s refuses another website", async (_name, method, handler) => {
    const res = await handler(call("/x", { method, body: {}, headers: { origin: "https://evil.example" } }));
    expect(res.status).toBe(403);
    expect(auth.getAuthUser).not.toHaveBeenCalled();
  });

  it.each(MUTATIONS)("%s refuses signed-out callers", async (_name, method, handler) => {
    auth.getAuthUser.mockResolvedValue(null);
    const res = await handler(call("/x", { method, body: {} }));
    expect(res.status).toBe(401);
    expect((await readError(res)).code).toBe("unauthenticated");
  });

  it.each(HAS_BODY)("%s refuses a malformed body", async (_name, method, handler) => {
    const res = await handler(call("/x", { method, body: "{not json" }));
    expect(res.status).toBe(400);
  });

  it.each(HAS_BODY)("%s refuses a body that is not JSON", async (_name, method, handler) => {
    const res = await handler(call("/x", { method, body: "a=1", headers: { "content-type": "text/plain" } }));
    expect(res.status).toBe(415);
  });
});

describe("reading", () => {
  it.each(READS)("%s needs a signed-in user in live mode", async (_name, handler) => {
    auth.getAuthUser.mockResolvedValue(null);
    expect((await handler(call("/x", { method: "GET" }))).status).toBe(401);
  });
});

describe("requests a client must not get away with", () => {
  it("cannot set its own plan", async () => {
    const res = await me.PATCH(call("/api/me", { method: "PATCH", body: { planTier: "pro" } }));
    expect(res.status).toBe(400);
  });

  it("cannot delete an account without the typed confirmation", async () => {
    const res = await account.DELETE(call("/api/account", { method: "DELETE", body: { confirm: "yes" } }));
    expect(res.status).toBe(400);
  });

  it("cannot choose its own price", async () => {
    const res = await checkout.POST(
      call("/x", { body: { planKey: "pro_monthly", amountCentavos: 1 } })
    );
    expect(res.status).toBe(400);
  });

  it("treats a malformed id as not found", async () => {
    const res = await essay.DELETE(call("/x", { method: "DELETE" }), params("1 or 1=1"));
    expect(res.status).toBe(404);
  });

  it("cannot send an essay beyond the size limit", async () => {
    const res = await grade.POST(call("/x", { body: { answer: "a".repeat(300_000) } }));
    expect(res.status).toBe(413);
  });
});

describe("live mode with keys missing", () => {
  it("says it is not configured, without naming the key", async () => {
    vi.stubEnv("PAYMONGO_SECRET_KEY", "");
    const res = await checkout.POST(call("/x", { body: { planKey: "pro_monthly" } }));
    expect(res.status).toBe(503);
    expect(JSON.stringify(await res.json())).not.toMatch(/PAYMONGO|SUPABASE|_KEY/);
  });
});

describe("demo mode", () => {
  beforeEach(demoEnv);

  it.each([
    ["library", library.GET, "GET"],
    ["update profile", me.PATCH, "PATCH"],
    ["delete account", account.DELETE, "DELETE"],
    ["checkout", checkout.POST, "POST"],
  ] as [string, Handler, string][])("%s is switched off", async (_name, handler, method) => {
    const res = await handler(call("/x", { method, ...(method === "GET" ? {} : { body: {} }) }));
    expect(res.status).toBe(503);
  });

  it("describes itself as a demo", async () => {
    const body = await (await me.GET()).json();
    expect(body).toMatchObject({ mode: "demo", user: null, features: { ai: false, billing: false } });
  });

  it("serves official questions from the bundled corpus", async () => {
    const list = await (await questions.GET(call("/api/questions?source=SC_BAR&year=2026&limit=5", { method: "GET" }))).json();
    expect(list.questions).toHaveLength(5);
    expect(list.total).toBeGreaterThan(100);
    const first = await (await question.GET(call("/x", { method: "GET" }), params(list.questions[0].id))).json();
    expect(first.question).toMatchObject({ sourceType: "SC_BAR", barYear: 2026 });
    expect(first.question.suggestedAnswer).toBeUndefined();
  });

  it("builds a Mini Mock with one question for each subject", async () => {
    const res = await sessions.POST(call("/x", { body: { kind: "MOCK_BAR_6" } }));
    expect(res.status).toBe(201);
    const { session: mock } = await res.json();
    const subjects = mock.questions.map((q: { spjiSubjectId: string }) => q.spjiSubjectId);
    expect(new Set(subjects).size).toBe(6);
  });
});
