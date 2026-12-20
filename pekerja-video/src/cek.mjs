// Pemeriksa persiapan: jalankan `npm run cek`. Tidak mengubah data apa pun.
import { spawnSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

const ok = (b, y, n) => { console.log(b ? "  OK     " + y : "  GAGAL  " + n); return b; };
const ada = (cmd, args) => { const r = spawnSync(cmd, args, { encoding: "utf8" }); return r.error ? null : (r.stdout + r.stderr); };
let semua = true; const cek = (...a) => { if (!ok(...a)) semua = false; };

console.log("Alat di komputer ini:");
cek(Boolean(ada("ffmpeg", ["-version"])), "ffmpeg", "ffmpeg belum terpasang");
cek(Boolean(ada("ffmpeg", ["-hide_banner", "-filters"])?.includes(" subtitles ")), "ffmpeg punya filter subtitle", "ffmpeg tanpa libass (subtitle tidak bisa dipasang)");
cek(Boolean(ada("yt-dlp", ["--version"])), "yt-dlp", "yt-dlp belum terpasang (pip install yt-dlp)");
cek(Boolean(ada("python3", ["-c", "import faster_whisper"]) !== null && spawnSync("python3", ["-c", "import faster_whisper"]).status === 0), "faster-whisper", "faster-whisper belum terpasang (pip install faster-whisper)");

console.log("Pengaturan (.env):");
const env = n => Boolean(process.env[n]);
cek(env("WORKER_EMAIL") && env("WORKER_PASSWORD"), "WORKER_EMAIL dan WORKER_PASSWORD terisi", "WORKER_EMAIL / WORKER_PASSWORD belum diisi");
cek(env("ANTHROPIC_API_KEY"), "ANTHROPIC_API_KEY terisi", "ANTHROPIC_API_KEY belum diisi");

if (env("WORKER_EMAIL") && env("WORKER_PASSWORD")) {
  console.log("Supabase:");
  const sb = createClient(process.env.SUPABASE_URL || "https://gkfgxrsuaeacuramiiyp.supabase.co", process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_L0N2t2O0VwBMvoOs3aJ1jg_6Rrni2JP", { auth: { persistSession: false } });
  const { error } = await sb.auth.signInWithPassword({ email: process.env.WORKER_EMAIL, password: process.env.WORKER_PASSWORD });
  cek(!error, "login akun Owner", "login gagal: " + error?.message);
  if (!error) {
    const t = await sb.from("pekerjaan").select("id,usulan,diproses_pada,hasil").limit(1);
    cek(!t.error, "tabel pekerjaan lengkap (usulan, diproses_pada, hasil)", "tabel/kolom belum ada: jalankan pekerjaan.sql, pekerjaan_worker.sql, pekerjaan_render.sql. " + (t.error?.message ?? ""));
    const l = await sb.from("pekerjaan_log").select("id").limit(1);
    cek(!l.error, "tabel pekerjaan_log", "tabel pekerjaan_log belum ada: " + l.error?.message);
    const u = await sb.auth.getUser(); const id = u.data.user?.id;
    const up = await sb.storage.from("klip").upload(`${id}/_cek.txt`, new Blob(["ok"]), { upsert: true, contentType: "text/plain" });
    cek(!up.error, "bisa mengunggah ke bucket klip", "bucket klip belum siap: jalankan pekerjaan_render.sql. " + (up.error?.message ?? ""));
    if (!up.error) await sb.storage.from("klip").remove([`${id}/_cek.txt`]);
  }
}
console.log(semua ? "\nSiap. Jalankan: npm start" : "\nAda yang belum siap (lihat GAGAL di atas).");
process.exit(semua ? 0 : 1);
