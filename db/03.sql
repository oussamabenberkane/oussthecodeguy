-- Uploaded images for the content editor (served by /api/media/[id]).
create table if not exists public.cms_media_files (
  id uuid primary key default gen_random_uuid(),
  filename text not null,
  mime_type text not null,
  size integer not null,
  bytes bytea not null,
  created_at timestamptz not null default now()
);
