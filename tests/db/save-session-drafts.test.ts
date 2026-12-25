// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asService, asUser, createAuthUser, createSupabaseTestDb } from "./pglite-helper";

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";
const SESSION_A = "aaaaaaaa-3333-4333-8333-aaaaaaaaaaaa";
const SESSION_B = "bbbbbbbb-3333-4333-8333-bbbbbbbbbbbb";
const SESSION_SUBMITTED = "cccccccc-3333-4333-8333-cccccccccccc";

interface SaveResult {
  found: boolean;
  submitted: boolean;
  conflicts: string[];
}

interface StoredDraft {
  questionId: string;
  answer: string;
  scratchpad: string;
  highlights: unknown[];
  flagged: boolean;
  attemptId?: string;
  rev?: number;
  baseRev?: number;
}

const draft = (questionId: string, answer: string, extra: Record<string, unknown> = {}) => ({
  questionId,
  answer,
  scratchpad: "",
  highlights: [],
  flagged: false,
  ...extra,
});

async function callSave(
  db: PGlite,
  userId: string,
  sessionId: string,
  drafts: unknown,
  remainingSeconds: number | null = null,
  submit = false
): Promise<SaveResult> {
  const res = await db.query<{ result: SaveResult | string }>(
    "select public.save_session_drafts($1, $2, $3::jsonb, $4, $5) as result",
    [userId, sessionId, JSON.stringify(drafts), remainingSeconds, submit]
  );
  const raw = res.rows[0]?.result;
  return typeof raw === "string" ? (JSON.parse(raw) as SaveResult) : raw!;
}

async function storedDrafts(db: PGlite, sessionId = SESSION_A) {
  const res = await db.query<{ drafts: Record<string, StoredDraft> | string }>(
    "select drafts from public.exam_sessions where id = $1",
    [sessionId]
  );
  const raw = res.rows[0]?.drafts;
  return (typeof raw === "string" ? JSON.parse(raw) : raw) as Record<string, StoredDraft>;
}

async function storedClock(db: PGlite, sessionId = SESSION_A) {
  const res = await db.query<{ remaining_seconds: number }>(
    "select remaining_seconds from public.exam_sessions where id = $1",
    [sessionId]
  );
  return res.rows[0]?.remaining_seconds;
}

