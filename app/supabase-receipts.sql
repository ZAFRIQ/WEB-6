-- Zafriq app: private storage for receipt photos.
-- Run once in Supabase: SQL Editor -> New query -> paste all of this -> Run.
-- Makes a private "receipts" folder. Each signed-in person can only add,
-- see and delete photos inside their own sub-folder. Nothing is public.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

drop policy if exists "receipts: own read"   on storage.objects;
drop policy if exists "receipts: own add"    on storage.objects;
drop policy if exists "receipts: own change" on storage.objects;
drop policy if exists "receipts: own delete" on storage.objects;

create policy "receipts: own read" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "receipts: own add" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "receipts: own change" on storage.objects for update to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "receipts: own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = auth.uid()::text);
