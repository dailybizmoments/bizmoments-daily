# Kantor AI Studio Klip

Sembilan agen AI (Arya, Nadia, Bayu, Sinta, Reza, Wulan, Galih, Dinda, Putri) untuk campaign clipping Whop.
Dua titik cek Owner: **sebelum produksi** dan **sebelum tayang**. Agen tidak memposting apa pun sendiri.

## Isi
- `index.html`, `app.js`, `style.css`, `agents.js` – dashboard statis (simulasi, ruang perintah, akun, karyawan). Tanpa build; bisa di GitHub Pages.
- `worker/` – Cloudflare Worker yang menyimpan kunci Claude API dan meneruskan permintaan.

## Simulasi kantor
- Geser slider waktu atau tekan ▶ untuk menjalankan hari kerja (08.30–18.00); **Reset** mengembalikan ke awal.
- **Setujui** pada gerbang 1 membuka produksi (Sinta → Reza → Wulan); **Setujui** pada gerbang 2 membuka tayang (Galih, Dinda, Putri).
- **Revisi** mengembalikan tugas ke agen, yang mengajukan ulang 1 jam kemudian. **Tolak** menutup alur.
- Item yang menunggu ≥ 1 jam muncul di panel **Mendesak**. Keputusan tersimpan di localStorage.
- Semua kejadian simulasi adalah data contoh (`SIM` di `agents.js`).

## Menjalankan
1. Deploy Worker:
   ```bash
   cd worker
   npx wrangler deploy
   npx wrangler secret put ANTHROPIC_API_KEY
   npx wrangler secret put OWNER_KEY   # kata sandi pilihanmu
   ```
   (Opsional: set `ALLOWED_ORIGIN` ke alamat GitHub Pages-mu di `wrangler.toml`.)
2. Buka `index.html` (atau GitHub Pages: Settings → Pages → branch ini, root).
3. Di "Ruang perintah" isi alamat Worker + Kunci Owner → *Simpan & tes koneksi*.

Data akun, riwayat, dan kunci tersimpan di localStorage perangkatmu saja.

## Catatan
- Reza tidak mengolah file video; ia menghasilkan instruksi edit (mis. perintah FFmpeg). Pengeditan nyata butuh editor/otomasi video terpisah.
- Posting ke IG/YouTube/Whop tetap manual atau lewat penjadwal resmi; ikuti aturan platform dan campaign.
