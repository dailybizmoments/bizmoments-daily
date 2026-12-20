// Pekerja video Studio Klip.
//  tahap 0: unduh -> transkrip -> usulan klip -> gerbang 1.
//  tahap 2: potong -> subtitle -> render 9:16 -> cek mutu -> unggah -> gerbang 2.
// Login sebagai akun Owner (kunci publishable + email/password). TIDAK memakai kunci service_role.
import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { cfg } from "./config.mjs";
import { fmt } from "./pilih.mjs";
import { renderKlip } from "./render.mjs";
import { infoVideo, simpanJson, transkrip, unduh, usulKlip } from "./pipeline.mjs";

const sb = createClient(cfg.url, cfg.kunci, { auth: { persistSession: false, autoRefreshToken: true } });
const log = async (id, teks) => { console.log(new Date().toISOString(), id.slice(0, 8), teks); await sb.from("pekerjaan_log").insert({ pekerjaan_id: id, teks: teks.slice(0, 480) }); };
const tidur = ms => new Promise(r => setTimeout(r, ms));

// Owner bisa menjeda/membatalkan kapan saja: cek status sebelum tiap langkah.
async function masihBoleh(id, tahap = 0) {
  const { data } = await sb.from("pekerjaan").select("status,tahap").eq("id", id).single();
  return Boolean(data) && data.status === "berjalan" && data.tahap === tahap;
}
async function gagal(id, pesan) {
  await sb.from("pekerjaan").update({ status: "gagal", diproses_pada: null, diubah: new Date().toISOString() }).eq("id", id);
  await log(id, "Gagal: " + pesan);
}

async function ambil(tahap = 0) {
  const basi = new Date(Date.now() - 30 * 60000).toISOString();
  const { data } = await sb.from("pekerjaan").select("id,sumber,aturan,jumlah,usulan,user_id").eq("status", "berjalan").eq("tahap", tahap).or(`diproses_pada.is.null,diproses_pada.lt.${basi}`).order("dibuat").limit(1);
  const j = data?.[0]; if (!j) return null;
  // Kunci pekerjaan: hanya satu pekerja yang berhasil memperbarui baris ini.
  const { data: ok } = await sb.from("pekerjaan").update({ diproses_pada: new Date().toISOString() }).eq("id", j.id).eq("status", "berjalan").eq("tahap", tahap).or(`diproses_pada.is.null,diproses_pada.lt.${basi}`).select("id");
  return ok?.length ? j : null;
}

async function proses(j) {
  const dir = path.join(cfg.dir, j.id);
  try {
    await log(j.id, "Pekerja mulai: memeriksa video.");
    const info = await infoVideo(j.sumber);
    if (!Number.isFinite(info.durasi) || info.durasi <= 0) return gagal(j.id, "Durasi video tidak terbaca (link bukan video atau tidak bisa diakses).");
    if (info.durasi > cfg.maksMenit * 60) return gagal(j.id, `Video ${Math.round(info.durasi / 60)} menit, melebihi batas ${cfg.maksMenit} menit.`);
    if (!(await masihBoleh(j.id))) return void console.log("dihentikan Owner:", j.id);
    await log(j.id, `Mengunduh "${info.judul.slice(0, 80)}" (${fmt(info.durasi)}).`);
    const file = await unduh(j.sumber, dir);
    if (!(await masihBoleh(j.id))) return void console.log("dihentikan Owner:", j.id);
    await log(j.id, "Membuat transkrip (bisa beberapa menit).");
    const tr = await transkrip(file, dir, cfg.whisper);
    if (!tr.segmen?.length) return gagal(j.id, "Transkrip kosong (tidak ada ucapan terdeteksi).");
    if (!(await masihBoleh(j.id))) return void console.log("dihentikan Owner:", j.id);
    await log(j.id, `Transkrip siap (${tr.segmen.length} segmen, bahasa ${tr.bahasa}). Memilih klip.`);
    const { klip, alasan } = await usulKlip({ segmen: tr.segmen, durasiVideo: info.durasi, aturan: j.aturan, jumlah: j.jumlah, kunci: cfg.anthropic, model: cfg.model });
    if (!klip.length) return gagal(j.id, "Tidak ada klip valid. " + alasan.slice(0, 3).join(" "));
    await simpanJson(path.join(dir, "usulan.json"), { judul: info.judul, durasi: info.durasi, klip });
    if (!(await masihBoleh(j.id))) return void console.log("dihentikan Owner:", j.id);
    await sb.from("pekerjaan").update({ usulan: klip, tahap: 1, status: "menunggu", diproses_pada: null, diubah: new Date().toISOString() }).eq("id", j.id);
    await log(j.id, `${klip.length} usulan klip siap. Menunggu persetujuan Owner (gerbang 1).`);
  } catch (e) { await gagal(j.id, e instanceof Error ? e.message : String(e)); }
}

