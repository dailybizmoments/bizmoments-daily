# Pekerja video (tahap 2)

Mengambil pekerjaan yang menunggu di tahap **Brief**, lalu: cek durasi → unduh (yt-dlp) → transkrip lokal (faster-whisper) → usulan klip (Claude) → berhenti di **gerbang 1** untuk keputusan Owner. Owner bisa menjeda atau membatalkan dari dashboard kapan saja; pekerja memeriksa status sebelum tiap langkah.

## Persiapan
1. Jalankan `web/supabase/pekerjaan.sql` , `web/supabase/pekerjaan_worker.sql`, lalu `web/supabase/pekerjaan_render.sql` (membuat bucket privat `klip`) di Supabase SQL Editor.
2. Salin `.env.example` menjadi `.env`, isi akun Owner dan `ANTHROPIC_API_KEY`. Pekerja **tidak** memakai kunci `service_role`.
3. Jalankan di komputer/server yang menyala terus:
```bash
docker build -t pekerja-video .
docker run -d --restart unless-stopped --env-file .env -v "$PWD/data:/app/data" pekerja-video
```
Tanpa Docker: `npm install`, `pip install faster-whisper yt-dlp`, pasang `ffmpeg`, lalu `npm run cek` (memeriksa alat, .env, login, tabel, bucket) dan `npm start`.

## Tahap 3 (render)
Setelah Owner menyetujui usulan (gerbang 1), pekerja memotong tiap klip dari `data/<id>/sumber.mp4`, memotong tengah ke 9:16 (1080x1920), membakar subtitle dari transkrip, lalu cek mutu otomatis (durasi 15-60 dtk, ukuran 1080x1920, ada audio). Yang lolos diunggah ke bucket privat `klip`, lalu pekerjaan berhenti di gerbang 2 (Owner menonton dan memutuskan). Pekerja yang me-render harus mesin yang sama dengan yang mengunduh (file ada di `data/`); jika tidak, pekerjaan gagal dengan pesan jelas dan bisa Diulangi.
Belum ada: overlay judul/hook, deteksi wajah (potongan selalu tengah), dan posting otomatis.

## Batas dan tanggung jawab
- Hanya proses video yang Anda berhak pakai dan sesuai aturan campaign. Gerbang 1 dan 2 ada agar Owner yang memutuskan.
- Batas durasi bawaan 180 menit. Klip yang kutipannya tidak ditemukan di transkrip otomatis dibuang (anti-karangan).
- Tes bagian pemilihan klip: `npm test`.
