// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  asService,
  asUser,
  createAuthUser,
  createSupabaseTestDb,
  unitVector,
} from "./pglite-helper";

const USER_USAGE = "77777777-7777-4777-8777-777777777777";
const USER_BILLING = "88888888-8888-4888-8888-888888888888";
const USER_STACK = "99999999-9999-4999-8999-999999999999";

interface ConsumeResult {
  allowed: boolean;
  reason: string | null;
  used: number;
  reset_at: Date;
}

describe("002_production_schema: consume_usage, refund_usage, apply_checkout_payment, and extensions schema", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await createSupabaseTestDb();
    await createAuthUser(db, USER_USAGE, "usage@jurisforge.test", {
      full_name: "Usage Tester",
    });
    await createAuthUser(db, USER_BILLING, "billing@jurisforge.test", {
      full_name: "Billing Tester",
    });
    await createAuthUser(db, USER_STACK, "stack@jurisforge.test", {
      full_name: "Stack Tester",
    });
  });

  afterAll(async () => {
    await db.close();
  });

  describe("consume_usage and refund_usage", () => {
    it("enforces burst limit, daily limit, non-increment on refusal, Manila day boundary, and refund floor", async () => {
      // 2026-06-15 15:59:00Z == 2026-06-15 23:59:00 Asia/Manila (1 minute before Manila midnight)
      const manila2359 = "2026-06-15T15:59:00.000Z";
      const manila2359Plus10s = "2026-06-15T15:59:10.000Z";
      const manila2359Plus20s = "2026-06-15T15:59:20.000Z";
      // 2026-06-15 16:00:00Z == 2026-06-16 00:00:00 Asia/Manila (exact Manila midnight!)
      const manilaMidnightUtc = new Date("2026-06-15T16:00:00.000Z").getTime();
      // 2026-06-15 16:01:00Z == 2026-06-16 00:01:00 Asia/Manila (new Manila day, SAME UTC day!)
      const manilaNextDay0001 = "2026-06-15T16:01:00.000Z";

      await asService(db, async () => {
        // Daily limit = 3, burst limit = 2 per 60s
        const r1 = await db.query<ConsumeResult>(
          "select * from public.consume_usage($1, 'grade', 3, 2, $2::timestamptz)",
          [USER_USAGE, manila2359]
        );
        expect(r1.rows[0]?.allowed).toBe(true);
        expect(r1.rows[0]?.reason).toBeNull();
        expect(r1.rows[0]?.used).toBe(1);
        expect(r1.rows[0]?.reset_at.getTime()).toBe(manilaMidnightUtc);

        const r2 = await db.query<ConsumeResult>(
          "select * from public.consume_usage($1, 'grade', 3, 2, $2::timestamptz)",
          [USER_USAGE, manila2359Plus10s]
        );
        expect(r2.rows[0]?.allowed).toBe(true);
        expect(r2.rows[0]?.used).toBe(2);

        // 3rd call within 60s hits burst limit; refusal must NOT increment used
        const r3Burst = await db.query<ConsumeResult>(
          "select * from public.consume_usage($1, 'grade', 3, 2, $2::timestamptz)",
          [USER_USAGE, manila2359Plus20s]
        );
        expect(r3Burst.rows[0]?.allowed).toBe(false);
        expect(r3Burst.rows[0]?.reason).toBe("burst");
        expect(r3Burst.rows[0]?.used).toBe(2);
        expect(r3Burst.rows[0]?.reset_at.getTime()).toBe(
          new Date("2026-06-15T16:00:00.000Z").getTime()
        );

        // Verify ledger still says used=2, window_count=2
        const ledgerAfterBurst = await db.query<{
          used: number;
          window_count: number;
          usage_date: string;
        }>(
          `select used, window_count, usage_date::text
             from public.usage_ledger
            where user_id = $1 and kind = 'grade' and usage_date = '2026-06-15'`,
          [USER_USAGE]
        );
        expect(ledgerAfterBurst.rows[0]?.used).toBe(2);
        expect(ledgerAfterBurst.rows[0]?.window_count).toBe(2);

        // On an earlier same-Manila-day timestamp (2026-06-15 10:00 Manila) test burst expiry + daily cap
        const t0 = "2026-06-15T02:00:00.000Z";
        const t0Plus61s = "2026-06-15T02:01:01.000Z";

        const q1 = await db.query<ConsumeResult>(
          "select * from public.consume_usage($1, 'question', 2, 1, $2::timestamptz)",
          [USER_USAGE, t0]
        );
        expect(q1.rows[0]?.allowed).toBe(true);
        expect(q1.rows[0]?.used).toBe(1);

        // Burst refused within 60s
        const q2Burst = await db.query<ConsumeResult>(
          "select * from public.consume_usage($1, 'question', 2, 1, $2::timestamptz)",
          [USER_USAGE, "2026-06-15T02:00:30.000Z"]
        );
        expect(q2Burst.rows[0]?.allowed).toBe(false);
        expect(q2Burst.rows[0]?.reason).toBe("burst");
        expect(q2Burst.rows[0]?.used).toBe(1);

        // After 61s burst window expires -> allowed, reaches daily limit 2
        const q2Allowed = await db.query<ConsumeResult>(
          "select * from public.consume_usage($1, 'question', 2, 1, $2::timestamptz)",
          [USER_USAGE, t0Plus61s]
        );
        expect(q2Allowed.rows[0]?.allowed).toBe(true);
        expect(q2Allowed.rows[0]?.used).toBe(2);

        // Next call after another 61s -> daily limit refused, used stays 2
        const q3Daily = await db.query<ConsumeResult>(
          "select * from public.consume_usage($1, 'question', 2, 1, $2::timestamptz)",
          [USER_USAGE, "2026-06-15T02:03:00.000Z"]
        );
        expect(q3Daily.rows[0]?.allowed).toBe(false);
        expect(q3Daily.rows[0]?.reason).toBe("daily");
        expect(q3Daily.rows[0]?.used).toBe(2);
        expect(q3Daily.rows[0]?.reset_at.getTime()).toBe(manilaMidnightUtc);

        // Crossing Manila midnight (16:01Z, STILL 2026-06-15 in UTC!) starts a fresh day (2026-06-16 in Manila)
        const nextDayCall = await db.query<ConsumeResult>(
          "select * from public.consume_usage($1, 'question', 2, 1, $2::timestamptz)",
          [USER_USAGE, manilaNextDay0001]
        );
        expect(nextDayCall.rows[0]?.allowed).toBe(true);
        expect(nextDayCall.rows[0]?.used).toBe(1);
        expect(nextDayCall.rows[0]?.reset_at.getTime()).toBe(
          new Date("2026-06-16T16:00:00.000Z").getTime()
        );

        // refund_usage decrements today's row, floors at 0, and never touches yesterday's row
        await db.query(
          "select public.refund_usage($1, 'question', $2::timestamptz)",
          [USER_USAGE, manilaNextDay0001]
        );
        await db.query(
          "select public.refund_usage($1, 'question', $2::timestamptz)",
          [USER_USAGE, manilaNextDay0001]
        );

        const ledgerBothDays = await db.query<{ usage_date: string; used: number }>(
          `select usage_date::text, used
             from public.usage_ledger
            where user_id = $1 and kind = 'question'
            order by usage_date`,
          [USER_USAGE]
        );
        expect(ledgerBothDays.rows).toEqual([
          { usage_date: "2026-06-15", used: 2 },
          { usage_date: "2026-06-16", used: 0 },
        ]);

        // Also verify default 4-arg consume_usage and 2-arg refund_usage signatures work
        const defConsume = await db.query<ConsumeResult>(
          "select * from public.consume_usage($1, 'study_pack', 1, 3)",
          [USER_USAGE]
        );
        expect(defConsume.rows[0]?.allowed).toBe(true);
        expect(defConsume.rows[0]?.used).toBe(1);
        await db.query("select public.refund_usage($1, 'study_pack')", [
          USER_USAGE,
        ]);
      });
    });
  });

  describe("apply_checkout_payment", () => {
    it("still grants Pro when the profile row is missing", async () => {
      await asService(db, async () => {
        await db.query("delete from public.profiles where id = $1", [USER_USAGE]);
        await db.query(
          `insert into public.billing_checkouts
            (checkout_session_id, user_id, plan_key, amount_centavos, access_days, status)
           values ('cs_no_profile', $1, 'pro_monthly', 44900, 30, 'created')`,
          [USER_USAGE]
        );
        const paid = await db.query<{ apply_checkout_payment: string }>(
          "select public.apply_checkout_payment('evt_no_profile', 'checkout_session.payment.paid', 'cs_no_profile', 44900, true)"
        );
        expect(paid.rows[0]?.apply_checkout_payment).toBe("applied");
        const profile = await db.query<{ plan_tier: string; plan_expires_at: Date }>(
          "select plan_tier, plan_expires_at from public.profiles where id = $1",
          [USER_USAGE]
        );
        expect(profile.rows[0]?.plan_tier).toBe("pro");
        expect(profile.rows[0]!.plan_expires_at.getTime()).toBeGreaterThan(Date.now());
      });
    });

    it("handles applied, duplicate, unknown, mismatch, already_paid, and stacking onto an unexpired plan", async () => {
      await asService(db, async () => {
        await db.query(
          `insert into public.billing_checkouts
            (checkout_session_id, user_id, plan_key, amount_centavos, access_days, status)
           values
            ('cs_pay_1', $1, 'pro_monthly', 44900, 30, 'created'),
            ('cs_mismatch', $1, 'pro_monthly', 44900, 30, 'created'),
            ('cs_stack_1', $2, 'pro_monthly', 44900, 30, 'created'),
            ('cs_stack_2', $2, 'pro_bar_season', 249900, 270, 'created')`,
          [USER_BILLING, USER_STACK]
        );

        // 1. Unknown checkout
        const unknownRes = await db.query<{ apply_checkout_payment: string }>(
          "select public.apply_checkout_payment('evt_unknown', 'checkout_session.payment.paid', 'cs_does_not_exist', 44900, false)"
        );
        expect(unknownRes.rows[0]?.apply_checkout_payment).toBe("unknown");

        // 2. Amount mismatch grants nothing and keeps checkout created
        const mismatchRes = await db.query<{ apply_checkout_payment: string }>(
          "select public.apply_checkout_payment('evt_mismatch', 'checkout_session.payment.paid', 'cs_mismatch', 100, false)"
        );
        expect(mismatchRes.rows[0]?.apply_checkout_payment).toBe("mismatch");

        const profileAfterMismatch = await db.query<{
          plan_tier: string;
          plan_expires_at: Date | null;
        }>(
          "select plan_tier, plan_expires_at from public.profiles where id = $1",
          [USER_BILLING]
        );
        expect(profileAfterMismatch.rows[0]?.plan_tier).toBe("free");
        expect(profileAfterMismatch.rows[0]?.plan_expires_at).toBeNull();

        const checkoutAfterMismatch = await db.query<{ status: string }>(
          "select status from public.billing_checkouts where checkout_session_id = 'cs_mismatch'"
        );
        expect(checkoutAfterMismatch.rows[0]?.status).toBe("created");

        // 3. Applied
        const beforeApply = Date.now();
        const appliedRes = await db.query<{ apply_checkout_payment: string }>(
          "select public.apply_checkout_payment('evt_ok_1', 'checkout_session.payment.paid', 'cs_pay_1', 44900, true)"
        );
        expect(appliedRes.rows[0]?.apply_checkout_payment).toBe("applied");

        const profileAfterApply = await db.query<{
          plan_tier: string;
          plan_expires_at: Date | null;
        }>(
          "select plan_tier, plan_expires_at from public.profiles where id = $1",
          [USER_BILLING]
        );
        expect(profileAfterApply.rows[0]?.plan_tier).toBe("pro");
        const firstExpiryMs = profileAfterApply.rows[0]!.plan_expires_at!.getTime();
        const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
        expect(firstExpiryMs).toBeGreaterThanOrEqual(beforeApply + thirtyDaysMs - 5_000);
        expect(firstExpiryMs).toBeLessThanOrEqual(Date.now() + thirtyDaysMs + 5_000);

        // 4. Duplicate event_id -> 'duplicate' (no double grant)
        const dupRes = await db.query<{ apply_checkout_payment: string }>(
          "select public.apply_checkout_payment('evt_ok_1', 'checkout_session.payment.paid', 'cs_pay_1', 44900, true)"
        );
        expect(dupRes.rows[0]?.apply_checkout_payment).toBe("duplicate");

        // 5. Different event_id against already-paid checkout -> 'already_paid' (no double grant)
        const alreadyPaidRes = await db.query<{ apply_checkout_payment: string }>(
          "select public.apply_checkout_payment('evt_ok_2', 'checkout_session.payment.paid', 'cs_pay_1', 44900, true)"
        );
        expect(alreadyPaidRes.rows[0]?.apply_checkout_payment).toBe("already_paid");

        const profileStillSame = await db.query<{ plan_expires_at: Date }>(
          "select plan_expires_at from public.profiles where id = $1",
          [USER_BILLING]
        );
        expect(profileStillSame.rows[0]!.plan_expires_at.getTime()).toBe(firstExpiryMs);

        // 6. Stacking onto an unexpired plan extends from existing plan_expires_at, not now()
        const stack1 = await db.query<{ apply_checkout_payment: string }>(
          "select public.apply_checkout_payment('evt_stack_1', 'checkout_session.payment.paid', 'cs_stack_1', 44900, false)"
        );
        expect(stack1.rows[0]?.apply_checkout_payment).toBe("applied");

        const afterStack1 = await db.query<{ plan_expires_at: Date }>(
          "select plan_expires_at from public.profiles where id = $1",
          [USER_STACK]
        );
        const expiry1 = afterStack1.rows[0]!.plan_expires_at.getTime();

        const stack2 = await db.query<{ apply_checkout_payment: string }>(
          "select public.apply_checkout_payment('evt_stack_2', 'checkout_session.payment.paid', 'cs_stack_2', 249900, false)"
        );
        expect(stack2.rows[0]?.apply_checkout_payment).toBe("applied");

        const afterStack2 = await db.query<{ plan_expires_at: Date }>(
          "select plan_expires_at from public.profiles where id = $1",
          [USER_STACK]
        );
        const expiry2 = afterStack2.rows[0]!.plan_expires_at.getTime();
        const expectedDeltaMs = 270 * 24 * 60 * 60 * 1000;
        // Allow 10s tolerance
        expect(Math.abs(expiry2 - expiry1 - expectedDeltaMs)).toBeLessThan(10_000);

        // 7. Expired plan extends from now(), not the past expiry
        await db.query(
          "update public.profiles set plan_expires_at = now() - interval '15 days' where id = $1",
          [USER_STACK]
        );
        await db.query(
          `insert into public.billing_checkouts
            (checkout_session_id, user_id, plan_key, amount_centavos, access_days, status)
           values ('cs_expired_renew', $1, 'pro_monthly', 44900, 30, 'created')`,
          [USER_STACK]
        );
        const beforeRenew = Date.now();
        const renewRes = await db.query<{ apply_checkout_payment: string }>(
          "select public.apply_checkout_payment('evt_renew', 'checkout_session.payment.paid', 'cs_expired_renew', 44900, false)"
        );
        expect(renewRes.rows[0]?.apply_checkout_payment).toBe("applied");
        const afterRenew = await db.query<{ plan_expires_at: Date }>(
          "select plan_expires_at from public.profiles where id = $1",
          [USER_STACK]
        );
        expect(afterRenew.rows[0]!.plan_expires_at.getTime()).toBeGreaterThanOrEqual(
          beforeRenew + thirtyDaysMs - 5_000
        );

        // 8. Checkout whose user was deleted (user_id is null) still marks paid cleanly
        await db.query(
          `insert into public.billing_checkouts
            (checkout_session_id, user_id, plan_key, amount_centavos, access_days, status)
           values ('cs_orphan', null, 'pro_monthly', 44900, 30, 'created')`
        );
        const orphanRes = await db.query<{ apply_checkout_payment: string }>(
          "select public.apply_checkout_payment('evt_orphan', 'checkout_session.payment.paid', 'cs_orphan', 44900, false)"
        );
        expect(orphanRes.rows[0]?.apply_checkout_payment).toBe("applied");
      });
    });
  });

  describe("hosted Supabase compatibility (vector in extensions schema)", () => {
    it("applies 002 cleanly when vector lives in extensions schema and resolves match_bar_questions", async () => {
      const extDb = await createSupabaseTestDb({
        vectorInExtensionsSchema: true,
        apply001: false,
      });

      try {
        const extUser = "12121212-1212-4121-8121-121212121212";
        await createAuthUser(extDb, extUser, "ext@jurisforge.test", {
          full_name: "Hosted User",
        });

        await asService(extDb, async () => {
          await extDb.query(
            `insert into public.bar_questions
              (id, source_type, spji_subject_id, subject, bar_year, question_number, prompt_text, source_url, source_label, content_hash, embedding)
             values
              ('sc-2026-pol-01', 'SC_BAR', 'political', 'Political Law', 2026, 1, 'Due process question', 'https://sc.judiciary.gov.ph/2026-pol.pdf', '2026 Bar · Political Law · Q1', $1, $2::extensions.vector)`,
            ["e".repeat(64), unitVector(768, 3)]
          );
        });

        // Verify match_bar_questions resolves vector type and <=> operator under authenticated role
        const results = await asUser(extDb, extUser, () =>
          extDb.query<{ id: string; similarity: number }>(
            `select id, similarity from public.match_bar_questions($1::extensions.vector, 'political', 5)`,
            [unitVector(768, 3)]
          )
        );
        expect(results.rows).toHaveLength(1);
        expect(results.rows[0]?.id).toBe("sc-2026-pol-01");
        expect(results.rows[0]?.similarity).toBeCloseTo(1, 5);
      } finally {
        await extDb.close();
      }
    });
  });
});
