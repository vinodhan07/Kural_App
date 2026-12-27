-- Run in Supabase Dashboard -> SQL Editor BEFORE deploying the backend that uses it.
-- updated_at is a device clock, so an edit made offline can be older than another
-- device's last sync and never be delivered. server_updated_at records when the
-- server stored the change, and is what incremental sync filters on.

alter table public.notes add column if not exists server_updated_at bigint;

update public.notes
  set server_updated_at = greatest(updated_at, coalesce(deleted_at, 0))
  where server_updated_at is null;

create or replace function public.set_notes_server_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.server_updated_at := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
  return new;
end;
$$;

drop trigger if exists trg_notes_server_updated_at on public.notes;
create trigger trg_notes_server_updated_at
  before insert or update on public.notes
  for each row execute function public.set_notes_server_updated_at();

alter table public.notes alter column server_updated_at set not null;

create index if not exists idx_notes_user_server_updated
  on public.notes (user_id, server_updated_at, id);
