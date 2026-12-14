// Nilai ini publik (aman di browser). Kunci service_role JANGAN dipakai di sini.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// Tanpa env Supabase, aplikasi berjalan dalam mode demo (data contoh, kunci akses).
export const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_KEY);
