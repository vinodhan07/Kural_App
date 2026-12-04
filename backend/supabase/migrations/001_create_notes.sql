-- Run this once in your Supabase Dashboard -> SQL Editor
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  client_id text,
  text text not null,
  summary text,
  mode text not null default 'quick_clean',
  category text not null default 'Personal',
  duration_ms integer not null default 0,
  expansions_applied integer not null default 0,
  action_items jsonb not null default '[]'::jsonb,
  key_points jsonb not null default '[]'::jsonb,
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint
);

create index if not exists idx_notes_user_updated
  on public.notes (user_id, updated_at desc);

create unique index if not exists idx_notes_user_client
  on public.notes (user_id, client_id)
  where client_id is not null;

alter table public.notes enable row level security;
