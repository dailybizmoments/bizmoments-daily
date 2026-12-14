# Kantor AI Studio Klip

Sembilan agen AI (Arya, Nadia, Bayu, Sinta, Reza, Wulan, Galih, Dinda, Putri) untuk campaign clipping Whop.
Dua titik cek Owner: **sebelum produksi** dan **sebelum tayang**. Agen tidak memposting apa pun sendiri.

## Isi
- `index.html`, `app.js`, `style.css`, `agents.js`, `sim.js` – dashboard statis (simulasi, ruang perintah, akun, karyawan). Tanpa build; bisa di GitHub Pages.
- `worker/` – Cloudflare Worker yang menyimpan kunci Claude API dan meneruskan permintaan.

## Website Studio Klip (`web/`)
Aplikasi Next.js 16 + TypeScript + Tailwind v4 + komponen bergaya shadcn/ui (`web/components/ui`), AI lewat Vercel AI SDK (Claude).
- Halaman: landing (`/`), login/daftar (`/login`), dashboard (`/dashboard`, `/dashboard/kantor`, `/dashboard/proyek`, `/dashboard/klip-baru`, `/dashboard/kredit`).
- **Kantor** (`/dashboard/kantor`): simulasi 9 agen (jam, slider, denah, antrean keputusan Owner, panel Mendesak), alur dengan 2 titik cek, ruang perintah (menjalankan agen lewat Claude, `POST /api/agen`; prompt agen dibaca di server), daftar akun, kartu karyawan, dan jabatan cadangan. Data simulasi adalah contoh.
- **Mode demo** (tanpa variabel Supabase): data contoh, dan `/api/momen` dijaga `APP_ACCESS_KEY`.
- **Mode live** (variabel Supabase terisi): login Supabase Auth, halaman `/dashboard/*` hanya untuk pengguna masuk (dialihkan di `proxy.ts`), proyek dan kredit dibaca dari database, dan `/api/momen` memakai sesi login serta memotong 1 kredit per pencarian yang berhasil. Akun baru mendapat 10 kredit.
- Pembayaran, unggah video, dan worker FFmpeg belum ada. Menambah kredit dari pembelian nanti dilakukan di server (service role), tidak dari browser.
- Pengaturan Supabase: buka SQL Editor, jalankan `web/supabase/schema.sql` sekali, lalu isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Project Settings → API). **Jangan** memakai atau membagikan kunci `service_role`.
- Jalankan:
  ```bash
  cd web
  cp .env.example .env.local   # isi kunci
  npm install
  npm run dev
  ```
- Deploy ke Vercel: Root Directory = `web`, isi environment variable yang sama.

## Kantor 3D
Buka `kantor3d.html` (lewat server statis, mis. GitHub Pages atau `python3 -m http.server`; modul ES tidak jalan dari `file://`).
- Putar kamera dengan menyeret, zoom dengan scroll/cubit, klik agen untuk detail.
- Agen berjalan ke meja saat bekerja, ke lounge saat istirahat, dan keluar saat belum masuk / sudah pulang. Tanda **!** = menunggu keputusan Owner.
- Keputusan Setujui/Revisi/Tolak dibagikan dengan dashboard 2D (localStorage yang sama).
- Three.js (MIT) dikemas lokal di `vendor/three/` (versi 0.187, diperkecil); tanpa build dan tanpa CDN.
- `sim.js` = mesin simulasi bersama; `office3d.js` = scene 3D.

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

## Kantor 3D (`/kantor`)

Halaman layar penuh bergaya game: kantor 3D dengan 9 karyawan AI yang berjalan,
jam simulasi, notifikasi persetujuan Owner, dan panel untuk memberi tugas ke agen
(klik karyawan). Perlu login. Versi tabel ada di `/dashboard/kantor`.