describe("002_production_schema: save_session_drafts", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await createSupabaseTestDb();
    await createAuthUser(db, USER_A, "draft-a@jurisforge.test", { full_name: "Draft A" });
    await createAuthUser(db, USER_B, "draft-b@jurisforge.test", { full_name: "Draft B" });
  });

  afterAll(async () => {
    await db.close();
  });

  beforeEach(async () => {
    await asService(db, async () => {
      await db.query("delete from public.exam_sessions where id = any($1::uuid[])", [
        [SESSION_A, SESSION_B, SESSION_SUBMITTED],
      ]);
      await db.query(
        `insert into public.exam_sessions
          (id, user_id, kind, title, mode, questions, drafts, total_time_seconds, remaining_seconds, status)
         values
          ($1, $2, 'SPRINT_3', 'A Sprint', 'SC_BAR',
           '[{"id":"q1"},{"id":"q2"}]'::jsonb, '{}'::jsonb, 2160, 1800, 'IN_PROGRESS'),
          ($3, $4, 'SPRINT_3', 'B Sprint', 'SC_BAR',
           '[{"id":"q1"},{"id":"q2"}]'::jsonb, '{}'::jsonb, 2160, 1800, 'IN_PROGRESS'),
          ($5, $2, 'SPRINT_3', 'A Submitted', 'SC_BAR',
           '[{"id":"q1"},{"id":"q2"}]'::jsonb, '{"q1":{"questionId":"q1","answer":"server","scratchpad":"","highlights":[],"flagged":false,"rev":1}}'::jsonb,
           2160, 1800, 'SUBMITTED')`,
        [SESSION_A, USER_A, SESSION_B, USER_B, SESSION_SUBMITTED]
      );
    });
  });

  it("persists two saves on different questions without losing either, and caps the clock", async () => {
    await asUser(db, USER_A, async () => {
      const first = await callSave(db, USER_A, SESSION_A, { q1: draft("q1", "A1") }, 99_999);
      expect(first).toEqual({ found: true, submitted: false, conflicts: [] });
      const second = await callSave(db, USER_A, SESSION_A, { q2: draft("q2", "A2") });
      expect(second).toEqual({ found: true, submitted: false, conflicts: [] });
    });
    const drafts = await storedDrafts(db);
    expect(drafts.q1).toMatchObject({ answer: "A1", rev: 1 });
    expect(drafts.q2).toMatchObject({ answer: "A2", rev: 1 });
    expect(await storedClock(db)).toBe(2160);
  });

  it("reports a conflict on a stale baseRev and keeps the server copy", async () => {
    await asUser(db, USER_A, async () => {
      const saved = await callSave(db, USER_A, SESSION_A, { q1: draft("q1", "first", { baseRev: 0 }) });
      expect(saved.conflicts).toEqual([]);
      const stale = await callSave(db, USER_A, SESSION_A, {
        q1: draft("q1", "stale edit", { baseRev: 0 }),
        q2: draft("q2", "other question", { baseRev: 0 }),
      });
      expect(stale).toEqual({ found: true, submitted: false, conflicts: ["q1"] });
    });
    const drafts = await storedDrafts(db);
    expect(drafts.q1).toMatchObject({ answer: "first", rev: 1 });
    expect(drafts.q2).toMatchObject({ answer: "other question", rev: 1 });
    expect(drafts.q1).not.toHaveProperty("baseRev");
  });

  it("overwrites and bumps rev when baseRev is absent", async () => {
    await asUser(db, USER_A, async () => {
      await callSave(db, USER_A, SESSION_A, { q1: draft("q1", "old client 1") });
      const result = await callSave(db, USER_A, SESSION_A, { q1: draft("q1", "old client 2") });
      expect(result).toEqual({ found: true, submitted: false, conflicts: [] });
    });
    expect(await storedDrafts(db)).toMatchObject({
      q1: { answer: "old client 2", rev: 2 },
    });
  });

  it("treats identical content as a quiet no-op with no bump and no conflict", async () => {
    await asUser(db, USER_A, async () => {
      await callSave(db, USER_A, SESSION_A, { q1: draft("q1", "same", { baseRev: 0 }) });
      const staleSame = await callSave(db, USER_A, SESSION_A, {
        q1: draft("q1", "same", { baseRev: 99 }),
      });
      expect(staleSame).toEqual({ found: true, submitted: false, conflicts: [] });
      const legacySame = await callSave(db, USER_A, SESSION_A, { q1: draft("q1", "same") });
      expect(legacySame).toEqual({ found: true, submitted: false, conflicts: [] });
    });
    expect(await storedDrafts(db)).toMatchObject({ q1: { answer: "same", rev: 1 } });
  });

  it("ignores question ids that are not in the session and leaves other drafts untouched", async () => {
    await asUser(db, USER_A, async () => {
      const result = await callSave(db, USER_A, SESSION_A, {
        q1: draft("q1", "saved"),
        ghost: draft("ghost", "never stored"),
      });
      expect(result).toEqual({ found: true, submitted: false, conflicts: [] });
    });
    const drafts = await storedDrafts(db);
    expect(Object.keys(drafts).sort()).toEqual(["q1"]);
    expect(drafts.q1).toMatchObject({ answer: "saved", rev: 1 });
  });

  it("returns found false for another user's session or a mismatched auth.uid()", async () => {
    const cross = await asUser(db, USER_A, () =>
      callSave(db, USER_A, SESSION_B, { q1: draft("q1", "intrusion") })
    );
    expect(cross).toEqual({ found: false, submitted: false, conflicts: [] });
    expect(await storedDrafts(db, SESSION_B)).toEqual({});

    const spoofed = await asUser(db, USER_A, () =>
      callSave(db, USER_B, SESSION_B, { q1: draft("q1", "spoofed") })
    );
    expect(spoofed).toEqual({ found: false, submitted: false, conflicts: [] });
    expect(await storedDrafts(db, SESSION_B)).toEqual({});

    const wrongOwner = await asService(db, () =>
      callSave(db, USER_B, SESSION_A, { q1: draft("q1", "service spoof") })
    );
    expect(wrongOwner).toEqual({ found: false, submitted: false, conflicts: [] });
  });

  it("refuses a SUBMITTED session unless p_submit is true", async () => {
    const refused = await asUser(db, USER_A, () =>
      callSave(db, USER_A, SESSION_SUBMITTED, { q1: draft("q1", "late edit") })
    );
    expect(refused).toEqual({ found: true, submitted: true, conflicts: [] });
    expect(await storedDrafts(db, SESSION_SUBMITTED)).toMatchObject({
      q1: { answer: "server", rev: 1 },
    });

    const allowed = await asService(db, () =>
      callSave(db, USER_A, SESSION_SUBMITTED, { q1: draft("q1", "final submit") }, 900, true)
    );
    expect(allowed).toEqual({ found: true, submitted: true, conflicts: [] });
    expect(await storedDrafts(db, SESSION_SUBMITTED)).toMatchObject({
      q1: { answer: "final submit", rev: 2 },
    });
    expect(await storedClock(db, SESSION_SUBMITTED)).toBe(900);

    const inProgress = await asService(db, () =>
      callSave(db, USER_A, SESSION_A, { q1: draft("q1", "submit path") }, null, true)
    );
    expect(inProgress).toEqual({ found: true, submitted: false, conflicts: [] });
  });

  it("enforces the drafts size check", async () => {
    const huge = { q1: draft("q1", "a".repeat(1_700_000)) };
    await expect(
      asService(db, () => callSave(db, USER_A, SESSION_A, huge))
    ).rejects.toThrow(/exam_sessions_drafts_size_check|check constraint/);
    expect(await storedDrafts(db)).toEqual({});
  });
});
