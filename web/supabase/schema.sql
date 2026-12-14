-- Studio Klip — skema database Supabase.
-- Jalankan sekali di Supabase: SQL Editor -> New query -> tempel semua -> Run.
-- Aman dijalankan ulang (memakai IF NOT EXISTS / OR REPLACE / DROP POLICY IF EXISTS).

-- 1. Tabel ---------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text,
  kredit     integer not null default 0 check (kredit >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  judul         text not null default 'Tanpa judul' check (char_length(judul) <= 200),
  sumber        text not null default 'Transkrip',
  durasi_menit  integer check (durasi_menit is null or durasi_menit >= 0),
  jumlah_klip   integer not null default 0 check (jumlah_klip >= 0),
  status        text not null default 'Menunggu'
                check (status in ('Menunggu', 'Diproses', 'Siap ditinjau', 'Selesai')),
  hasil         text check (hasil is null or char_length(hasil) <= 100000),
  created_at    timestamptz not null default now()
);
create index if not exists projects_user_created_idx on public.projects (user_id, created_at desc);

create table if not exists public.credit_ledger (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  keterangan text not null,
  jumlah     integer not null,            -- positif = tambah, negatif = pakai
  created_at timestamptz not null default now()
);
create index if not exists credit_ledger_user_created_idx on public.credit_ledger (user_id, created_at desc);

-- 2. Row Level Security: tiap pengguna hanya melihat datanya sendiri ------
alter table public.profiles      enable row level security;
alter table public.projects      enable row level security;
alter table public.credit_ledger enable row level security;

drop policy if exists "profil sendiri (baca)" on public.profiles;
create policy "profil sendiri (baca)" on public.profiles
  for select to authenticated using (id = auth.uid());
-- Sengaja TIDAK ada policy insert/update/delete di profiles dan credit_ledger:
-- saldo hanya bisa berubah lewat fungsi server di bawah, bukan dari browser.

drop policy if exists "ledger sendiri (baca)" on public.credit_ledger;
create policy "ledger sendiri (baca)" on public.credit_ledger
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "proyek sendiri (baca)" on public.projects;
create policy "proyek sendiri (baca)" on public.projects
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "proyek sendiri (tambah)" on public.projects;
create policy "proyek sendiri (tambah)" on public.projects
  for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "proyek sendiri (ubah)" on public.projects;
create policy "proyek sendiri (ubah)" on public.projects
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "proyek sendiri (hapus)" on public.projects;
create policy "proyek sendiri (hapus)" on public.projects
  for delete to authenticated using (user_id = auth.uid());

-- 3. Pengguna baru otomatis dapat profil + kredit awal -------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, kredit) values (new.id, new.email, 10);
  insert into public.credit_ledger (user_id, keterangan, jumlah) values (new.id, 'Kredit awal', 10);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

-- 4. Pemakaian kredit (satu-satunya jalan mengurangi saldo dari aplikasi) --
create or replace function public.pakai_kredit(p_jumlah integer, p_ket text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_jumlah is null or p_jumlah <= 0 then return false; end if;
  update public.profiles set kredit = kredit - p_jumlah where id = auth.uid() and kredit >= p_jumlah;
  if not found then return false; end if;
  insert into public.credit_ledger (user_id, keterangan, jumlah) values (auth.uid(), left(p_ket, 200), -p_jumlah);
  return true;
end $$;

revoke all on function public.pakai_kredit(integer, text) from public, anon;
grant execute on function public.pakai_kredit(integer, text) to authenticated;
-- Menambah kredit (pembelian) nanti dilakukan dari server dengan service role, bukan dari browser.
