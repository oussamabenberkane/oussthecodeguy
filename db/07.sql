-- Fitness module (/admin/fitness): the weekly programme, what was done, body weight,
-- jump and speed tests, games and the coach's reviews.
-- Idempotent and additive. Apply with: node --env-file=.env.local scripts/apply-admin-migration.mjs

-- One row. Lengths are in centimetres.
create table if not exists fit_settings (
  id boolean primary key default true check (id),
  goal text not null default 'jump' check (goal in ('jump','muscle','lean','balanced')),
  -- Fingertips above the floor, standing flat with one arm up.
  reach_cm numeric(4,1) check (reach_cm between 150 and 300),
  -- What to touch at the top of a jump. A rim is at 305.
  target_cm numeric(4,1) not null default 305 check (target_cm between 200 and 400),
  updated_at timestamptz not null default now()
);

-- The week as the owner edited it, 0 = Sunday. Without rows the built-in week for
-- the goal is used (src/lib/fitness.ts).
create table if not exists fit_plan (
  weekday smallint primary key check (weekday between 0 and 6),
  kind text not null check (kind in ('gym','court','game','mobility','rest')),
  title text not null,
  -- [{name, sets, reps, unit, muscle, weight, heavy, drill?}]
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- One row per day trained. `weekday` says which day of the programme it follows;
-- it is empty for drills done on their own.
create table if not exists fit_sessions (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  weekday smallint check (weekday between 0 and 6),
  kind text not null check (kind in ('gym','court','game','mobility','rest')),
  title text not null,
  seconds integer check (seconds >= 0),
  feel smallint check (feel between 1 and 5),
  note text,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  unique (day, weekday)
);
create index if not exists fit_sessions_day_idx on fit_sessions(day desc);

-- One line per exercise ticked in a session.
create table if not exists fit_sets (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references fit_sessions(id) on delete cascade,
  exercise text not null,
  muscle text not null,
  sets smallint not null check (sets between 1 and 20),
  reps smallint not null check (reps between 1 and 3600),
  unit text not null default 'reps' check (unit in ('reps','sec')),
  weight_kg numeric(5,1) check (weight_kg > 0),
  created_at timestamptz not null default now(),
  unique (session_id, exercise)
);

create table if not exists fit_weights (
  day date primary key,
  kg numeric(4,1) not null check (kg between 30 and 300)
);

create table if not exists fit_tests (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  kind text not null check (kind in ('vertical','approach','sprint','agility')),
  -- Centimetres for the jumps, seconds for the runs.
  value numeric(5,2) not null check (value > 0),
  created_at timestamptz not null default now()
);
create index if not exists fit_tests_day_idx on fit_tests(day);

create table if not exists fit_games (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  won boolean,
  points smallint not null default 0 check (points between 0 and 200),
  rebounds smallint not null default 0 check (rebounds between 0 and 99),
  assists smallint not null default 0 check (assists between 0 and 99),
  steals smallint not null default 0 check (steals between 0 and 99),
  blocks smallint not null default 0 check (blocks between 0 and 99),
  feel smallint check (feel between 1 and 5),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists fit_games_day_idx on fit_games(day desc);

-- {review, focus: [..], reason, days: [7 days of a proposed week]}
create table if not exists fit_reviews (
  id uuid primary key default gen_random_uuid(),
  review jsonb not null,
  created_at timestamptz not null default now()
);
