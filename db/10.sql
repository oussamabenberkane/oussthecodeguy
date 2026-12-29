-- Ask Ouss: whether a visitor found an answer helpful.
-- Idempotent and additive. Apply with: node --env-file=.env.local scripts/apply-admin-migration.mjs
-- Run it before deploying the code that reads the table.
create table if not exists chat_ratings (
  chat_id bigint primary key references chat_logs(id) on delete cascade,
  helpful boolean not null,
  created_at timestamptz not null default now()
);
