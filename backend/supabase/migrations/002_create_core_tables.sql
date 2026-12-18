-- Run this in Supabase Dashboard -> SQL Editor (after 001_create_notes.sql)
-- Migrates users, refresh_tokens, otp_codes, usage_events, and feedback_submissions
-- from ephemeral local SQLite to persistent Supabase PostgreSQL.

create table if not exists public.users (
  id text primary key,
  email text not null unique,
  display_name text not null,
  avatar_url text,
  provider text not null default 'otp',
  role text not null default 'user',
  plan text not null default 'free',
  created_at bigint not null
);

create table if not exists public.refresh_tokens (
  id text primary key,
  user_id text not null references public.users(id) on delete cascade,
  token_hash text not null unique,
  expires_at bigint not null,
  revoked_at bigint,
  created_at bigint not null
);
create index if not exists idx_refresh_tokens_user_id on public.refresh_tokens(user_id);

create table if not exists public.otp_codes (
  email text primary key,
  code_hash text not null,
  expires_at bigint not null,
  attempts integer not null default 0,
  last_requested_at bigint not null
);

create table if not exists public.usage_events (
  id text primary key,
  user_id text not null,
  feature text not null,
  model text not null,
  prompt_version text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cost_usd double precision not null default 0,
  latency_ms integer not null default 0,
  cached integer not null default 0,
  fallback_used integer not null default 0,
  injection_flagged integer not null default 0,
  created_at bigint not null
);
create index if not exists idx_usage_events_user_created on public.usage_events(user_id, created_at desc);

create table if not exists public.feedback_submissions (
  id text primary key,
  user_id text not null,
  tab_type text not null,
  request_type text not null,
  message text not null,
  attachment_name text,
  created_at bigint not null
);
create index if not exists idx_feedback_user_id on public.feedback_submissions(user_id);

alter table public.users enable row level security;
alter table public.refresh_tokens enable row level security;
alter table public.otp_codes enable row level security;
alter table public.usage_events enable row level security;
alter table public.feedback_submissions enable row level security;
