const wajib = n => { const v = process.env[n]; if (!v) { console.error(`Environment variable ${n} wajib diisi (lihat .env.example).`); process.exit(1); } return v; };
export const cfg = {
  url: process.env.SUPABASE_URL || "https://gkfgxrsuaeacuramiiyp.supabase.co",
  kunci: process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_L0N2t2O0VwBMvoOs3aJ1jg_6Rrni2JP", // publik; BUKAN service_role
  email: wajib("WORKER_EMAIL"), password: wajib("WORKER_PASSWORD"),
  anthropic: wajib("ANTHROPIC_API_KEY"),
  model: process.env.CLAUDE_MODEL || "claude-sonnet-5-5",
  dir: process.env.WORKER_DATA || "./data",
  maksMenit: Number(process.env.WORKER_MAKS_MENIT || 180),
  whisper: process.env.WHISPER_MODEL || "small",
  jeda: Number(process.env.WORKER_POLL_DETIK || 10) * 1000,
};
