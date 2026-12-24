-- Projects workspace: projects, milestones, tasks, tracked time and quotes (devis).
-- Idempotent and additive. Apply with: node --env-file=.env.local scripts/apply-admin-migration.mjs

create table if not exists work_projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'product' check (kind in ('product','job','study','client')),
  status text not null default 'active' check (status in ('active','paused','done')),
  goal text,
  client text,
  repo text,
  due_on date,
  weekly_minutes integer check (weekly_minutes > 0),
  notes text,
  links jsonb not null default '[]'::jsonb,
  -- Set when the project came from the portfolio, so it is only offered once.
  portfolio_slug text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists work_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references work_projects(id) on delete cascade,
  title text not null,
  due_on date,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists work_milestones_project_idx on work_milestones(project_id);

-- Open tasks are worked through in `position` order, lowest first.
create table if not exists work_tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references work_projects(id) on delete cascade,
  milestone_id uuid references work_milestones(id) on delete set null,
  title text not null,
  estimate_minutes integer check (estimate_minutes > 0),
  due_on date,
  position double precision not null default 0,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists work_tasks_project_idx on work_tasks(project_id, position);

-- One row per session. A session without `ended_at` is the timer that is on now.
-- `target_seconds` is set for a focus round, which never counts for more than that.
create table if not exists work_entries (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references work_projects(id) on delete cascade,
  task_id uuid references work_tasks(id) on delete set null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  paused_at timestamptz,
  paused_seconds integer not null default 0 check (paused_seconds >= 0),
  target_seconds integer check (target_seconds > 0),
  note text,
  created_at timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at)
);
create index if not exists work_entries_project_idx on work_entries(project_id, started_at desc);
create index if not exists work_entries_started_idx on work_entries(started_at desc);
create unique index if not exists work_entries_one_timer on work_entries((true)) where ended_at is null;

-- Seconds worked in a session, pauses left out.
create or replace function work_seconds(e work_entries) returns integer language sql stable as $$
  select greatest(0, least(
    coalesce(e.target_seconds, 2147483647),
    extract(epoch from coalesce(e.ended_at, e.paused_at, now()) - e.started_at) - e.paused_seconds
  ))::integer
$$;

create table if not exists work_quotes (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  project_id uuid references work_projects(id) on delete set null,
  status text not null default 'draft' check (status in ('draft','sent','accepted','declined')),
  lang text not null default 'fr' check (lang in ('fr','en')),
  client_name text not null,
  client_details text,
  currency text not null,
  tax_rate numeric(5,2) not null default 0 check (tax_rate between 0 and 100),
  deposit_percent integer not null default 0 check (deposit_percent between 0 and 100),
  issued_on date not null default current_date,
  valid_until date,
  -- {fr: {title, intro, terms}, en: {…}}
  texts jsonb not null default '{}'::jsonb,
  -- [{id, qty, unit, price, fr: {title, detail}, en: {title, detail}}]
  lines jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists work_quotes_project_idx on work_quotes(project_id);

-- Sounds for the timer. Served only to the signed-in owner, so never put them in public/.
create table if not exists work_sounds (
  name text primary key check (name in ('session-end')),
  file text not null,
  mime text not null,
  bytes bytea not null,
  updated_at timestamptz not null default now()
);

-- Deadlines and forgotten timers are raised as alerts too.
alter table alerts drop constraint if exists alerts_kind_check;
alter table alerts add constraint alerts_kind_check
  check (kind in ('campaign','watchlist','hot','message','work'));
