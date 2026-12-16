// Rancangan anggaran token per karyawan (per satu tugas). Perkiraan: 1 token ≈ 4 karakter.
// Batas dipakai SERVER-SIDE oleh /api/agen. Ubah angkanya di sini untuk menyetel biaya.
export type Budget = { maxInputChars: number; maxOutputTokens: number; note: string };

export const TOKEN_BUDGET: Record<string, Budget> = {
  arya:  { maxInputChars: 12_000, maxOutputTokens: 1_200, note: "Rencana harian & laporan ringkas; cukup ringkasan status, bukan data mentah." },
  nadia: { maxInputChars: 24_000, maxOutputTokens: 1_800, note: "Membaca brief + aturan campaign, menghasilkan peringkat dan content brief." },
  bayu:  { maxInputChars: 60_000, maxOutputTokens: 3_000, note: "Agen paling mahal: membaca transkrip bertimestamp panjang." },
  sinta: { maxInputChars: 16_000, maxOutputTokens: 2_500, note: "Hook, caption, hashtag untuk banyak klip; output terpanjang kedua." },
  reza:  { maxInputChars: 16_000, maxOutputTokens: 1_200, note: "Instruksi edit per klip (potong, subtitle, musik)." },
  wulan: { maxInputChars: 24_000, maxOutputTokens: 1_500, note: "Checklist QA & hak cipta terhadap aturan campaign." },
  galih: { maxInputChars: 10_000, maxOutputTokens: 1_200, note: "Jadwal & paket posting Instagram." },
  dinda: { maxInputChars: 10_000, maxOutputTokens: 1_200, note: "Jadwal & paket posting YouTube Shorts." },
  putri: { maxInputChars: 16_000, maxOutputTokens: 1_800, note: "Analisis performa dari data views/RPM yang ditempel." },
};
export const DEFAULT_BUDGET: Budget = { maxInputChars: 20_000, maxOutputTokens: 2_000, note: "Bawaan" };
export const budgetOf = (id: string) => TOKEN_BUDGET[id] ?? DEFAULT_BUDGET;
