create extension if not exists pgcrypto;

create table if not exists public.cms_entries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('page','project','experience','education','skill','link','setting','document')),
  slug text,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  featured boolean not null default false,
  sort_order integer not null default 0,
  data jsonb not null default '{}'::jsonb,
  source_key text unique,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cms_entries_kind_status_idx on public.cms_entries(kind,status,sort_order);
create index if not exists cms_entries_slug_idx on public.cms_entries(slug);

create table if not exists public.cms_translations (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.cms_entries(id) on delete cascade,
  locale text not null check (locale in ('en','fr','ar')),
  data jsonb not null default '{}'::jsonb,
  source_updated_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(entry_id, locale)
);

create table if not exists public.cms_revisions (
  id uuid primary key default gen_random_uuid(), entry_id uuid not null references public.cms_entries(id) on delete cascade,
  data jsonb not null, status text not null, created_at timestamptz not null default now(), created_by text
);
create table if not exists public.cms_redirects (
  id uuid primary key default gen_random_uuid(), old_path text unique not null, new_path text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.cms_media (
  id uuid primary key default gen_random_uuid(), path text unique not null, url text not null, filename text not null,
  mime_type text, size bigint, alt_text jsonb not null default '{}'::jsonb, focal_point jsonb,
  usage_count integer not null default 0, created_at timestamptz not null default now()
);
alter table public.cms_entries enable row level security;
alter table public.cms_translations enable row level security;
alter table public.cms_revisions enable row level security;
alter table public.cms_redirects enable row level security;
alter table public.cms_media enable row level security;

create or replace function public.cms_touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists cms_entries_touch on public.cms_entries;
create trigger cms_entries_touch before update on public.cms_entries for each row execute function public.cms_touch_updated_at();
drop trigger if exists cms_translations_touch on public.cms_translations;
create trigger cms_translations_touch before update on public.cms_translations for each row execute function public.cms_touch_updated_at();

insert into storage.buckets (id,name,public) values ('portfolio-media','portfolio-media',false) on conflict (id) do nothing;

-- Keep the previous publication available while a new draft is edited.
alter table public.cms_entries add column if not exists published_data jsonb;
create or replace function public.cms_record_publication() returns trigger language plpgsql as $$
begin
  if new.status = 'published' then
    new.published_data := new.data;
    new.published_at := now();
    insert into public.cms_revisions(entry_id,data,status,created_by)
    values(new.id,new.data,new.status,'admin');
  end if;
  return new;
end $$;
drop trigger if exists cms_publish on public.cms_entries;
create trigger cms_publish before update of status on public.cms_entries
for each row execute function public.cms_record_publication();
