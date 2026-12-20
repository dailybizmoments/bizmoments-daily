-- Tambahan untuk pekerja video (tahap 2). Jalankan setelah pekerjaan.sql. Aman dijalankan berulang.
alter table public.pekerjaan add column if not exists usulan jsonb;
alter table public.pekerjaan add column if not exists diproses_pada timestamptz;
