-- JurisForge PH production schema, RLS, triggers, and RPC functions.
-- Applies cleanly after 001_initial_schema.sql and is safe to re-run.
-- Compatible with both local Postgres/PGlite (vector in public) and hosted Supabase (vector in extensions).

create extension if not exists vector;

-- Ensure the schema holding the vector extension (public locally, extensions on hosted Supabase)
-- is on the session search_path so vector(768) and vector_cosine_ops always resolve.
do $$
declare
  v_ext_schema text;
  v_path text;
begin
  select n.nspname
    into v_ext_schema
    from pg_catalog.pg_extension e
    join pg_catalog.pg_namespace n on n.oid = e.extnamespace
   where e.extname = 'vector';

  if v_ext_schema is not null then
    v_path := pg_catalog.current_setting('search_path', true);
    if v_path is null or v_path = '' then
      perform pg_catalog.set_config('search_path', 'public, ' || v_ext_schema, false);
    elsif position(v_ext_schema in v_path) = 0 then
      perform pg_catalog.set_config('search_path', v_path || ', ' || v_ext_schema, false);
    end if;
  end if;
end
$$;

-- =============================================================================
-- 1. Tables
-- =============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  role text not null default 'bar_reviewee' check (role in ('law_student', 'bar_reviewee')),
  year_level text null check (year_level is null or year_level in ('1L', '2L', '3L', '4L')),
  target_bar_year int null check (target_bar_year is null or (target_bar_year >= 2024 and target_bar_year <= 2100)),
  default_mode text not null default 'SC_BAR' check (default_mode in ('LAW_SCHOOL', 'SC_BAR')),
  timer_minutes int not null default 12 check (timer_minutes in (8, 12, 15)),
  target_score numeric(3, 1) not null default 8.5 check (target_score >= 1.0 and target_score <= 10.0),
  daily_goal int not null default 3 check (daily_goal in (1, 3, 5)),
  show_companion boolean not null default true,
  plan_tier text not null default 'free' check (plan_tier in ('free', 'pro')),
  plan_expires_at timestamptz null,
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.bar_questions (
  id text primary key,
  source_type text not null check (source_type in ('SC_BAR', 'QUAMTO', 'PRACTICE_LAB')),
  spji_subject_id text not null check (
    spji_subject_id in (
      'political',
      'commercial-tax',
      'civil',
      'labor',
      'criminal',
      'remedial-ethics'
    )
  ),
  subject text not null,
  bar_year int null check (bar_year is null or (bar_year >= 1900 and bar_year <= 2100)),
  question_number int null check (question_number is null or question_number >= 1),
  syllabus_topic text null,
  prompt_text text not null,
  source_url text null,
  source_label text not null,
  content_hash text not null,
  payload jsonb null,
  owner_id uuid null references auth.users(id) on delete cascade,
  embedding vector(768) null,
  created_at timestamptz not null default now(),
  constraint bar_questions_sc_bar_fields_check check (
    source_type <> 'SC_BAR' or (
      bar_year is not null
      and question_number is not null
      and source_url is not null
      and length(btrim(source_url)) > 0
      and owner_id is null
    )
  ),
  constraint bar_questions_owner_practice_lab_check check (
    owner_id is null or source_type = 'PRACTICE_LAB'
  )
);

