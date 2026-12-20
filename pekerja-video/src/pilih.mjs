// Memilih klip dari transkrip. Bagian murni (tanpa jaringan) supaya mudah diuji.
export const fmt = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), d = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(d).padStart(2, "0"); };

export const SISTEM = `Kamu Bayu, Video Clipper Specialist Studio Klip. Dari transkrip bertimestamp dan aturan campaign, pilih momen terbaik untuk klip pendek.
Aturan keras:
- Setiap klip berdiri sendiri, durasi 15-60 detik, ada hook kuat di 3 detik pertama.
- Pakai HANYA timestamp yang ada di transkrip. Jangan mengarang kutipan, angka, atau momen.
- "kutipan" harus disalin apa adanya dari transkrip pada momen itu.
- Patuhi aturan campaign (durasi, larangan). Hindari klaim untung pasti dan konten berisiko.
- Jawab HANYA dengan JSON array, tanpa teks lain. Setiap elemen: {"mulai": detik, "selesai": detik, "kutipan": "...", "alasan": "satu kalimat"}.`;

export function bangunPrompt({ segmen, aturan, jumlah, maksKarakter = 60000 }) {
  let baris = segmen.map(s => `[${fmt(s.start)}] ${s.text.trim()}`).join("\n");
  if (baris.length > maksKarakter) baris = baris.slice(0, maksKarakter) + "\n[...transkrip dipotong karena terlalu panjang...]";
  return `Aturan campaign:\n${aturan?.trim() || "(tidak diberikan)"}\n\nJumlah klip yang diminta: maksimal ${jumlah}.\n\nTranskrip:\n${baris}`;
}

const norm = t => t.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);

// Ambil JSON array dari jawaban model, lalu buang klip yang tidak valid / tidak berdasar pada transkrip.
export function validasi(jawaban, { segmen, durasiVideo, jumlah }) {
  const m = /\[[\s\S]*\]/.exec(jawaban ?? "");
  if (!m) return { klip: [], alasan: ["Jawaban model bukan JSON array."] };
  let arr; try { arr = JSON.parse(m[0]); } catch { return { klip: [], alasan: ["JSON tidak bisa dibaca."] }; }
  if (!Array.isArray(arr)) return { klip: [], alasan: ["Jawaban bukan array."] };
  const klip = [], alasan = [];
  for (const [i, k] of arr.entries()) {
    const mulai = Number(k?.mulai), selesai = Number(k?.selesai), dur = selesai - mulai, no = i + 1;
    if (!Number.isFinite(mulai) || !Number.isFinite(selesai)) { alasan.push(`Klip ${no}: timestamp bukan angka.`); continue; }
    if (dur < 15 || dur > 60) { alasan.push(`Klip ${no}: durasi ${Math.round(dur)} dtk di luar 15-60.`); continue; }
    if (mulai < 0 || (durasiVideo && selesai > durasiVideo + 1)) { alasan.push(`Klip ${no}: di luar durasi video.`); continue; }
    if (klip.some(o => mulai < o.selesai && selesai > o.mulai)) { alasan.push(`Klip ${no}: tumpang tindih dengan klip lain.`); continue; }
    const kutipan = String(k?.kutipan ?? "").trim();
    const jendela = norm(segmen.filter(s => s.end >= mulai - 3 && s.start <= selesai + 3).map(s => s.text).join(" "));
    const kata = norm(kutipan);
    const cocok = kata.length ? kata.filter(w => jendela.includes(w)).length / kata.length : 0;
    if (cocok < 0.6) { alasan.push(`Klip ${no}: kutipan tidak ditemukan di transkrip pada momen itu.`); continue; }
    klip.push({ no: klip.length + 1, mulai: Math.round(mulai), selesai: Math.round(selesai), durasi: Math.round(dur), kutipan: kutipan.slice(0, 300), alasan: String(k?.alasan ?? "").slice(0, 300) });
    if (klip.length >= jumlah) break;
  }
  return { klip, alasan };
}
