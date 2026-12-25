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
  -- Students may write this column directly, so its size is capped here. 6 questions x the 256,000 byte
  -- request limit (LIMITS.bodyBytes in src/lib/contracts/api.ts), plus room for jsonb overhead.
  drafts jsonb not null default '{}'::jsonb
    constraint exam_sessions_drafts_size_check check (pg_column_size(drafts) <= 1600000),
  total_time_seconds int not null check (total_time_seconds >= 0),
  remaining_seconds int not null check (remaining_seconds >= 0),
  status text not null default 'IN_PROGRESS' check (status in ('IN_PROGRESS', 'SUBMITTED')),
  report jsonb null,
  submitted_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exam_sessions_clock_check check (remaining_seconds <= total_time_seconds)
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
  -- Students may write this column directly, so its size is capped here. updateStudyPackRequestSchema allows
  -- 50 + 50 + 100 ids of 80 characters, at most 3 bytes each: about 50,000 bytes with jsonb overhead.
  progress jsonb not null default '{"masteredDoctrineIds":[],"flashcardRatings":{},"completedQuestionIds":[]}'::jsonb
    constraint study_packs_progress_size_check check (pg_column_size(progress) <= 60000),
  source text not null default 'ai' check (source in ('ai', 'local_demo')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.usage_ledger (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  -- 'blank_essay' and 'session' cost no AI call. They are counted only so one account cannot fill the database.
  kind text not null check (kind in ('grade', 'question', 'study_pack', 'blank_essay', 'session')),
  used int not null default 0 check (used >= 0),
  refunded int not null default 0 check (refunded >= 0),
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

-- "You can delete a single essay" must also hold for the copy kept in the session it was written in.
-- A trigger covers the API and a direct PostgREST delete alike, in the same transaction, and works on submitted
-- sessions, which students cannot edit. Writing that is not this essay is kept: a draft linked to another attempt,
-- or newer unlinked text in a session that is still open.
create or replace function public.blank_deleted_essay_draft()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.session_id is null then
    return null;
  end if;

  update public.exam_sessions as s
     set drafts = jsonb_set(
           s.drafts,
           array[old.question_id],
           ((s.drafts -> old.question_id) - 'attemptId')
             || '{"answer":"","scratchpad":"","highlights":[]}'::jsonb
         )
   where s.id = old.session_id
     and s.user_id = old.user_id
     and jsonb_typeof(s.drafts -> old.question_id) = 'object'
     and (
       s.drafts -> old.question_id ->> 'attemptId' = old.id::text
       or (
         s.drafts -> old.question_id ->> 'attemptId' is null
         and (
           s.status = 'SUBMITTED'
           or strpos(old.answer, coalesce(s.drafts -> old.question_id ->> 'answer', '')) > 0
         )
       )
     );
  return null;
end;
$$;

drop trigger if exists essay_submissions_blank_draft on public.essay_submissions;
create trigger essay_submissions_blank_draft
  after delete on public.essay_submissions
  for each row
  execute function public.blank_deleted_essay_draft();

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
  if p_kind not in ('grade', 'question', 'study_pack', 'blank_essay', 'session') then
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

-- Gives back one unit of the daily quota after a failure. Two limits keep a caller who can cause failures from getting
-- free AI calls: the per-minute count is never given back, and a user gets at most 12 refunds per Manila day across all
-- kinds. 12 is two full 6-question Mini Mocks. After that a failed call costs quota like any other, so metered AI
-- requests per day can never exceed the plan's limits plus 12.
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
  c_max_refunds_per_day constant int := 12;
  v_now timestamptz := coalesce(p_now, now());
  v_today date := (v_now at time zone 'Asia/Manila')::date;
  v_refunded int;
begin
  if p_kind not in ('grade', 'question', 'study_pack') then
    raise exception 'Invalid usage kind: %', p_kind using errcode = '22023';
  end if;

  -- Lock the user's rows for the day, in a fixed order, so parallel refunds cannot pass the cap together.
  perform 1
     from public.usage_ledger as ul
    where ul.user_id = p_user_id
      and ul.usage_date = v_today
    order by ul.kind
      for update;

  select coalesce(sum(ul.refunded), 0)
    into v_refunded
    from public.usage_ledger as ul
   where ul.user_id = p_user_id
     and ul.usage_date = v_today;

  if v_refunded >= c_max_refunds_per_day then
    return;
  end if;

  update public.usage_ledger
     set used = used - 1,
         refunded = refunded + 1,
         updated_at = v_now
   where user_id = p_user_id
     and usage_date = v_today
     and kind = p_kind
     and used > 0;
end;
$$;

-- An event is recorded only with a final result ('applied' or 'already_paid'). 'unknown' and 'mismatch' leave no row, so
-- the same event works when PayMongo sends it again after the checkout row has been repaired.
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
  v_checkout public.billing_checkouts%rowtype;
begin
  -- The row lock makes two deliveries of one event run one after the other.
  select bc.*
    into v_checkout
    from public.billing_checkouts as bc
   where bc.checkout_session_id = p_checkout_session_id
     for update;

  if exists (select 1 from public.billing_events as be where be.event_id = p_event_id) then
    return 'duplicate';
  end if;

  if v_checkout.checkout_session_id is null then
    return 'unknown';
  end if;

  if v_checkout.status <> 'paid' and v_checkout.amount_centavos is distinct from p_amount_centavos then
    return 'mismatch';
  end if;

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
  );

  if v_checkout.status = 'paid' then
    return 'already_paid';
  end if;

  update public.billing_checkouts
     set status = 'paid',
         paid_at = v_now
   where checkout_session_id = p_checkout_session_id;

  if v_checkout.user_id is null then
    raise warning 'Checkout % was paid after its account was deleted. Nobody was credited.', p_checkout_session_id;
  else
    insert into public.profiles as p (id, plan_tier, plan_expires_at)
    values (v_checkout.user_id, 'pro', v_now + make_interval(days => v_checkout.access_days))
    on conflict (id) do update
       set plan_tier = 'pro',
           plan_expires_at = case
             -- A manual grant without an end date stays without one.
             when p.plan_tier = 'pro' and p.plan_expires_at is null then null
             else greatest(v_now, coalesce(p.plan_expires_at, v_now))
                  + make_interval(days => v_checkout.access_days)
           end,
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

-- Saves session drafts atomically. Locks the session row, then merges only question ids that belong
-- to the session. Each stored draft carries an optional server-assigned `rev`. A request with
-- baseRev equal to the stored rev (or with no baseRev, for older clients and final submit) writes
-- the draft with rev + 1; identical content is a no-op; a stale baseRev with different content is
-- reported in conflicts and leaves the stored copy untouched. baseRev is never stored.
create or replace function public.save_session_drafts(
  p_user_id uuid,
  p_session_id uuid,
  p_drafts jsonb,
  p_remaining_seconds int default null,
  p_submit boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
  v_session public.exam_sessions%rowtype;
  v_drafts jsonb;
  v_conflicts jsonb := '[]'::jsonb;
  v_question jsonb;
  v_key text;
  v_incoming jsonb;
  v_cur jsonb;
  v_cur_rev int;
  v_base_rev int;
  v_content jsonb;
  v_cur_content jsonb;
  v_new jsonb;
  v_remaining int;
begin
  if v_uid is not null and v_uid <> p_user_id then
    return jsonb_build_object('found', false, 'submitted', false, 'conflicts', '[]'::jsonb);
  end if;

  select s.*
    into v_session
    from public.exam_sessions as s
   where s.id = p_session_id
     and s.user_id = p_user_id
     and (p_submit or s.status = 'IN_PROGRESS')
     for update;

  if not found then
    -- The row may exist but be SUBMITTED, which the lock query excludes unless p_submit is true.
    -- A plain select sees it under the SELECT policy so the caller can report "already submitted".
    select s.status
      into v_status
      from public.exam_sessions as s
     where s.id = p_session_id
       and s.user_id = p_user_id;
    if v_status = 'SUBMITTED' then
      return jsonb_build_object('found', true, 'submitted', true, 'conflicts', '[]'::jsonb);
    end if;
    return jsonb_build_object('found', false, 'submitted', false, 'conflicts', '[]'::jsonb);
  end if;

  v_drafts := case
    when jsonb_typeof(v_session.drafts) = 'object' then v_session.drafts
    else '{}'::jsonb
  end;
  v_remaining := v_session.remaining_seconds;
  if p_remaining_seconds is not null then
    v_remaining := least(p_remaining_seconds, v_session.total_time_seconds);
  end if;

  if p_drafts is not null and jsonb_typeof(p_drafts) = 'object'
     and jsonb_typeof(v_session.questions) = 'array' then
    for v_question in
      select q.value from jsonb_array_elements(v_session.questions) as q(value)
    loop
      v_key := v_question ->> 'id';
      continue when v_key is null or not (p_drafts ? v_key);
      v_incoming := p_drafts -> v_key;
      continue when jsonb_typeof(v_incoming) <> 'object';

      v_cur := v_drafts -> v_key;
      v_cur_rev := case
        when jsonb_typeof(v_cur) = 'object' and jsonb_typeof(v_cur -> 'rev') = 'number'
          then (v_cur ->> 'rev')::int
        else 0
      end;
      v_content := jsonb_build_object(
        'answer', coalesce(v_incoming -> 'answer', '""'::jsonb),
        'scratchpad', coalesce(v_incoming -> 'scratchpad', '""'::jsonb),
        'highlights', coalesce(v_incoming -> 'highlights', '[]'::jsonb),
        'flagged', coalesce(v_incoming -> 'flagged', 'false'::jsonb),
        'attemptId', coalesce(v_incoming -> 'attemptId', 'null'::jsonb)
      );
      v_cur_content := jsonb_build_object(
        'answer', coalesce(v_cur -> 'answer', '""'::jsonb),
        'scratchpad', coalesce(v_cur -> 'scratchpad', '""'::jsonb),
        'highlights', coalesce(v_cur -> 'highlights', '[]'::jsonb),
        'flagged', coalesce(v_cur -> 'flagged', 'false'::jsonb),
        'attemptId', coalesce(v_cur -> 'attemptId', 'null'::jsonb)
      );

      -- Identical content is a quiet no-op: no rev bump and no conflict, even for an old client.
      if jsonb_typeof(v_cur) = 'object' and v_content = v_cur_content then
        continue;
      end if;

      if v_incoming ? 'baseRev' and jsonb_typeof(v_incoming -> 'baseRev') <> 'null' then
        v_base_rev := (v_incoming ->> 'baseRev')::int;
        if v_base_rev <> v_cur_rev then
          v_conflicts := v_conflicts || jsonb_build_array(v_key);
          continue;
        end if;
      end if;

      v_new := (v_incoming - 'baseRev') || jsonb_build_object(
        'questionId', coalesce(v_incoming -> 'questionId', to_jsonb(v_key)),
        'rev', v_cur_rev + 1
      );
      v_drafts := jsonb_set(v_drafts, array[v_key], v_new, true);
    end loop;
  end if;

  update public.exam_sessions as s
     set drafts = v_drafts,
         remaining_seconds = v_remaining,
         updated_at = now()
   where s.id = p_session_id
     and s.user_id = p_user_id
     and (p_submit or s.status = 'IN_PROGRESS');

  return jsonb_build_object(
    'found', true,
    'submitted', v_session.status = 'SUBMITTED',
    'conflicts', v_conflicts
  );
end;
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

revoke all on function public.blank_deleted_essay_draft() from public, anon, authenticated;
grant execute on function public.blank_deleted_essay_draft() to service_role;

revoke all on function public.consume_usage(uuid, text, int, int, timestamptz) from public, anon, authenticated;
grant execute on function public.consume_usage(uuid, text, int, int, timestamptz) to service_role;

revoke all on function public.refund_usage(uuid, text, timestamptz) from public, anon, authenticated;
grant execute on function public.refund_usage(uuid, text, timestamptz) to service_role;

revoke all on function public.apply_checkout_payment(text, text, text, int, boolean) from public, anon, authenticated;
grant execute on function public.apply_checkout_payment(text, text, text, int, boolean) to service_role;

revoke all on function public.match_bar_questions(vector(768), text, int) from public, anon;
grant execute on function public.match_bar_questions(vector(768), text, int) to authenticated, service_role;

revoke all on function public.save_session_drafts(uuid, uuid, jsonb, int, boolean) from public, anon, authenticated;
grant execute on function public.save_session_drafts(uuid, uuid, jsonb, int, boolean) to authenticated, service_role;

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
