# Pekerja video (tahap 2)

Mengambil pekerjaan yang menunggu di tahap **Brief**, lalu: cek durasi → unduh (yt-dlp) → transkrip lokal (faster-whisper) → usulan klip (Claude) → berhenti di **gerbang 1** untuk keputusan Owner. Owner bisa menjeda atau membatalkan dari dashboard kapan saja; pekerja memeriksa status sebelum tiap langkah.

## Persiapan
1. Jalankan `web/supabase/pekerjaan.sql` lalu `web/supabase/pekerjaan_worker.sql` di Supabase SQL Editor.
2. Salin `.env.example` menjadi `.env`, isi akun Owner dan `ANTHROPIC_API_KEY`. Pekerja **tidak** memakai kunci `service_role`.
3. Jalankan di komputer/server yang menyala terus:
```bash
docker build -t pekerja-video .
docker run -d --restart unless-stopped --env-file .env -v "$PWD/data:/app/data" pekerja-video
```
Tanpa Docker: `npm install`, `pip install faster-whisper yt-dlp`, pasang `ffmpeg`, lalu `node --env-file=.env src/worker.mjs`.

## Batas dan tanggung jawab
- Hanya proses video yang Anda berhak pakai dan sesuai aturan campaign. Gerbang 1 dan 2 ada agar Owner yang memutuskan.
- Batas durasi bawaan 180 menit. Klip yang kutipannya tidak ditemukan di transkrip otomatis dibuang (anti-karangan).
- Tes bagian pemilihan klip: `npm test`.
