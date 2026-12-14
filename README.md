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

Halaman utama (`/`) langsung menampilkan kantor 3D layar penuh: 9 karyawan AI, jam simulasi otomatis, persetujuan Owner, dan panel tugas (klik karyawan). Tanpa dashboard. Melihat kantor tidak perlu login; memberi tugas ke AI perlu login (`/login`).