create table if not exists public.exam_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('SINGLE', 'SPRINT_3', 'MOCK_BAR_6')),
  title text not null,
  mode text not null check (mode in ('LAW_SCHOOL', 'SC_BAR')),
  questions jsonb not null default '[]'::jsonb,
  drafts jsonb not null default '{}'::jsonb,
  total_time_seconds int not null check (total_time_seconds >= 0),
  remaining_seconds int not null check (remaining_seconds >= 0),
  status text not null default 'IN_PROGRESS' check (status in ('IN_PROGRESS', 'SUBMITTED')),
  report jsonb null,
  submitted_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.essay_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id text not null,
  question_snapshot jsonb not null,
  answer text not null,
  scratchpad text not null default '',
  highlights jsonb not null default '[]'::jsonb,
  score_answer numeric(3, 1) not null check (score_answer >= 0 and score_answer <= 2),
  score_law numeric(3, 1) not null check (score_law >= 0 and score_law <= 3),
  score_application numeric(3, 1) not null check (score_application >= 0 and score_application <= 4),
  score_conclusion numeric(3, 1) not null check (score_conclusion >= 0 and score_conclusion <= 1),
  total_percentage numeric(5, 2) not null check (total_percentage >= 0 and total_percentage <= 100),
  feedback jsonb not null,
  model_answer text null,
  mode text not null check (mode in ('LAW_SCHOOL', 'SC_BAR')),
  time_spent_seconds int not null default 0 check (time_spent_seconds >= 0),
  parent_id uuid null references public.essay_submissions(id) on delete set null,
  session_id uuid null references public.exam_sessions(id) on delete set null,
  bookmarked boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.study_packs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  spji_subject_id text not null check (
    spji_subject_id in (
      'political',
      'commercial-tax',
      'civil',
      'labor',
      'criminal',
      'remedial-ethics'
    )
  ),
  coverage text not null,
  content jsonb not null,
  progress jsonb not null default '{"masteredDoctrineIds":[],"flashcardRatings":{},"completedQuestionIds":[]}'::jsonb,
  source text not null default 'ai' check (source in ('ai', 'local_demo')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.usage_ledger (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  kind text not null check (kind in ('grade', 'question', 'study_pack')),
  used int not null default 0 check (used >= 0),
  window_started_at timestamptz not null default now(),
  window_count int not null default 0 check (window_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date, kind)
);

create table if not exists public.billing_checkouts (
  checkout_session_id text primary key,
  user_id uuid null references auth.users(id) on delete set null,
  plan_key text not null check (plan_key in ('pro_monthly', 'pro_bar_season')),
  amount_centavos int not null check (amount_centavos > 0),
  access_days int not null check (access_days > 0),
  status text not null default 'created' check (status in ('created', 'paid')),
  created_at timestamptz not null default now(),
  paid_at timestamptz null
);

create table if not exists public.billing_events (
  event_id text primary key,
  event_type text not null,
  checkout_session_id text null,
  livemode boolean not null default false,
  processed_at timestamptz not null default now()
);

-- =============================================================================
-- 2. Indexes
-- =============================================================================

create unique index if not exists bar_questions_shared_content_hash_idx
  on public.bar_questions (content_hash)
  where owner_id is null;

create index if not exists bar_questions_subject_year_idx
  on public.bar_questions (spji_subject_id, bar_year);

create index if not exists bar_questions_owner_id_idx
  on public.bar_questions (owner_id);

create index if not exists bar_questions_embedding_hnsw_idx
  on public.bar_questions using hnsw (embedding vector_cosine_ops);

create index if not exists essay_submissions_user_created_idx
  on public.essay_submissions (user_id, created_at desc);

create index if not exists study_packs_user_created_idx
  on public.study_packs (user_id, created_at desc);

create index if not exists exam_sessions_user_created_idx
  on public.exam_sessions (user_id, created_at desc);

create index if not exists billing_checkouts_user_id_idx
  on public.billing_checkouts (user_id)
  where user_id is not null;

-- =============================================================================
-- 3. Triggers (updated_at + auth.users profile provisioning)
-- =============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

drop trigger if exists study_packs_set_updated_at on public.study_packs;
create trigger study_packs_set_updated_at
  before update on public.study_packs
  for each row
  execute function public.set_updated_at();

drop trigger if exists exam_sessions_set_updated_at on public.exam_sessions;
create trigger exam_sessions_set_updated_at
  before update on public.exam_sessions
  for each row
  execute function public.set_updated_at();

drop trigger if exists usage_ledger_set_updated_at on public.usage_ledger;
create trigger usage_ledger_set_updated_at
  before update on public.usage_ledger
  for each row
  execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_display_name text;
begin
  begin
    v_display_name := left(
      coalesce(
        nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
        nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
        ''
      ),
      60
    );

    insert into public.profiles (id, display_name)
    values (new.id, v_display_name)
    on conflict (id) do nothing;
  exception
    when others then
      raise warning 'public.handle_new_user ignored error for user %: %', new.id, sqlerrm;
  end;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- =============================================================================
-- 4. Functions (usage quota, billing webhook settlement, semantic retrieval)
-- =============================================================================

create or replace function public.consume_usage(
  p_user_id uuid,
  p_kind text,
  p_daily_limit int,
  p_minute_limit int,
  p_now timestamptz default now()
)
returns table (
  allowed boolean,
  reason text,
  used int,
  reset_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := coalesce(p_now, now());
  v_today date := (v_now at time zone 'Asia/Manila')::date;
  v_day_reset timestamptz := ((v_today + 1)::timestamp at time zone 'Asia/Manila');
  v_used int;
  v_window_started timestamptz;
  v_window_count int;
begin
  if p_kind not in ('grade', 'question', 'study_pack') then
    raise exception 'Invalid usage kind: %', p_kind using errcode = '22023';
  end if;

  if p_daily_limit < 0 or p_minute_limit < 0 then
    raise exception 'Usage limits must be non-negative' using errcode = '22023';
  end if;

  insert into public.usage_ledger (
    user_id,
    usage_date,
    kind,
    used,
    window_started_at,
    window_count,
    updated_at
  )
  values (p_user_id, v_today, p_kind, 0, v_now, 0, v_now)
  on conflict (user_id, usage_date, kind) do nothing;

  select ul.used, ul.window_started_at, ul.window_count
    into v_used, v_window_started, v_window_count
    from public.usage_ledger as ul
   where ul.user_id = p_user_id
     and ul.usage_date = v_today
     and ul.kind = p_kind
     for update;

  if v_used >= p_daily_limit then
    return query select false, 'daily'::text, v_used, v_day_reset;
    return;
  end if;

  if v_window_started + interval '60 seconds' <= v_now then
    v_window_started := v_now;
    v_window_count := 0;
  end if;

  if v_window_count >= p_minute_limit then
    return query select false, 'burst'::text, v_used, (v_window_started + interval '60 seconds');
    return;
  end if;

  if v_window_count = 0 then
    v_window_started := v_now;
  end if;

  v_used := v_used + 1;
  v_window_count := v_window_count + 1;

  update public.usage_ledger
     set used = v_used,
         window_started_at = v_window_started,
         window_count = v_window_count,
         updated_at = v_now
   where public.usage_ledger.user_id = p_user_id
     and public.usage_ledger.usage_date = v_today
     and public.usage_ledger.kind = p_kind;

  return query select true, null::text, v_used, v_day_reset;
end;
$$;

create or replace function public.refund_usage(
  p_user_id uuid,
  p_kind text,
  p_now timestamptz default now()
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := coalesce(p_now, now());
  v_today date := (v_now at time zone 'Asia/Manila')::date;
begin
  if p_kind not in ('grade', 'question', 'study_pack') then
    raise exception 'Invalid usage kind: %', p_kind using errcode = '22023';
  end if;

  update public.usage_ledger
     set used = greatest(used - 1, 0),
         window_count = case
           when window_started_at + interval '60 seconds' > v_now
             then greatest(window_count - 1, 0)
           else window_count
         end,
         updated_at = v_now
   where user_id = p_user_id
     and usage_date = v_today
     and kind = p_kind;
end;
$$;

create or replace function public.apply_checkout_payment(
  p_event_id text,
  p_event_type text,
  p_checkout_session_id text,
  p_amount_centavos int,
  p_livemode boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_checkout record;
begin
  insert into public.billing_events (
    event_id,
    event_type,
    checkout_session_id,
    livemode,
    processed_at
  )
  values (
    p_event_id,
    p_event_type,
    p_checkout_session_id,
    coalesce(p_livemode, false),
    v_now
  )
  on conflict (event_id) do nothing;

  if not found then
    return 'duplicate';
  end if;

  select
    bc.checkout_session_id,
    bc.user_id,
    bc.amount_centavos,
    bc.access_days,
    bc.status
    into v_checkout
    from public.billing_checkouts as bc
   where bc.checkout_session_id = p_checkout_session_id
     for update;

  if not found then
    return 'unknown';
  end if;

  if v_checkout.amount_centavos <> p_amount_centavos then
    return 'mismatch';
  end if;

  if v_checkout.status = 'paid' then
    return 'already_paid';
  end if;

  update public.billing_checkouts
     set status = 'paid',
         paid_at = v_now
   where checkout_session_id = p_checkout_session_id;

  if v_checkout.user_id is not null then
    insert into public.profiles as p (id, plan_tier, plan_expires_at)
    values (v_checkout.user_id, 'pro', v_now + make_interval(days => v_checkout.access_days))
    on conflict (id) do update
       set plan_tier = 'pro',
           plan_expires_at = greatest(v_now, coalesce(p.plan_expires_at, v_now))
                             + make_interval(days => v_checkout.access_days),
           updated_at = v_now;
  end if;

  return 'applied';
end;
$$;

create or replace function public.match_bar_questions(
  p_embedding vector(768),
  p_subject text default null,
  p_count int default 5
)
returns table (
  id text,
  source_type text,
  spji_subject_id text,
  subject text,
  bar_year int,
  question_number int,
  syllabus_topic text,
  prompt_text text,
  source_url text,
  source_label text,
  similarity double precision
)
language sql
stable
security invoker
set search_path = pg_catalog, public, extensions
as $$
  select
    bq.id,
    bq.source_type,
    bq.spji_subject_id,
    bq.subject,
    bq.bar_year,
    bq.question_number,
    bq.syllabus_topic,
    bq.prompt_text,
    bq.source_url,
    bq.source_label,
    1 - (bq.embedding <=> p_embedding) as similarity
  from public.bar_questions as bq
  where bq.owner_id is null
    and bq.embedding is not null
    and (
      p_subject is null
      or bq.spji_subject_id = p_subject
      or bq.subject = p_subject
    )
  order by bq.embedding <=> p_embedding asc
  limit least(greatest(coalesce(p_count, 5), 1), 50);
$$;

-- =============================================================================
-- 5. Row Level Security (every table in public, including legacy 001 tables)
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.bar_questions enable row level security;
alter table public.essay_submissions enable row level security;
alter table public.study_packs enable row level security;
alter table public.exam_sessions enable row level security;
alter table public.usage_ledger enable row level security;
alter table public.billing_checkouts enable row level security;
alter table public.billing_events enable row level security;

alter table if exists public.questions enable row level security;
alter table if exists public.exam_attempts enable row level security;
alter table if exists public.legal_codals enable row level security;

do $$
begin
  if to_regclass('public.questions') is not null then
    execute 'drop policy if exists "questions are readable" on public.questions';
    execute 'revoke all on table public.questions from public, anon, authenticated';
    execute 'grant all privileges on table public.questions to service_role';
  end if;

  if to_regclass('public.exam_attempts') is not null then
    execute 'revoke all on table public.exam_attempts from public, anon, authenticated';
    execute 'grant all privileges on table public.exam_attempts to service_role';
  end if;

  if to_regclass('public.legal_codals') is not null then
    execute 'revoke all on table public.legal_codals from public, anon, authenticated';
    execute 'grant all privileges on table public.legal_codals to service_role';
  end if;
end
$$;

-- =============================================================================
-- 6. Explicit Revokes & Least-Privilege Grants
-- =============================================================================

revoke all on table
  public.profiles,
  public.bar_questions,
  public.essay_submissions,
  public.study_packs,
  public.exam_sessions,
  public.usage_ledger,
  public.billing_checkouts,
  public.billing_events
from public, anon, authenticated;

-- Service role full access on all production tables
grant all privileges on table
  public.profiles,
  public.bar_questions,
  public.essay_submissions,
  public.study_packs,
  public.exam_sessions,
  public.usage_ledger,
  public.billing_checkouts,
  public.billing_events
to service_role;

-- Authenticated user grants (exact column-level restrictions)
grant select on table public.profiles to authenticated;
grant update (
  display_name,
  role,
  year_level,
  target_bar_year,
  default_mode,
  timer_minutes,
  target_score,
  daily_goal,
  show_companion,
  onboarding_completed,
  updated_at
) on table public.profiles to authenticated;

grant select on table public.bar_questions to authenticated;

grant select, delete on table public.essay_submissions to authenticated;
grant update (bookmarked) on table public.essay_submissions to authenticated;

grant select, delete on table public.study_packs to authenticated;
grant update (progress, updated_at) on table public.study_packs to authenticated;

grant select, delete on table public.exam_sessions to authenticated;
grant update (drafts, remaining_seconds, updated_at) on table public.exam_sessions to authenticated;

grant select on table public.usage_ledger to authenticated;

-- Function execution permissions
revoke all on function public.set_updated_at() from public, anon, authenticated;
grant execute on function public.set_updated_at() to service_role;

revoke all on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.handle_new_user() to service_role;

revoke all on function public.consume_usage(uuid, text, int, int, timestamptz) from public, anon, authenticated;
grant execute on function public.consume_usage(uuid, text, int, int, timestamptz) to service_role;

revoke all on function public.refund_usage(uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.refund_usage(uuid, text, timestamptz) to service_role;

revoke all on function public.apply_checkout_payment(text, text, text, int, boolean) from public, anon, authenticated;
grant execute on function public.apply_checkout_payment(text, text, text, int, boolean) to service_role;

revoke all on function public.match_bar_questions(vector(768), text, int) from public, anon;
grant execute on function public.match_bar_questions(vector(768), text, int) to authenticated, service_role;

-- =============================================================================
-- 7. RLS Policies (all auth.uid() wrapped in scalar subquery for initPlan)
-- =============================================================================

-- profiles
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (id = (select auth.uid()));

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- bar_questions
drop policy if exists "bar_questions_select_shared_or_own" on public.bar_questions;
create policy "bar_questions_select_shared_or_own"
  on public.bar_questions
  for select
  to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));

-- essay_submissions
drop policy if exists "essay_submissions_select_own" on public.essay_submissions;
create policy "essay_submissions_select_own"
  on public.essay_submissions
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "essay_submissions_update_own" on public.essay_submissions;
create policy "essay_submissions_update_own"
  on public.essay_submissions
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "essay_submissions_delete_own" on public.essay_submissions;
create policy "essay_submissions_delete_own"
  on public.essay_submissions
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- study_packs
drop policy if exists "study_packs_select_own" on public.study_packs;
create policy "study_packs_select_own"
  on public.study_packs
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "study_packs_update_own" on public.study_packs;
create policy "study_packs_update_own"
  on public.study_packs
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "study_packs_delete_own" on public.study_packs;
create policy "study_packs_delete_own"
  on public.study_packs
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- exam_sessions
drop policy if exists "exam_sessions_select_own" on public.exam_sessions;
create policy "exam_sessions_select_own"
  on public.exam_sessions
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "exam_sessions_update_own_in_progress" on public.exam_sessions;
create policy "exam_sessions_update_own_in_progress"
  on public.exam_sessions
  for update
  to authenticated
  using (user_id = (select auth.uid()) and status = 'IN_PROGRESS')
  with check (user_id = (select auth.uid()) and status = 'IN_PROGRESS');

drop policy if exists "exam_sessions_delete_own" on public.exam_sessions;
create policy "exam_sessions_delete_own"
  on public.exam_sessions
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- usage_ledger
drop policy if exists "usage_ledger_select_own" on public.usage_ledger;
create policy "usage_ledger_select_own"
  on public.usage_ledger
  for select
  to authenticated
  using (user_id = (select auth.uid()));
