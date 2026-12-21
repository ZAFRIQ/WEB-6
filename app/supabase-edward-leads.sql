-- Zafriq app: Edward's leads in the app.
-- Run once, after supabase-setup.sql, in the same Supabase project Edward uses:
-- SQL Editor -> New query -> paste all of this -> Run.
--
-- Edward's Telegram alerts and buttons already keep each lead in lead_status.
-- This lets the app's signed-in owner read those leads and mark them
-- (booked, no answer, denied, call back). Nobody else can: the public key
-- alone sees nothing, and only logins listed in app_owners get in.
-- Nothing here changes how Edward or his Telegram alerts work.

-- 1. Two extra details per lead: the booked site-visit time and your note.
alter table public.lead_status
  add column if not exists appointment_at timestamptz,
  add column if not exists app_note       text,
  add column if not exists app_updated_at timestamptz,
  add column if not exists archived_at    timestamptz;   -- archived leads stay saved but leave the Leads page

-- 2. Who may open Edward's leads in the app.
create table if not exists public.app_owners (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.app_owners enable row level security;   -- no policies: the app can't read or change this list
revoke all on public.app_owners from anon, authenticated;

-- Adds the project's one login (yours). If the project ever has more than
-- one login, add yours instead with:
--   insert into public.app_owners (user_id) select id from auth.users where lower(email) = lower('you@example.com') on conflict do nothing;
insert into public.app_owners (user_id)
  select id from auth.users where (select count(*) from auth.users) = 1
  on conflict do nothing;

create or replace function public.is_app_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_owners where user_id = auth.uid());
$$;
revoke all on function public.is_app_owner() from public, anon;
grant execute on function public.is_app_owner() to authenticated;

-- 3. The owner can read every lead and change only the call outcome fields.
alter table public.lead_status enable row level security;
drop policy if exists "app owner: read leads"   on public.lead_status;
drop policy if exists "app owner: update leads" on public.lead_status;
create policy "app owner: read leads"   on public.lead_status for select to authenticated using (public.is_app_owner());
create policy "app owner: update leads" on public.lead_status for update to authenticated using (public.is_app_owner()) with check (public.is_app_owner());

revoke all on public.lead_status from anon;
grant select on public.lead_status to authenticated;
grant update (handled_status, handled_at, attempts, callback_at, appointment_at, app_note, app_updated_at)
  on public.lead_status to authenticated;
