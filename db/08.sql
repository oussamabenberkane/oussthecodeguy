-- Ask Ouss: keep the owner's own questions, marked, so he can read and flag them.
-- Idempotent and additive. Apply with: node --env-file=.env.local scripts/apply-admin-migration.mjs
-- Run it before deploying the code that writes the column.
alter table chat_logs add column if not exists owner boolean not null default false;
