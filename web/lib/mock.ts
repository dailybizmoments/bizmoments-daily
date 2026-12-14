// Data contoh untuk tampilan dashboard. Ganti dengan data Supabase saat database tersambung.
export type Status = "Menunggu" | "Diproses" | "Siap ditinjau" | "Selesai";

export const PROJECTS = [
  { id: "p1", judul: "Podcast bisnis eps. 42", sumber: "YouTube", durasi: "58 mnt", klip: 6, status: "Siap ditinjau" as Status, tanggal: "12 Des 2026" },
  { id: "p2", judul: "Wawancara founder startup", sumber: "Unggahan", durasi: "41 mnt", klip: 4, status: "Diproses" as Status, tanggal: "13 Des 2026" },
  { id: "p3", judul: "Kelas motivasi: bangun kebiasaan", sumber: "YouTube", durasi: "35 mnt", klip: 5, status: "Selesai" as Status, tanggal: "9 Des 2026" },
  { id: "p4", judul: "Live gaming turnamen", sumber: "Unggahan", durasi: "1 j 20 mnt", klip: 0, status: "Menunggu" as Status, tanggal: "14 Des 2026" },
];

export const STATS = {
  kredit: 138,
  klipBulanIni: 27,
  proyekAktif: 3,
  rataSkor: 82,
};

export const ACTIVITY = [
  { jam: "10.42", teks: "Klip #3 dari “Podcast bisnis eps. 42” siap ditinjau" },
  { jam: "09.15", teks: "Transkrip “Wawancara founder startup” selesai" },
  { jam: "08.30", teks: "Proyek “Live gaming turnamen” ditambahkan" },
  { jam: "Kemarin", teks: "5 klip “Kelas motivasi” diekspor 9:16" },
];

export const PACKS = [
  { id: "coba", nama: "Coba", kredit: 50, harga: 49000, catatan: "Untuk mencoba beberapa video pendek" },
  { id: "kreator", nama: "Kreator", kredit: 200, harga: 149000, catatan: "Paling banyak dipilih kreator solo", unggulan: true },
  { id: "studio", nama: "Studio", kredit: 600, harga: 399000, catatan: "Untuk tim dengan banyak akun" },
];

export const RIWAYAT_KREDIT = [
  { tanggal: "13 Des 2026", ket: "Proses “Wawancara founder startup” (41 mnt)", jumlah: -41 },
  { tanggal: "12 Des 2026", ket: "Proses “Podcast bisnis eps. 42” (58 mnt)", jumlah: -58 },
  { tanggal: "10 Des 2026", ket: "Beli paket Kreator", jumlah: 200 },
  { tanggal: "9 Des 2026", ket: "Proses “Kelas motivasi” (35 mnt)", jumlah: -35 },
];

export const CONTOH_HASIL = `Klip 1 — 02:14 → 02:52 (38 dtk)
Kutipan pembuka: "Kesalahan terbesar founder bukan kurang modal, tapi terlalu cepat scale."
Alasan: hook kuat di 3 detik pertama, mengandung insight yang berdiri sendiri.
Catatan potongan: mulai tepat setelah pertanyaan host; akhiri sebelum jeda tertawa.

Klip 2 — 11:03 → 11:41 (38 dtk)
Kutipan pembuka: "Kami hampir bangkrut tiga bulan setelah launching."
Alasan: cerita emosional dengan titik balik yang jelas.
Catatan potongan: buang bagian pengantar sponsor.

Klip 3 — 24:30 → 25:09 (39 dtk)
Kutipan pembuka: "Ada satu angka yang saya cek tiap pagi."
Alasan: rasa penasaran tinggi, penutup berupa tips yang bisa dicoba.
Catatan potongan: potong jeda >1 dtk agar ritme rapat.

(Contoh hasil. Hasil sungguhan muncul setelah kunci API dan kunci akses dipasang di server.)

Serahkan ke: Sinta (hook & caption)
Perlu keputusan Owner: ya — setujui daftar klip sebelum produksi.`;
