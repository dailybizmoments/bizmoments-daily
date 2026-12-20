// Tahap 3: potong klip, subtitle, render 9:16, cek mutu otomatis.
import { spawn } from "node:child_process";
import { stat, writeFile } from "node:fs/promises";
import path from "node:path";

// Catatan: subtitle SRT memakai kanvas 384x288 (diskalakan ke 1080x1920), jadi ukuran gaya di bawah dalam satuan itu.
const run = (cmd, args, cwd) => new Promise((res, rej) => {
  const p = spawn(cmd, args, { cwd, stdio: ["ignore", "pipe", "pipe"] });
  let out = "", err = ""; p.stdout.on("data", d => (out += d)); p.stderr.on("data", d => (err += d));
  p.on("error", e => rej(new Error(`${cmd} tidak bisa dijalankan: ${e.message}`)));
  p.on("close", k => (k === 0 ? res(out) : rej(new Error(`${cmd} gagal (kode ${k}): ${err.slice(-400)}`))));
});

const pad = (n, w = 2) => String(n).padStart(w, "0");
export function ts(detik) {
  const ms = Math.max(0, Math.round(detik * 1000));
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
}

// Bangun SRT untuk satu klip: segmen yang beririsan, waktu relatif terhadap awal klip,
// dipecah per ~maksKata kata supaya muat di layar vertikal.
export function bangunSrt(segmen, mulai, selesai, maksKata = 6) {
  const baris = [];
  for (const s of segmen) {
    if (s.end <= mulai || s.start >= selesai) continue;
    const a = Math.max(s.start, mulai), b = Math.min(s.end, selesai);
    const kata = String(s.text).trim().split(/\s+/).filter(Boolean);
    if (!kata.length || b - a < 0.05) continue;
    const n = Math.ceil(kata.length / maksKata), per = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const potong = kata.slice(Math.round(i * kata.length / n), Math.round((i + 1) * kata.length / n)).join(" ");
      if (potong) baris.push({ a: a + i * per - mulai, b: a + (i + 1) * per - mulai, t: potong });
    }
  }
  return baris.map((r, i) => `${i + 1}\n${ts(r.a)} --> ${ts(r.b)}\n${r.t}\n`).join("\n");
}

export async function cekMutu(file, { min = 15, maks = 60 } = {}) {
  const j = JSON.parse(await run("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", file]));
  const v = j.streams.find(s => s.codec_type === "video"), a = j.streams.find(s => s.codec_type === "audio");
  const durasi = Number(j.format.duration), ukuran = (await stat(file)).size;
  const masalah = [];
  if (!v) masalah.push("tidak ada video");
  else if (v.width !== 1080 || v.height !== 1920) masalah.push(`ukuran ${v.width}x${v.height}, harus 1080x1920`);
  if (!a) masalah.push("tidak ada audio");
  if (!(durasi >= min - 1 && durasi <= maks + 1)) masalah.push(`durasi ${durasi.toFixed(1)} dtk di luar ${min}-${maks} dtk`);
  if (ukuran < 20000) masalah.push("file terlalu kecil");
  return { ok: masalah.length === 0, durasi: Math.round(durasi * 10) / 10, ukuran, masalah };
}

// Render satu klip. cwd = folder pekerjaan supaya path filter subtitle sederhana (tanpa escape).
export async function renderKlip({ dir, sumber = "sumber.mp4", segmen, klip, font = "DejaVu Sans" }) {
  const srt = `klip-${klip.no}.srt`, keluar = `klip-${klip.no}.mp4`;
  const isi = bangunSrt(segmen, klip.mulai, klip.selesai);
  await writeFile(path.join(dir, srt), isi || "1\n00:00:00,000 --> 00:00:00,500\n \n");
  const gaya = `FontName=${font},FontSize=12,Bold=1,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=1.2,Shadow=0,Alignment=2,MarginV=45,MarginL=12,MarginR=12`;
  const vf = `crop='min(iw,ih*9/16)':ih,scale=1080:1920:flags=lanczos,setsar=1,subtitles=${srt}:force_style='${gaya}'`;
  await run("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-ss", String(klip.mulai), "-to", String(klip.selesai), "-i", sumber,
    "-vf", vf, "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", keluar], dir);
  const file = path.join(dir, keluar);
  return { file, nama: keluar, qa: await cekMutu(file) };
}
