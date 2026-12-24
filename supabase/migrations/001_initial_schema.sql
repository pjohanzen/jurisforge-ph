create extension if not exists vector;

create table if not exists questions (
  id uuid primary key default gen_random_uuid(), subject text not null, topic text not null,
  year_level text not null default 'BAR', fact_pattern text not null, question_prompt text not null,
  suggested_answer text not null, controlling_doctrines jsonb not null default '[]',
  material_facts jsonb not null default '[]', time_limit_seconds int not null default 720,
  created_at timestamptz default now()
);
create table if not exists exam_attempts (
  id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade,
  question_id uuid references questions(id) on delete cascade, student_answer text not null,
  highlights_json jsonb default '[]', time_spent_seconds int not null default 0, total_score numeric(4,2),
  alac_breakdown jsonb, revision_number int not null default 1, parent_attempt_id uuid references exam_attempts(id),
  created_at timestamptz default now()
);
create table if not exists legal_codals (
  id uuid primary key default gen_random_uuid(), code_name text not null, article_number text not null,
  content text not null, status text not null default 'ACTIVE', embedding vector(768)
);
alter table questions enable row level security;
alter table exam_attempts enable row level security;
create policy "questions are readable" on questions for select using (true);
