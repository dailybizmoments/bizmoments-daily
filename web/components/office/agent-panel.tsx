"use client";

import { useState } from "react";
import { Copy, ExternalLink } from "lucide-react";
import { useStored } from "@/lib/use-stored";
import { Loader2, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import type { Agent } from "@/lib/agents";
import { waitText, fmtTime, type Pending } from "@/lib/sim";

type Decide = (id: string, d: "Disetujui" | "Revisi" | "Ditolak") => void;

// Panel percakapan dengan satu agen: beri tugas, lihat hasil, putuskan persetujuan. Di-remount tiap ganti agen (key).
export function AgentPanel({ agent, status, pending, now, live, anon = false, onDecide, onClose }: {
  agent: Agent; status: string; pending: Pending[]; now: number; live: boolean; anon?: boolean; onDecide: Decide; onClose: () => void;
}) {
  const [input, setInput] = useState("");
  const [kunci, setKunci] = useState("");
  const [out, setOut] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"pro" | "oto" | "api">("oto");
  const [hasil, setHasil] = useStored<string>(`kantor.hasil.${agent.id}`, "");
  const [salin, setSalin] = useState("");

  // Mode otomatis: picu tugas terjadwal Claude Pro lewat server, lalu ambil hasilnya dari GitHub.
  async function kirimOto() {
    if (!input.trim()) { setNote("Tulis tugas atau tempel bahannya dulu."); return; }
    setLoading(true); setNote(""); setOut("");
    try {
      const res = await fetch("/api/pro/kirim", { method: "POST", headers: { "Content-Type": "application/json", "x-access-key": kunci }, body: JSON.stringify({ agentId: agent.id, input }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Gagal (" + res.status + ")");
      setNote("Terkirim ke Claude Pro. Menunggu hasil (biasanya 1-5 menit)…");
      for (let i = 0; i < 60; i++) {
        await new Promise(r => setTimeout(r, 10000));
        const h = await fetch("/api/pro/hasil?job=" + d.job).then(r => r.json()).catch(() => ({}));
        if (h.siap) { setOut(h.teks); setHasil(h.teks); setNote(""); return; }
      }
      setNote("Belum ada hasil setelah 10 menit. Cek sesi" + (d.sesi ? ": " + d.sesi : " di claude.ai/code") + ".");
    } catch (e) { setNote(e instanceof Error ? e.message : "Terjadi kesalahan."); }
    finally { setLoading(false); }
  }

  // Mode Claude Pro: tanpa kunci API. Prompt agen + bahan disalin, dijalankan di claude.ai (jatah Pro pengguna), jawabannya ditempel kembali.
  async function bukaClaude() {
    if (!input.trim()) { setSalin("Tulis tugas atau tempel bahannya dulu."); return; }
    const teks = `${agent.prompt}\n\n---\nBAHAN:\n${input.trim()}`;
    try { await navigator.clipboard.writeText(teks); setSalin("Prompt tersalin. Di claude.ai tekan Ctrl+V lalu kirim, kemudian tempel jawabannya di bawah."); }
    catch { setSalin("Gagal menyalin otomatis. Salin manual dari kotak tugas."); }
    window.open("https://claude.ai/new", "_blank", "noopener,noreferrer");
  }

  async function kirim() {
    if (!input.trim()) { setNote("Tulis tugas atau tempel bahannya dulu."); return; }
    setLoading(true); setOut(""); setNote("");
    try {
      const res = await fetch("/api/agen", { method: "POST", headers: { "Content-Type": "application/json", "x-access-key": kunci }, body: JSON.stringify({ agentId: agent.id, input }) });
      if (res.status === 503) { setNote("Server belum dikonfigurasi (kunci Claude belum dipasang)."); return; }
      if (!res.ok || !res.body) { const d = await res.json().catch(() => ({})); throw new Error(d.error || "Gagal (" + res.status + ")"); }
      const reader = res.body.getReader(), dec = new TextDecoder();
      let text = "";
      for (;;) { const { done, value } = await reader.read(); if (done) break; text += dec.decode(value, { stream: true }); setOut(text); }
      if (!text.trim()) setNote("Agen tidak menghasilkan jawaban. Periksa kunci API dan saldo Anthropic di server.");
    } catch (e) { setNote(e instanceof Error ? e.message : "Terjadi kesalahan."); }
    finally { setLoading(false); }
  }

  return (
    <section className="pointer-events-auto flex max-h-[62vh] w-full flex-col overflow-hidden rounded-xl border bg-card/95 shadow-2xl sm:w-[380px]" aria-label={`Panel ${agent.name}`}>
      <header className="flex items-start gap-3 border-b p-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full font-bold text-white" style={{ background: agent.color }}>{agent.initial}</span>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold leading-tight">{agent.name}</h2>
          <p className="truncate text-xs text-[#5fc7e6]">{agent.role}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">● {status}</p>
        </div>
        <Button variant="ghost" size="icon" className="size-8" onClick={onClose} aria-label="Tutup"><X /></Button>
      </header>
      <div className="space-y-3 overflow-y-auto p-3 text-sm">
        <p className="text-muted-foreground">{agent.desc}</p>
        {pending.map(p => (
          <div key={p.id} className="rounded-lg border border-primary/60 bg-primary/10 p-2.5">
            <p className="text-xs text-muted-foreground">{fmtTime(p.t)} · menunggu {waitText(Math.max(0, now - p.t))}</p>
            <p className="my-1">{p.text}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="success" onClick={() => onDecide(p.id, "Disetujui")}>Setujui</Button>
              <Button size="sm" variant="secondary" onClick={() => onDecide(p.id, "Revisi")}>Revisi</Button>
              <Button size="sm" variant="secondary" onClick={() => onDecide(p.id, "Ditolak")}>Tolak</Button>
            </div>
          </div>
        ))}
        <div>
          <label htmlFor="tugas" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Beri tugas</label>
          <Textarea id="tugas" rows={4} value={input} onChange={e => setInput(e.target.value)} placeholder={agent.hint} className="min-h-[90px] text-sm" />
        </div>
        <div className="flex gap-1 text-xs" role="tablist">
          <Button size="sm" variant={mode === "oto" ? "default" : "secondary"} onClick={() => setMode("oto")}>Pro otomatis</Button>
          <Button size="sm" variant={mode === "pro" ? "default" : "secondary"} onClick={() => setMode("pro")}>Pro manual</Button>
          <Button size="sm" variant={mode === "api" ? "default" : "secondary"} onClick={() => setMode("api")}>API (butuh kunci)</Button>
        </div>
        {mode === "oto" ? (
          <div className="space-y-2">
            {!live && <Input type="password" value={kunci} onChange={e => setKunci(e.target.value)} placeholder="Kunci akses (mode demo)" aria-label="Kunci akses" autoComplete="off" />}
            {anon && <p className="rounded-md border bg-background p-2.5 text-xs">Untuk jalur otomatis, <a href="/login" className="font-semibold underline">masuk dulu</a> agar jatah Pro pemilik tidak disalahgunakan.</p>}
            <Button className="w-full" onClick={kirimOto} disabled={loading || anon}>{loading ? <Loader2 className="animate-spin" /> : <Send />}{loading ? "Menunggu Claude Pro…" : `Kirim otomatis ke ${agent.name}`}</Button>
            {note && <p role="status" className="rounded-md bg-warning/10 p-2 text-xs text-warning">{note}</p>}
            {(out || hasil) && <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md border bg-background p-2.5 text-xs">{out || hasil}</pre>}
            <p className="text-xs text-muted-foreground">Memakai jatah Claude Pro pemilik lewat tugas terjadwal. Tidak perlu salin-tempel.</p>
          </div>
        ) : mode === "pro" ? (
          <div className="space-y-2">
            <Button className="w-full" onClick={bukaClaude}><Copy /><ExternalLink />Salin prompt &amp; buka Claude</Button>
            {salin && <p role="status" className="rounded-md bg-warning/10 p-2 text-xs text-warning">{salin}</p>}
            <label htmlFor="hasil" className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tempel jawaban Claude di sini</label>
            <Textarea id="hasil" rows={5} value={hasil} onChange={e => setHasil(e.target.value)} placeholder="Jawaban tersimpan di perangkat ini." className="text-sm" />
            <p className="text-xs text-muted-foreground">Memakai jatah Claude Pro Anda sendiri, tanpa login dan tanpa API key.</p>
          </div>
        ) : (
          <>
        {!live && <Input type="password" value={kunci} onChange={e => setKunci(e.target.value)} placeholder="Kunci akses (mode demo)" aria-label="Kunci akses" autoComplete="off" />}
        {anon && <p className="rounded-md border bg-background p-2.5 text-xs">Kantor terbuka untuk semua orang. Untuk memberi tugas ke AI, <a href="/login" className="font-semibold underline">masuk dulu</a> agar kunci Claude tidak dipakai sembarang orang.</p>}
        <Button className="w-full" onClick={kirim} disabled={loading || anon}>{loading ? <Loader2 className="animate-spin" /> : <Send />}{loading ? `${agent.name} sedang bekerja…` : `Kirim ke ${agent.name}`}</Button>
        {live && <p className="text-xs text-muted-foreground">Setiap tugas memakai 1 kredit.</p>}
        {note && <p role="status" className="rounded-md bg-warning/10 p-2 text-warning">{note}</p>}
        {out && <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md border bg-background p-2.5 text-xs">{out}</pre>}
          </>
        )}
      </div>
    </section>
  );
}
