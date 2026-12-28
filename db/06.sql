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

-- The project's address: /admin/projects/<slug>. It is made from the name when the
-- project is created and stays after a rename, so links to it keep working.
alter table work_projects add column if not exists slug text unique;

-- Accents are dropped, anything else that isn't a Latin letter or a figure becomes
-- a dash. 'time' and 'quotes' are pages of their own.
create or replace function work_project_slug(name text) returns text language plpgsql as $$
declare
  base text := regexp_replace(lower(normalize(name, NFD)), '[\u0300-\u036f]', '', 'g');
  candidate text;
  n integer := 1;
begin
  base := trim(both '-' from left(trim(both '-' from regexp_replace(base, '[^a-z0-9]+', '-', 'g')), 60));
  if base = '' then base := 'project'; end if;
  candidate := base;
  while candidate in ('time', 'quotes') or exists (select 1 from work_projects p where p.slug = candidate) loop
    n := n + 1;
    candidate := base || '-' || n;
  end loop;
  return candidate;
end $$;

create or replace function work_project_set_slug() returns trigger language plpgsql as $$
begin
  if new.slug is null then new.slug := work_project_slug(new.name); end if;
  return new;
end $$;
drop trigger if exists work_project_slug on work_projects;
create trigger work_project_slug before insert on work_projects
  for each row execute function work_project_set_slug();

-- Projects made before slugs existed, oldest first so it gets the plain one.
do $$
declare row record;
begin
  for row in select id, name from work_projects where slug is null order by created_at loop
    update work_projects set slug = work_project_slug(row.name) where id = row.id;
  end loop;
end $$;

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
-- Each project can have a timer of its own on, never two. There used to be one for
-- everything.
drop index if exists work_entries_one_timer;
create unique index if not exists work_entries_one_per_project on work_entries(project_id) where ended_at is null;

-- Finished pauses as [[from, to], …] in epoch seconds, so hours worked on two
-- projects at once can be counted once.
alter table work_entries add column if not exists pauses jsonb not null default '[]'::jsonb;

-- A task picked for today's list.
alter table work_tasks add column if not exists pinned_at timestamptz;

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