async function render(j) {
  const dir = path.join(cfg.dir, j.id);
  try {
    let tr, us;
    try {
      tr = JSON.parse(await readFile(path.join(dir, "transkrip.json"), "utf8"));
      us = JSON.parse(await readFile(path.join(dir, "usulan.json"), "utf8"));
      await readFile(path.join(dir, "sumber.mp4")).then(() => null, () => { throw new Error("sumber.mp4 hilang"); });
    } catch { return gagal(j.id, "File sumber/transkrip tidak ada di mesin pekerja ini (dikerjakan di mesin lain?). Tekan Ulangi untuk memproses dari awal."); }
    const { data: u } = await sb.auth.getUser();
    const uid = u?.user?.id; if (!uid) return gagal(j.id, "Sesi login pekerja tidak valid.");
    const pilih = (Array.isArray(j.usulan) && j.usulan.length ? j.usulan : us.klip);
    await log(j.id, `Merender ${pilih.length} klip (9:16, 1080x1920, subtitle).`);
    const hasil = [];
    for (const k of pilih) {
      if (!(await masihBoleh(j.id, 2))) return void console.log("dihentikan Owner:", j.id);
      const r = await renderKlip({ dir, segmen: tr.segmen, klip: k });
      if (!r.qa.ok) { await log(j.id, `Klip ${k.no} tidak lolos cek mutu: ${r.qa.masalah.join("; ")}. Dilewati.`); continue; }
      const jalur = `${uid}/${j.id}/${r.nama}`;
      const isi = await readFile(r.file);
      const { error: e } = await sb.storage.from("klip").upload(jalur, isi, { contentType: "video/mp4", upsert: true });
      if (e) throw new Error("Unggah gagal: " + e.message + " (sudah menjalankan pekerjaan_render.sql?)");
      hasil.push({ no: k.no, path: jalur, ukuran: r.qa.ukuran, durasi: r.qa.durasi, kutipan: k.kutipan });
      await log(j.id, `Klip ${k.no} selesai (${r.qa.durasi} dtk, ${(r.qa.ukuran / 1e6).toFixed(1)} MB).`);
    }
    if (!hasil.length) return gagal(j.id, "Tidak ada klip yang lolos cek mutu.");
    if (!(await masihBoleh(j.id, 2))) return void console.log("dihentikan Owner:", j.id);
    await sb.from("pekerjaan").update({ hasil, tahap: 3, status: "menunggu", diproses_pada: null, diubah: new Date().toISOString() }).eq("id", j.id);
    await log(j.id, `${hasil.length} klip siap ditonton. Menunggu cek akhir Owner (gerbang 2).`);
  } catch (e) { await gagal(j.id, e instanceof Error ? e.message : String(e)); }
}

const { error } = await sb.auth.signInWithPassword({ email: cfg.email, password: cfg.password });
if (error) { console.error("Login pekerja gagal:", error.message); process.exit(1); }
console.log("Pekerja video aktif. Menunggu pekerjaan…");
for (;;) {
  try {
    const r = await ambil(2); if (r) { await render(r); continue; }
    const j = await ambil(0); if (j) await proses(j); else await tidur(cfg.jeda);
  }
  catch (e) { console.error("Kesalahan loop:", e); await tidur(cfg.jeda); }
}
