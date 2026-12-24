// @vitest-environment node
// Reviewer D1. These assert the CURRENT (unsafe) behaviour, so each should fail once its finding is fixed.
import { NextRequest } from "next/server";
import type { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as callback } from "@/app/auth/callback/route";
import { sanitizeNextPath } from "@/lib/supabase/safe-next";
import { updateSession } from "@/lib/supabase/middleware";
import { asService, asUser, createAuthUser, createSupabaseTestDb } from "../db/pglite-helper";
import { liveEnv } from "../api/helpers";

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: {
      getClaims: async () => ({ data: { claims: { sub: "u1" } }, error: null }),
      exchangeCodeForSession: async () => ({ error: null }),
    },
  }),
}));

beforeEach(liveEnv);
afterEach(() => vi.unstubAllEnvs());

describe("D1-01: open redirect through a dot segment in next", () => {
  it.each(["/.//evil.example/login", "/x/..//evil.example/login", "/%2e//evil.example/login"])(
    "sanitizeNextPath turns %s into a protocol-relative URL",
    (next) => {
      expect(sanitizeNextPath(next)).toBe("//evil.example/login");
    },
  );

  it("sends a signed-in visitor of /login to another site", async () => {
    const res = await updateSession(
      new NextRequest("https://app.example/login?next=" + encodeURIComponent("/.//evil.example/login")),
    );
    expect(res.headers.get("location")).toBe("https://evil.example/login");
  });

  it("sends a student to another site right after a real sign-in", async () => {
    const res = await callback(
      new NextRequest("https://app.example/auth/callback?code=ok&next=" + encodeURIComponent("/.//evil.example/login")),
    );
    expect(res.headers.get("location")).toBe("https://evil.example/login");
  });
});

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("SQL findings", () => {
  let db: PGlite;
  beforeAll(async () => {
    db = await createSupabaseTestDb();
    await createAuthUser(db, A, "a@example.com");
  });
  afterAll(() => db.close());

  it("billing: livemode is ignored, and unknown or mismatched events are burned", async () => {
    const checkout = (id: string) =>
      db.query(
        `insert into public.billing_checkouts (checkout_session_id, user_id, plan_key, amount_centavos, access_days)
         values ($1, $2, 'pro_monthly', 44900, 30)`,
        [id, A],
      );
    const apply = async (event: string, cs: string, amount: number, live: boolean) =>
      asService(db, async () => {
        const { rows } = await db.query<{ r: string }>(
          "select public.apply_checkout_payment($1, 'checkout_session.payment.paid', $2, $3, $4) as r",
          [event, cs, amount, live],
        );
        return rows[0].r;
      });

    await checkout("cs_test");
    expect(await apply("evt_test", "cs_test", 44900, false)).toBe("applied");
    const { rows } = await db.query<{ plan_tier: string }>("select plan_tier from public.profiles where id = $1", [A]);
    expect(rows[0].plan_tier).toBe("pro");

    // The row turns up after the event (restored or repaired): redelivery of the same event does nothing.
    expect(await apply("evt_unknown", "cs_late", 44900, true)).toBe("unknown");
    await checkout("cs_late");
    expect(await apply("evt_unknown", "cs_late", 44900, true)).toBe("duplicate");

    await checkout("cs_mismatch");
    expect(await apply("evt_mismatch", "cs_mismatch", 0, true)).toBe("mismatch");
    expect(await apply("evt_mismatch", "cs_mismatch", 44900, true)).toBe("duplicate");
  });

  it("sessions: PostgREST lets a student set any clock and any draft; deleting an essay leaves its text", async () => {
    const S = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
    const E = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const E2 = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    await db.query(
      `insert into public.exam_sessions (id, user_id, kind, title, mode, total_time_seconds, remaining_seconds, drafts)
       values ($1, $2, 'SPRINT_3', 't', 'SC_BAR', 2160, 10, '{"q1":{"answer":"MY PRIVATE ANSWER"}}')`,
      [S, A],
    );
    const essay = (id: string, parent: string | null) =>
      db.query(
        `insert into public.essay_submissions (id, user_id, question_id, question_snapshot, answer, score_answer, score_law,
           score_application, score_conclusion, total_percentage, feedback, mode, parent_id, session_id)
         values ($1, $2, 'q1', '{}', 'MY PRIVATE ANSWER', 1, 1, 1, 1, 40, '{}', 'SC_BAR', $3, $4)`,
        [id, A, parent, S],
      );
    await essay(E, null);
    await essay(E2, E);

    await asUser(db, A, () => db.query("update public.exam_sessions set remaining_seconds = 2000000000 where id = $1", [S]));
    await asUser(db, A, () => db.query("delete from public.essay_submissions where id = $1", [E]));
    const { rows } = await db.query<{ remaining_seconds: number; d: string }>(
      "select remaining_seconds, drafts::text as d from public.exam_sessions where id = $1",
      [S],
    );
    expect(rows[0].remaining_seconds).toBe(2_000_000_000);
    expect(rows[0].d).toContain("MY PRIVATE ANSWER");

    await asUser(db, A, () =>
      db.query("update public.exam_sessions set drafts = jsonb_build_object('junk', repeat('x', 5000000)) where id = $1", [S]),
    );

    // Control: account deletion works with linked parents and sessions, and leaves nothing.
    await db.query("delete from auth.users where id = $1", [A]);
    const left = await db.query<{ n: number }>(
      "select (select count(*) from public.exam_sessions)::int + (select count(*) from public.essay_submissions)::int + (select count(*) from public.profiles)::int as n",
    );
    expect(left.rows[0].n).toBe(0);
  });

  it("NUL and lone surrogates that zod accepts cannot be stored from a JSON body", async () => {
    // PostgREST turns the request body into rows with json_to_recordset.
    for (const bad of ["a\u0000b", "a\ud800b"]) {
      await expect(
        db.query("select * from json_to_recordset($1::json) as t(answer text, question_snapshot jsonb)", [
          JSON.stringify([{ answer: bad, question_snapshot: {} }]),
        ]),
      ).rejects.toThrow();
    }
  });
});
