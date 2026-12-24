import { readFileSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";

const REPO_ROOT = process.cwd();
const MIGRATION_001_PATH = path.join(
  REPO_ROOT,
  "supabase",
  "migrations",
  "001_initial_schema.sql"
);
const MIGRATION_002_PATH = path.join(
  REPO_ROOT,
  "supabase",
  "migrations",
  "002_production_schema.sql"
);

export const MIGRATION_001_SQL = readFileSync(MIGRATION_001_PATH, "utf8");
export const MIGRATION_002_SQL = readFileSync(MIGRATION_002_PATH, "utf8");

export interface BootstrapOptions {
  /** Simulates hosted Supabase where `vector` lives in the `extensions` schema. */
  vectorInExtensionsSchema?: boolean;
  /** Whether to apply 001_initial_schema.sql before 002_production_schema.sql. */
  apply001?: boolean;
}

/**
 * Bootstraps an in-memory PGlite instance that faithfully mirrors hosted Supabase's
 * auth schema, roles (`anon`, `authenticated`, `service_role`), and permissive default
 * privileges on `public` so that 002's REVOKE and GRANT statements are genuinely tested.
 */
export async function createSupabaseTestDb(
  options: BootstrapOptions = {}
): Promise<PGlite> {
  const { vectorInExtensionsSchema = false, apply001 = true } = options;

  const db = new PGlite({
    extensions: { vector },
  });

  await db.exec(`
    do $$
    begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then
        create role anon nologin noinherit;
      end if;
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then
        create role authenticated nologin noinherit;
      end if;
      if not exists (select 1 from pg_roles where rolname = 'service_role') then
        create role service_role nologin noinherit bypassrls;
      end if;
    end
    $$;

    create schema if not exists auth;
    grant usage on schema auth to anon, authenticated, service_role;

    create table if not exists auth.users (
      id uuid primary key default gen_random_uuid(),
      email text,
      raw_user_meta_data jsonb default '{}'::jsonb,
      created_at timestamptz not null default now()
    );

    create or replace function auth.uid()
    returns uuid
    language sql
    stable
    as $$
      select nullif(
        coalesce(
          pg_catalog.current_setting('request.jwt.claims', true)::jsonb ->> 'sub',
          ''
        ),
        ''
      )::uuid;
    $$;

    grant execute on function auth.uid() to public, anon, authenticated, service_role;

    -- Mirror Supabase's default privileges on public so missing REVOKEs fail tests.
    grant usage on schema public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  `);

  if (vectorInExtensionsSchema) {
    await db.exec(`
      create schema if not exists extensions;
      grant usage on schema extensions to public, anon, authenticated, service_role;
      create extension if not exists vector schema extensions;
      set search_path to public;
    `);
  }

  if (apply001) {
    await db.exec(MIGRATION_001_SQL);
  }

  await db.exec(MIGRATION_002_SQL);
  return db;
}

export type SupabaseRole = "anon" | "authenticated" | "service_role";

/**
 * Runs a callback inside a transaction using `SET LOCAL ROLE` and `request.jwt.claims`
 * so RLS policies and GRANT/REVOKE permissions are enforced as that role.
 */
export async function asRole<T>(
  db: PGlite,
  role: SupabaseRole,
  userId: string | null,
  fn: () => Promise<T>
): Promise<T> {
  await db.exec("BEGIN;");
  try {
    const claims = userId ? { sub: userId, role } : { role };
    await db.query("SELECT set_config('request.jwt.claims', $1, true)", [
      JSON.stringify(claims),
    ]);
    await db.exec(`SET LOCAL ROLE ${role};`);
    const result = await fn();
    await db.exec("COMMIT;");
    return result;
  } catch (cause) {
    await db.exec("ROLLBACK;");
    throw cause;
  }
}

export function asUser<T>(
  db: PGlite,
  userId: string,
  fn: () => Promise<T>
): Promise<T> {
  return asRole(db, "authenticated", userId, fn);
}

export function asAnon<T>(db: PGlite, fn: () => Promise<T>): Promise<T> {
  return asRole(db, "anon", null, fn);
}

export function asService<T>(db: PGlite, fn: () => Promise<T>): Promise<T> {
  return asRole(db, "service_role", null, fn);
}

export async function createAuthUser(
  db: PGlite,
  id: string,
  email: string,
  metadata: Record<string, unknown> | null = {}
): Promise<void> {
  await db.query(
    `insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3::jsonb)`,
    [id, email, metadata === null ? null : JSON.stringify(metadata)]
  );
}

export function unitVector(dim: number, hotIndex: number, secondIndex?: number): string {
  const values = new Array<number>(dim).fill(0);
  if (secondIndex === undefined) {
    values[hotIndex] = 1;
  } else {
    const v = Math.SQRT1_2;
    values[hotIndex] = v;
    values[secondIndex] = v;
  }
  return `[${values.join(",")}]`;
}
