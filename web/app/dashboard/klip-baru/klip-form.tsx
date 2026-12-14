"use client";

import { useState } from "react";
import { Copy, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { CONTOH_HASIL } from "@/lib/mock";
import { createClient } from "@/lib/supabase/client";

const CONTOH_TRANSKRIP = `[02:10] Host: Apa kesalahan terbesar founder?
[02:14] Tamu: Kesalahan terbesar founder bukan kurang modal, tapi terlalu cepat scale.
[11:03] Tamu: Kami hampir bangkrut tiga bulan setelah launching.
[24:30] Tamu: Ada satu angka yang saya cek tiap pagi.`;

export function KlipForm({ live }: { live: boolean }) {
  const [judul, setJudul] = useState("");
  const [transkrip, setTranskrip] = useState("");
  const [jumlah, setJumlah] = useState(4);
  const [brief, setBrief] = useState("");
  const [kunci, setKunci] = useState("");
  const [hasil, setHasil] = useState("");
  const [catatan, setCatatan] = useState("");
  const [loading, setLoading] = useState(false);

  async function jalankan(e: React.FormEvent) {
    e.preventDefault();
    if (!transkrip.trim()) { setCatatan("Isi transkrip dulu."); return; }
    setLoading(true); setHasil(""); setCatatan("");
    try {
      const res = await fetch("/api/momen", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-access-key": kunci },
        body: JSON.stringify({ transkrip, jumlah, brief }),
      });
      if (res.status === 402) { setCatatan("Kredit habis. Tambah kredit di halaman Kredit."); return; }
      if (res.status === 503) { setHasil(CONTOH_HASIL); setCatatan("Server belum dikonfigurasi: yang tampil adalah contoh hasil."); return; }
      if (!res.ok || !res.body) { const d = await res.json().catch(() => ({})); throw new Error(d.error || "Gagal (" + res.status + ")"); }
      const reader = res.body.getReader(), dec = new TextDecoder();
      let teks = "";
      for (;;) { const { done, value } = await reader.read(); if (done) break; teks += dec.decode(value, { stream: true }); setHasil(teks); }
      if (!teks.trim()) setCatatan("AI tidak menghasilkan jawaban. Periksa kunci API dan saldo Anthropic di server.");
      if (live && teks.trim()) {
        const { error } = await createClient().from("projects").insert({ judul: judul.trim() || "Tanpa judul", sumber: "Transkrip", jumlah_klip: jumlah, status: "Siap ditinjau", hasil: teks });
        setCatatan(error ? "Hasil belum tersimpan: " + error.message : "Tersimpan ke Proyek.");
      }
    } catch (err) {
      setCatatan(err instanceof Error ? err.message : "Terjadi kesalahan.");
    } finally { setLoading(false); }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>1. Bahan video</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={jalankan} className="space-y-4">
            <div><Label htmlFor="judul">Judul proyek</Label><Input id="judul" value={judul} onChange={e => setJudul(e.target.value)} placeholder="Podcast bisnis eps. 43" /></div>
            <div>
              <div className="flex items-center justify-between"><Label htmlFor="tr">Transkrip bertimestamp</Label>
                <button type="button" className="mb-1.5 text-xs text-primary hover:underline" onClick={() => setTranskrip(CONTOH_TRANSKRIP)}>Isi contoh</button></div>
              <Textarea id="tr" rows={9} value={transkrip} onChange={e => setTranskrip(e.target.value)} placeholder="[00:12] Pembicara: ..." className="font-mono text-xs" />
              <p className="mt-1 text-xs text-muted-foreground">Unggah video dan transkrip otomatis akan hadir di tahap berikutnya.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label htmlFor="n">Jumlah klip</Label><Input id="n" type="number" min={1} max={10} value={jumlah} onChange={e => setJumlah(+e.target.value)} /></div>
              {!live && <div><Label htmlFor="k">Kunci akses</Label><Input id="k" type="password" value={kunci} onChange={e => setKunci(e.target.value)} placeholder="dari server" autoComplete="off" /></div>}
            </div>
            <div><Label htmlFor="b">Arahan (opsional)</Label><Input id="b" value={brief} onChange={e => setBrief(e.target.value)} placeholder="Fokus ke momen cerita pribadi" /></div>
            <Button type="submit" className="w-full" disabled={loading}>{loading ? <Loader2 className="animate-spin" /> : <Sparkles />}{loading ? "AI sedang bekerja…" : "Cari momen terbaik"}</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>2. Hasil{judul && <span className="ml-2 font-normal text-muted-foreground">· {judul}</span>}</CardTitle>
          <Button variant="outline" size="sm" disabled={!hasil} onClick={() => navigator.clipboard.writeText(hasil).catch(() => {})}><Copy />Salin</Button>
        </CardHeader>
        <CardContent>
          {catatan && <p className="mb-3 rounded-md bg-warning/10 p-2 text-sm text-warning" role="status">{catatan}</p>}
          <pre className="min-h-[260px] whitespace-pre-wrap rounded-md border bg-background p-3 text-sm">{hasil || "Hasil akan muncul di sini."}</pre>
          <p className="mt-3 text-xs text-muted-foreground">Tidak ada klip yang tayang otomatis. Kamu meninjau dan memutuskan sebelum produksi dan sebelum posting.</p>
        </CardContent>
      </Card>
    </div>
  );
}
