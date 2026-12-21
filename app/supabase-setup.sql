-- Zafriq app: database setup for phone and laptop sync.
-- Run once in Supabase: SQL Editor -> New query -> paste all of this -> Run.
-- Each signed-in person can only read and write their own copy.

create table if not exists public.zafriq_store (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.zafriq_store enable row level security;

drop policy if exists "own row: read"   on public.zafriq_store;
drop policy if exists "own row: insert" on public.zafriq_store;
drop policy if exists "own row: update" on public.zafriq_store;

create policy "own row: read"   on public.zafriq_store for select to authenticated using (auth.uid() = user_id);
create policy "own row: insert" on public.zafriq_store for insert to authenticated with check (auth.uid() = user_id);
create policy "own row: update" on public.zafriq_store for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

grant select, insert, update on public.zafriq_store to authenticated;
