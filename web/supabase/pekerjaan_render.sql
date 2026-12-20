-- Tahap 3: hasil render + penyimpanan klip (privat). Aman dijalankan berulang.
alter table public.pekerjaan add column if not exists hasil jsonb;

insert into storage.buckets (id, name, public, file_size_limit)
values ('klip', 'klip', false, 52428800)
on conflict (id) do nothing;

-- Setiap pengguna hanya boleh mengakses folder bernama user-id miliknya: <user_id>/<job_id>/klip-N.mp4
drop policy if exists "klip baca milik sendiri" on storage.objects;
create policy "klip baca milik sendiri" on storage.objects for select to authenticated
  using (bucket_id = 'klip' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "klip unggah milik sendiri" on storage.objects;
create policy "klip unggah milik sendiri" on storage.objects for insert to authenticated
  with check (bucket_id = 'klip' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "klip ubah milik sendiri" on storage.objects;
create policy "klip ubah milik sendiri" on storage.objects for update to authenticated
  using (bucket_id = 'klip' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "klip hapus milik sendiri" on storage.objects;
create policy "klip hapus milik sendiri" on storage.objects for delete to authenticated
  using (bucket_id = 'klip' and (storage.foldername(name))[1] = auth.uid()::text);
