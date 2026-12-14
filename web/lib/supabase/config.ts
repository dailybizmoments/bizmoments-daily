// Alamat proyek dan kunci *publishable* Supabase bersifat publik (aman di browser; data dijaga RLS).
// Env var tetap diutamakan jika diisi. JANGAN pernah menaruh kunci secret/service_role di sini.
const DEFAULT_URL = "https://gkfgxrsuaeacuramiiyp.supabase.co";
const DEFAULT_KEY = "sb_publishable_L0N2t2O0VwBMvoOs3aJ1jg_6Rrni2JP";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_URL;
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || DEFAULT_KEY;

// NEXT_PUBLIC_DEMO_MODE=1 mematikan login (data contoh) — hanya untuk pengembangan lokal.
export const hasSupabase = process.env.NEXT_PUBLIC_DEMO_MODE !== "1" && Boolean(SUPABASE_URL && SUPABASE_KEY);
