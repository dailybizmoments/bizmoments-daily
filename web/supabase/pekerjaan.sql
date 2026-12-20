-- Antrian pekerjaan klip (tahap 1). Jalankan di Supabase SQL Editor. Aman dijalankan berulang.
-- Tiap pengguna hanya bisa melihat dan mengubah pekerjaannya sendiri (RLS).
create table if not exists public.pekerjaan (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nama text not null check (char_length(nama) between 1 and 120),
  sumber text not null check (char_length(sumber) between 1 and 2000),
  aturan text check (char_length(aturan) <= 4000),
  jumlah smallint not null default 4 check (jumlah between 1 and 20),
  tahap smallint not null default 0 check (tahap between 0 and 4),
  status text not null default 'berjalan' check (status in ('berjalan','menunggu','jeda','batal','gagal','selesai')),
  dibuat timestamptz not null default now(),
  diubah timestamptz not null default now()
);
create index if not exists pekerjaan_user_idx on public.pekerjaan (user_id, dibuat desc);

create table if not exists public.pekerjaan_log (
  id bigint generated always as identity primary key,
  pekerjaan_id uuid not null references public.pekerjaan(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  waktu timestamptz not null default now(),
  teks text not null check (char_length(teks) between 1 and 500)
);
create index if not exists pekerjaan_log_idx on public.pekerjaan_log (pekerjaan_id, waktu);

alter table public.pekerjaan enable row level security;
alter table public.pekerjaan_log enable row level security;

drop policy if exists "pekerjaan sendiri (baca)" on public.pekerjaan;
create policy "pekerjaan sendiri (baca)" on public.pekerjaan for select to authenticated using (user_id = auth.uid());
drop policy if exists "pekerjaan sendiri (tambah)" on public.pekerjaan;
create policy "pekerjaan sendiri (tambah)" on public.pekerjaan for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "pekerjaan sendiri (ubah)" on public.pekerjaan;
create policy "pekerjaan sendiri (ubah)" on public.pekerjaan for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "pekerjaan sendiri (hapus)" on public.pekerjaan;
create policy "pekerjaan sendiri (hapus)" on public.pekerjaan for delete to authenticated using (user_id = auth.uid());

drop policy if exists "log sendiri (baca)" on public.pekerjaan_log;
create policy "log sendiri (baca)" on public.pekerjaan_log for select to authenticated using (user_id = auth.uid());
drop policy if exists "log sendiri (tambah)" on public.pekerjaan_log;
create policy "log sendiri (tambah)" on public.pekerjaan_log for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.pekerjaan p where p.id = pekerjaan_id and p.user_id = auth.uid()));
