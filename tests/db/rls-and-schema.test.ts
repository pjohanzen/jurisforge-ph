// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import {
  asAnon,
  asService,
  asUser,
  createAuthUser,
  createSupabaseTestDb,
  MIGRATION_002_SQL,
  unitVector,
} from "./pglite-helper";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const USER_NO_NAME = "33333333-3333-4333-8333-333333333333";
const USER_LONG_NAME = "44444444-4444-4444-8444-444444444444";
const USER_FALLBACK_NAME = "55555555-5555-4555-8555-555555555555";
const USER_DELETE_ME = "66666666-6666-4666-8666-666666666666";

const ESSAY_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ESSAY_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const PACK_A = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa";
const PACK_B = "bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb";
const SESSION_A_OPEN = "aaaaaaaa-3333-4333-8333-aaaaaaaaaaaa";
const SESSION_A_SUBMITTED = "aaaaaaaa-4444-4444-8444-aaaaaaaaaaaa";
const SESSION_B_OPEN = "bbbbbbbb-3333-4333-8333-bbbbbbbbbbbb";

describe("002_production_schema: schema, triggers, grants, and RLS", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await createSupabaseTestDb();

    // Create test users (fires handle_new_user trigger)
    await createAuthUser(db, USER_A, "a@jurisforge.test", {
      full_name: "Maria Clara",
    });
    await createAuthUser(db, USER_B, "b@jurisforge.test", {
      full_name: "Crisostomo Ibarra",
    });
    await createAuthUser(db, USER_NO_NAME, "noname@jurisforge.test", null);
    await createAuthUser(db, USER_LONG_NAME, "long@jurisforge.test", {
      full_name: "A".repeat(500),
    });
    await createAuthUser(db, USER_FALLBACK_NAME, "fallback@jurisforge.test", {
      name: "  Jose Rizal  ",
    });

    // Seed shared and private bar_questions, sessions, essays, study_packs, usage, billing
    await asService(db, async () => {
      await db.query(
        `insert into public.bar_questions
          (id, source_type, spji_subject_id, subject, bar_year, question_number, syllabus_topic, prompt_text, source_url, source_label, content_hash, owner_id, embedding)
         values
          ('sc-2026-civil-01', 'SC_BAR', 'civil', 'Civil Law', 2026, 1, 'Double Sale', 'Shared Civil Bar Q1', 'https://sc.judiciary.gov.ph/bar/2026-civil.pdf', '2026 Bar · Civil Law · Q1', $1, null, $4::vector),
          ('sc-2026-labor-01', 'SC_BAR', 'labor', 'Labor Law', 2026, 1, 'Illegal Dismissal', 'Shared Labor Bar Q1', 'https://sc.judiciary.gov.ph/bar/2026-labor.pdf', '2026 Bar · Labor Law · Q1', $2, null, $5::vector),
          ('gen-user-a-01', 'PRACTICE_LAB', 'civil', 'Civil Law', null, null, 'Obligations', 'User A private practice problem', null, 'AI-generated practice problem', $3, $6, $4::vector),
          ('gen-user-b-01', 'PRACTICE_LAB', 'civil', 'Civil Law', null, null, 'Contracts', 'User B private practice problem', null, 'AI-generated practice problem', $3, $7, $4::vector)`,
        [
          "1".repeat(64),
          "2".repeat(64),
          "3".repeat(64),
          unitVector(768, 0),
          unitVector(768, 1),
          USER_A,
          USER_B,
        ]
      );

      await db.query(
        `insert into public.exam_sessions
          (id, user_id, kind, title, mode, questions, drafts, total_time_seconds, remaining_seconds, status)
         values
          ($1, $2, 'SPRINT_3', 'A Open Sprint', 'SC_BAR', '[]'::jsonb, '{}'::jsonb, 2160, 1800, 'IN_PROGRESS'),
          ($3, $2, 'SPRINT_3', 'A Submitted Sprint', 'SC_BAR', '[]'::jsonb, '{}'::jsonb, 2160, 0, 'SUBMITTED'),
          ($4, $5, 'MOCK_BAR_6', 'B Open Mock', 'SC_BAR', '[]'::jsonb, '{}'::jsonb, 4320, 4000, 'IN_PROGRESS')`,
        [SESSION_A_OPEN, USER_A, SESSION_A_SUBMITTED, SESSION_B_OPEN, USER_B]
      );

      await db.query(
        `insert into public.essay_submissions
          (id, user_id, question_id, question_snapshot, answer, scratchpad, highlights, score_answer, score_law, score_application, score_conclusion, total_percentage, feedback, mode, time_spent_seconds, session_id)
         values
          ($1, $2, 'sc-2026-civil-01', '{"id":"sc-2026-civil-01"}'::jsonb, 'Yes, under Art. 1544...', '', '[]'::jsonb, 1.5, 2.5, 3.0, 1.0, 80.00, '{"total_score":8}'::jsonb, 'SC_BAR', 600, $5),
          ($3, $4, 'sc-2026-civil-01', '{"id":"sc-2026-civil-01"}'::jsonb, 'No, under Art. 1544...', '', '[]'::jsonb, 1.0, 2.0, 2.5, 0.5, 60.00, '{"total_score":6}'::jsonb, 'SC_BAR', 500, $6)`,
        [ESSAY_A, USER_A, ESSAY_B, USER_B, SESSION_A_OPEN, SESSION_B_OPEN]
      );

      await db.query(
        `insert into public.study_packs
          (id, user_id, subject, spji_subject_id, coverage, content, source)
         values
          ($1, $2, 'Civil Law', 'civil', 'Double Sale', '{"doctrines":[]}'::jsonb, 'ai'),
          ($3, $4, 'Labor Law', 'labor', 'Termination', '{"doctrines":[]}'::jsonb, 'ai')`,
        [PACK_A, USER_A, PACK_B, USER_B]
      );

      await db.query(
        `insert into public.usage_ledger (user_id, usage_date, kind, used, window_count)
         values
          ($1, current_date, 'grade', 2, 1),
          ($2, current_date, 'grade', 5, 2)`,
        [USER_A, USER_B]
      );

      await db.query(
        `insert into public.billing_checkouts
          (checkout_session_id, user_id, plan_key, amount_centavos, access_days, status)
         values
          ('cs_test_a', $1, 'pro_monthly', 44900, 30, 'created'),
          ('cs_test_b', $2, 'pro_bar_season', 249900, 270, 'created')`,
        [USER_A, USER_B]
      );

      await db.query(
        `insert into public.billing_events (event_id, event_type, checkout_session_id, livemode)
         values ('evt_seed_1', 'checkout_session.payment.paid', 'cs_test_a', false)`
      );

      // Seed legacy 001 tables to prove anon/authenticated cannot read them
      await db.query(
        `insert into public.questions (subject, topic, fact_pattern, question_prompt, suggested_answer)
         values ('Civil', 'Legacy', 'Legacy fact', 'Legacy prompt', 'Legacy answer')`
      );
      await db.query(
        `insert into public.legal_codals (code_name, article_number, content)
         values ('Civil Code', '1156', 'Legacy codal')`
      );
    });
  });

  afterAll(async () => {
    await db.close();
  });

  it("is safe to re-run 002_production_schema.sql idempotently", async () => {
    await expect(db.exec(MIGRATION_002_SQL)).resolves.toBeDefined();
  });

  it("enables RLS on EVERY table in the public schema (including legacy tables)", async () => {
    const res = await db.query<{ relname: string; relrowsecurity: boolean }>(
      `select c.relname, c.relrowsecurity
         from pg_catalog.pg_class c
         join pg_catalog.pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public'
          and c.relkind = 'r'
        order by c.relname`
    );

    expect(res.rows.length).toBeGreaterThanOrEqual(11);
    const withoutRls = res.rows.filter((r) => !r.relrowsecurity);
    expect(withoutRls).toEqual([]);
  });

  it("creates profiles via sign-up trigger including missing, fallback, and 500-char names", async () => {
    const res = await asService(db, () =>
      db.query<{ id: string; display_name: string; plan_tier: string }>(
        `select id, display_name, plan_tier from public.profiles order by id`
      )
    );

    const byId = new Map(res.rows.map((r) => [r.id, r]));
    expect(byId.get(USER_A)?.display_name).toBe("Maria Clara");
    expect(byId.get(USER_A)?.plan_tier).toBe("free");
    expect(byId.get(USER_NO_NAME)?.display_name).toBe("");
    expect(byId.get(USER_LONG_NAME)?.display_name).toBe("A".repeat(60));
    expect(byId.get(USER_LONG_NAME)?.display_name.length).toBe(60);
    expect(byId.get(USER_FALLBACK_NAME)?.display_name).toBe("Jose Rizal");
  });

  it("enforces bar_questions CHECK constraints and shared content_hash uniqueness", async () => {
    // SC_BAR without source_url fails
    await expect(
      asService(db, () =>
        db.query(
          `insert into public.bar_questions
            (id, source_type, spji_subject_id, subject, bar_year, question_number, prompt_text, source_url, source_label, content_hash)
           values ('bad-sc-1', 'SC_BAR', 'civil', 'Civil Law', 2026, 2, 'Text', null, '2026 Bar', $1)`,
          ["a".repeat(64)]
        )
      )
    ).rejects.toThrow(/bar_questions_sc_bar_fields_check/);

    // SC_BAR with owner_id fails
    await expect(
      asService(db, () =>
        db.query(
          `insert into public.bar_questions
            (id, source_type, spji_subject_id, subject, bar_year, question_number, prompt_text, source_url, source_label, content_hash, owner_id)
           values ('bad-sc-2', 'SC_BAR', 'civil', 'Civil Law', 2026, 2, 'Text', 'https://sc.judiciary.gov.ph/a.pdf', '2026 Bar', $1, $2)`,
          ["b".repeat(64), USER_A]
        )
      )
    ).rejects.toThrow(/bar_questions_sc_bar_fields_check|bar_questions_owner_practice_lab_check/);

    // Owner on QUAMTO fails
    await expect(
      asService(db, () =>
        db.query(
          `insert into public.bar_questions
            (id, source_type, spji_subject_id, subject, prompt_text, source_label, content_hash, owner_id)
           values ('bad-quamto', 'QUAMTO', 'civil', 'Civil Law', 'Text', 'QuAMTO', $1, $2)`,
          ["c".repeat(64), USER_A]
        )
      )
    ).rejects.toThrow(/bar_questions_owner_practice_lab_check/);

    // Duplicate shared content_hash fails
    await expect(
      asService(db, () =>
        db.query(
          `insert into public.bar_questions
            (id, source_type, spji_subject_id, subject, bar_year, question_number, prompt_text, source_url, source_label, content_hash)
           values ('dup-shared', 'SC_BAR', 'civil', 'Civil Law', 2026, 99, 'Dup', 'https://sc.judiciary.gov.ph/dup.pdf', '2026 Bar', $1)`,
          ["1".repeat(64)]
        )
      )
    ).rejects.toThrow(/bar_questions_shared_content_hash_idx|duplicate key/);
  });

  it("blocks anon from reading ANY table in public", async () => {
    const tables = [
      "profiles",
      "bar_questions",
      "essay_submissions",
      "study_packs",
      "exam_sessions",
      "usage_ledger",
      "billing_checkouts",
      "billing_events",
      "questions",
      "exam_attempts",
      "legal_codals",
    ];

    for (const table of tables) {
      await expect(
        asAnon(db, () => db.query(`select * from public.${table}`))
      ).rejects.toThrow(/permission denied/i);
    }
  });

  it("isolates User A from reading, updating, or deleting User B's rows in every user table", async () => {
    // SELECT isolation
    const profiles = await asUser(db, USER_A, () =>
      db.query<{ id: string }>("select id from public.profiles")
    );
    expect(profiles.rows.map((r) => r.id)).toEqual([USER_A]);

    const essays = await asUser(db, USER_A, () =>
      db.query<{ id: string }>("select id from public.essay_submissions")
    );
    expect(essays.rows.map((r) => r.id)).toEqual([ESSAY_A]);

    const packs = await asUser(db, USER_A, () =>
      db.query<{ id: string }>("select id from public.study_packs")
    );
    expect(packs.rows.map((r) => r.id)).toEqual([PACK_A]);

    const sessions = await asUser(db, USER_A, () =>
      db.query<{ id: string }>("select id from public.exam_sessions order by id")
    );
    expect(sessions.rows.map((r) => r.id)).toEqual([
      SESSION_A_OPEN,
      SESSION_A_SUBMITTED,
    ]);

    const usage = await asUser(db, USER_A, () =>
      db.query<{ user_id: string }>("select user_id from public.usage_ledger")
    );
    expect(usage.rows.map((r) => r.user_id)).toEqual([USER_A]);

    // UPDATE isolation (0 rows affected when targeting User B's rows)
    const updProfile = await asUser(db, USER_A, () =>
      db.query(
        "update public.profiles set display_name = 'Hacked' where id = $1 returning id",
        [USER_B]
      )
    );
    expect(updProfile.rows).toHaveLength(0);

    const updEssay = await asUser(db, USER_A, () =>
      db.query(
        "update public.essay_submissions set bookmarked = true where id = $1 returning id",
        [ESSAY_B]
      )
    );
    expect(updEssay.rows).toHaveLength(0);

    const updPack = await asUser(db, USER_A, () =>
      db.query(
        "update public.study_packs set progress = '{}'::jsonb where id = $1 returning id",
        [PACK_B]
      )
    );
    expect(updPack.rows).toHaveLength(0);

    const updSession = await asUser(db, USER_A, () =>
      db.query(
        "update public.exam_sessions set remaining_seconds = 1 where id = $1 returning id",
        [SESSION_B_OPEN]
      )
    );
    expect(updSession.rows).toHaveLength(0);

    // DELETE isolation (0 rows deleted when targeting User B's rows)
    const delEssay = await asUser(db, USER_A, () =>
      db.query("delete from public.essay_submissions where id = $1 returning id", [
        ESSAY_B,
      ])
    );
    expect(delEssay.rows).toHaveLength(0);

    const delPack = await asUser(db, USER_A, () =>
      db.query("delete from public.study_packs where id = $1 returning id", [
        PACK_B,
      ])
    );
    expect(delPack.rows).toHaveLength(0);

    const delSession = await asUser(db, USER_A, () =>
      db.query("delete from public.exam_sessions where id = $1 returning id", [
        SESSION_B_OPEN,
      ])
    );
    expect(delSession.rows).toHaveLength(0);

    // Confirm User B's data is untouched
    const checkB = await asUser(db, USER_B, () =>
      db.query<{ display_name: string }>(
        "select display_name from public.profiles where id = $1",
        [USER_B]
      )
    );
    expect(checkB.rows[0]?.display_name).toBe("Crisostomo Ibarra");
  });

  it("shows User A shared questions and own generated ones, never User B's generated ones", async () => {
    const visibleA = await asUser(db, USER_A, () =>
      db.query<{ id: string }>("select id from public.bar_questions order by id")
    );
    expect(visibleA.rows.map((r) => r.id)).toEqual([
      "gen-user-a-01",
      "sc-2026-civil-01",
      "sc-2026-labor-01",
    ]);

    const visibleB = await asUser(db, USER_B, () =>
      db.query<{ id: string }>("select id from public.bar_questions order by id")
    );
    expect(visibleB.rows.map((r) => r.id)).toEqual([
      "gen-user-b-01",
      "sc-2026-civil-01",
      "sc-2026-labor-01",
    ]);

    // match_bar_questions returns shared rows only (never private ones)
    const matched = await asUser(db, USER_A, () =>
      db.query<{ id: string; similarity: number }>(
        `select id, similarity from public.match_bar_questions($1::vector, 'civil', 5)`,
        [unitVector(768, 0)]
      )
    );
    expect(matched.rows.map((r) => r.id)).toEqual(["sc-2026-civil-01"]);
    expect(matched.rows[0]?.similarity).toBeCloseTo(1, 5);
  });

  it("enforces column-level grants and denies privilege escalation, score tampering, usage tampering, billing access, and privileged RPCs", async () => {
    // Profiles: allowed columns work and updated_at trigger fires
    const beforeProfile = await asUser(db, USER_A, () =>
      db.query<{ updated_at: Date }>(
        "select updated_at from public.profiles where id = $1",
        [USER_A]
      )
    );
    await asUser(db, USER_A, () =>
      db.query(
        "update public.profiles set display_name = 'Maria Clara II', timer_minutes = 15 where id = $1",
        [USER_A]
      )
    );
    const afterProfile = await asUser(db, USER_A, () =>
      db.query<{ display_name: string; timer_minutes: number; updated_at: Date }>(
        "select display_name, timer_minutes, updated_at from public.profiles where id = $1",
        [USER_A]
      )
    );
    expect(afterProfile.rows[0]?.display_name).toBe("Maria Clara II");
    expect(afterProfile.rows[0]?.timer_minutes).toBe(15);
    expect(afterProfile.rows[0]!.updated_at.getTime()).toBeGreaterThanOrEqual(
      beforeProfile.rows[0]!.updated_at.getTime()
    );

    // Profiles: cannot change plan_tier, plan_expires_at, id, or created_at
    await expect(
      asUser(db, USER_A, () =>
        db.query("update public.profiles set plan_tier = 'pro' where id = $1", [
          USER_A,
        ])
      )
    ).rejects.toThrow(/permission denied/i);

    await expect(
      asUser(db, USER_A, () =>
        db.query(
          "update public.profiles set plan_expires_at = now() + interval '1 year' where id = $1",
          [USER_A]
        )
      )
    ).rejects.toThrow(/permission denied/i);

    await expect(
      asUser(db, USER_A, () =>
        db.query("update public.profiles set id = $1 where id = $2", [
          USER_B,
          USER_A,
        ])
      )
    ).rejects.toThrow(/permission denied/i);

    await expect(
      asUser(db, USER_A, () =>
        db.query("update public.profiles set created_at = now() where id = $1", [
          USER_A,
        ])
      )
    ).rejects.toThrow(/permission denied/i);

    // Essay submissions: cannot insert or edit scores; CAN toggle bookmarked
    await expect(
      asUser(db, USER_A, () =>
        db.query(
          `insert into public.essay_submissions
            (user_id, question_id, question_snapshot, answer, score_answer, score_law, score_application, score_conclusion, total_percentage, feedback, mode)
           values ($1, 'sc-2026-civil-01', '{}'::jsonb, 'Fake', 2, 3, 4, 1, 100, '{}'::jsonb, 'SC_BAR')`,
          [USER_A]
        )
      )
    ).rejects.toThrow(/permission denied/i);

    await expect(
      asUser(db, USER_A, () =>
        db.query(
          "update public.essay_submissions set total_percentage = 100 where id = $1",
          [ESSAY_A]
        )
      )
    ).rejects.toThrow(/permission denied/i);

    await expect(
      asUser(db, USER_A, () =>
        db.query(
          "update public.essay_submissions set score_answer = 2 where id = $1",
          [ESSAY_A]
        )
      )
    ).rejects.toThrow(/permission denied/i);

    const bookmarked = await asUser(db, USER_A, () =>
      db.query<{ bookmarked: boolean }>(
        "update public.essay_submissions set bookmarked = true where id = $1 returning bookmarked",
        [ESSAY_A]
      )
    );
    expect(bookmarked.rows[0]?.bookmarked).toBe(true);

    // Study packs: cannot insert or edit content; CAN edit progress
    await expect(
      asUser(db, USER_A, () =>
        db.query("update public.study_packs set coverage = 'Tampered' where id = $1", [
          PACK_A,
        ])
      )
    ).rejects.toThrow(/permission denied/i);

    const updatedPack = await asUser(db, USER_A, () =>
      db.query<{ progress: { masteredDoctrineIds: string[] } }>(
        `update public.study_packs
            set progress = '{"masteredDoctrineIds":["d1"],"flashcardRatings":{},"completedQuestionIds":[]}'::jsonb
          where id = $1 returning progress`,
        [PACK_A]
      )
    );
    expect(updatedPack.rows[0]?.progress.masteredDoctrineIds).toEqual(["d1"]);

    // Exam sessions: CAN update drafts/remaining_seconds while IN_PROGRESS, CANNOT update SUBMITTED or status
    const updatedOpen = await asUser(db, USER_A, () =>
      db.query<{ remaining_seconds: number }>(
        "update public.exam_sessions set remaining_seconds = 1500 where id = $1 returning remaining_seconds",
        [SESSION_A_OPEN]
      )
    );
    expect(updatedOpen.rows[0]?.remaining_seconds).toBe(1500);

    const updatedSubmitted = await asUser(db, USER_A, () =>
      db.query<{ id: string }>(
        "update public.exam_sessions set remaining_seconds = 999 where id = $1 returning id",
        [SESSION_A_SUBMITTED]
      )
    );
    expect(updatedSubmitted.rows).toHaveLength(0);

    await expect(
      asUser(db, USER_A, () =>
        db.query(
          "update public.exam_sessions set status = 'SUBMITTED' where id = $1",
          [SESSION_A_OPEN]
        )
      )
    ).rejects.toThrow(/permission denied/i);

    // Usage ledger: cannot insert, update, or delete
    await expect(
      asUser(db, USER_A, () =>
        db.query(
          "insert into public.usage_ledger (user_id, usage_date, kind, used) values ($1, current_date, 'question', 0)",
          [USER_A]
        )
      )
    ).rejects.toThrow(/permission denied/i);

    await expect(
      asUser(db, USER_A, () =>
        db.query("update public.usage_ledger set used = 0 where user_id = $1", [
          USER_A,
        ])
      )
    ).rejects.toThrow(/permission denied/i);

    await expect(
      asUser(db, USER_A, () =>
        db.query("delete from public.usage_ledger where user_id = $1", [USER_A])
      )
    ).rejects.toThrow(/permission denied/i);

    // Billing tables: zero access for authenticated
    await expect(
      asUser(db, USER_A, () => db.query("select * from public.billing_checkouts"))
    ).rejects.toThrow(/permission denied/i);

    await expect(
      asUser(db, USER_A, () => db.query("select * from public.billing_events"))
    ).rejects.toThrow(/permission denied/i);

    // Privileged functions: cannot be called by authenticated or anon
    await expect(
      asUser(db, USER_A, () =>
        db.query("select * from public.consume_usage($1, 'grade', 6, 12)", [
          USER_A,
        ])
      )
    ).rejects.toThrow(/permission denied/i);

    await expect(
      asUser(db, USER_A, () =>
        db.query("select public.refund_usage($1, 'grade')", [USER_A])
      )
    ).rejects.toThrow(/permission denied/i);

    await expect(
      asUser(db, USER_A, () =>
        db.query(
          "select public.apply_checkout_payment('evt_evil', 'paid', 'cs_test_a', 44900, false)"
        )
      )
    ).rejects.toThrow(/permission denied/i);
  });

  it("cascades auth.users deletion across every user table and nulls billing_checkouts.user_id", async () => {
    await createAuthUser(db, USER_DELETE_ME, "delete@jurisforge.test", {
      full_name: "Delete Me",
    });

    await asService(db, async () => {
      await db.query(
        `insert into public.bar_questions
          (id, source_type, spji_subject_id, subject, prompt_text, source_label, content_hash, owner_id)
         values ('gen-delete-me', 'PRACTICE_LAB', 'criminal', 'Criminal Law', 'Private Q', 'AI-generated practice problem', $1, $2)`,
        ["9".repeat(64), USER_DELETE_ME]
      );
      await db.query(
        `insert into public.exam_sessions
          (user_id, kind, title, mode, total_time_seconds, remaining_seconds)
         values ($1, 'SPRINT_3', 'Delete Sprint', 'SC_BAR', 1800, 1200)`,
        [USER_DELETE_ME]
      );
      await db.query(
        `insert into public.essay_submissions
          (user_id, question_id, question_snapshot, answer, score_answer, score_law, score_application, score_conclusion, total_percentage, feedback, mode)
         values ($1, 'sc-2026-civil-01', '{}'::jsonb, 'Ans', 1, 2, 3, 1, 70, '{}'::jsonb, 'SC_BAR')`,
        [USER_DELETE_ME]
      );
      await db.query(
        `insert into public.study_packs
          (user_id, subject, spji_subject_id, coverage, content)
         values ($1, 'Criminal Law', 'criminal', 'Murder', '{}'::jsonb)`,
        [USER_DELETE_ME]
      );
      await db.query(
        `insert into public.usage_ledger (user_id, usage_date, kind, used)
         values ($1, current_date, 'grade', 1)`,
        [USER_DELETE_ME]
      );
      await db.query(
        `insert into public.billing_checkouts
          (checkout_session_id, user_id, plan_key, amount_centavos, access_days, status)
         values ('cs_delete_me', $1, 'pro_monthly', 44900, 30, 'paid')`,
        [USER_DELETE_ME]
      );
    });

    // Delete auth user
    await db.query("delete from auth.users where id = $1", [USER_DELETE_ME]);

    // Verify all user rows were removed
    const checks = await asService(db, async () => {
      const [p, q, e, sp, s, u, bc, shared] = await Promise.all([
        db.query<{ count: string }>("select count(*) from public.profiles where id = $1", [USER_DELETE_ME]),
        db.query<{ count: string }>("select count(*) from public.bar_questions where owner_id = $1", [USER_DELETE_ME]),
        db.query<{ count: string }>("select count(*) from public.essay_submissions where user_id = $1", [USER_DELETE_ME]),
        db.query<{ count: string }>("select count(*) from public.study_packs where user_id = $1", [USER_DELETE_ME]),
        db.query<{ count: string }>("select count(*) from public.exam_sessions where user_id = $1", [USER_DELETE_ME]),
        db.query<{ count: string }>("select count(*) from public.usage_ledger where user_id = $1", [USER_DELETE_ME]),
        db.query<{ checkout_session_id: string; user_id: string | null }>(
          "select checkout_session_id, user_id from public.billing_checkouts where checkout_session_id = 'cs_delete_me'"
        ),
        db.query<{ count: string }>("select count(*) from public.bar_questions where id = 'sc-2026-civil-01'"),
      ]);
      return { p, q, e, sp, s, u, bc, shared };
    });

    expect(Number(checks.p.rows[0]?.count)).toBe(0);
    expect(Number(checks.q.rows[0]?.count)).toBe(0);
    expect(Number(checks.e.rows[0]?.count)).toBe(0);
    expect(Number(checks.sp.rows[0]?.count)).toBe(0);
    expect(Number(checks.s.rows[0]?.count)).toBe(0);
    expect(Number(checks.u.rows[0]?.count)).toBe(0);
    expect(checks.bc.rows).toHaveLength(1);
    expect(checks.bc.rows[0]?.user_id).toBeNull();
    expect(Number(checks.shared.rows[0]?.count)).toBe(1);
  });
});
