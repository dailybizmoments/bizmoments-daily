"use client";

import { useState } from "react";
import { Copy, Loader2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { AGENTS, AGENT_ORDER, agentById } from "@/lib/agents";
import { useStored } from "@/lib/use-stored";

type Hist = { id: string; name: string; at: number; out: string };
const NO_HIST: Hist[] = [];

export function Runner({ live, agentId, setAgentId }: { live: boolean; agentId: string; setAgentId: (id: string) => void }) {
  const [input, setInput] = useState("");
  const [kunci, setKunci] = useState("");
  const [out, setOut] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [hist, setHist] = useStored<Hist[]>("kantor.history", NO_HIST);
  const agent = agentById(agentId)!;

  async function run() {
    if (!input.trim()) { setNote("Isi bahan untuk agen dulu."); return; }
    setLoading(true); setOut(""); setNote("");
    try {
      const res = await fetch("/api/agen", { method: "POST", headers: { "Content-Type": "application/json", "x-access-key": kunci }, body: JSON.stringify({ agentId, input }) });
      if (res.status === 503) { setNote("Server belum dikonfigurasi (kunci Claude belum dipasang)."); return; }
      if (!res.ok || !res.body) { const d = await res.json().catch(() => ({})); throw new Error(d.error || "Gagal (" + res.status + ")"); }
      const reader = res.body.getReader(), dec = new TextDecoder();
      let text = "";
      for (;;) { const { done, value } = await reader.read(); if (done) break; text += dec.decode(value, { stream: true }); setOut(text); }
      if (!text.trim()) setNote("Agen tidak menghasilkan jawaban. Periksa kunci API dan saldo Anthropic di server.");
      if (text.trim()) setHist([{ id: agentId, name: agent.name, at: Date.now(), out: text }, ...hist].slice(0, 30));
    } catch (e) { setNote(e instanceof Error ? e.message : "Terjadi kesalahan."); }
    finally { setLoading(false); }
  }

  function forward() {
    const next = AGENT_ORDER[(AGENT_ORDER.indexOf(agentId) + 1) % AGENT_ORDER.length];
    setInput(out); setAgentId(next); setOut("");
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2" id="ruang-perintah">
      <Card>
        <CardHeader><CardTitle>Pilih agen &amp; bahan</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div><Label htmlFor="ag">Agen</Label>
            <Select id="ag" value={agentId} onChange={e => setAgentId(e.target.value)}>
              {AGENTS.map(a => <option key={a.id} value={a.id}>{a.name} — {a.role}</option>)}
            </Select></div>
          <div><Label htmlFor="in">Bahan untuk agen</Label>
            <Textarea id="in" rows={8} value={input} onChange={e => setInput(e.target.value)} placeholder={`Contoh untuk ${agent.name}: ${agent.hint}`} /></div>
          {!live && <div><Label htmlFor="kk">Kunci akses</Label><Input id="kk" type="password" value={kunci} onChange={e => setKunci(e.target.value)} placeholder="dari server" autoComplete="off" /></div>}
          <Button className="w-full" onClick={run} disabled={loading}>{loading ? <Loader2 className="animate-spin" /> : <Play />}{loading ? `${agent.name} sedang bekerja…` : "Jalankan agen"}</Button>
          {live && <p className="text-xs text-muted-foreground">Setiap menjalankan agen memakai 1 kredit.</p>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0"><CardTitle>Hasil kerja agen</CardTitle>
          <Button variant="outline" size="sm" disabled={!out} onClick={() => navigator.clipboard.writeText(out).catch(() => {})}><Copy />Salin</Button></CardHeader>
        <CardContent>
          {note && <p role="status" className="mb-3 rounded-md bg-warning/10 p-2 text-sm text-warning">{note}</p>}
          <pre className="min-h-[200px] max-h-[420px] overflow-auto whitespace-pre-wrap rounded-md border bg-background p-3 text-sm">{out || "Hasil akan muncul di sini."}</pre>
          <Button variant="secondary" className="mt-3" disabled={!out} onClick={forward}>Teruskan ke agen berikutnya →</Button>
          <h3 className="mt-5 text-sm font-semibold">Riwayat <span className="font-normal text-muted-foreground">· disimpan di perangkat ini</span></h3>
          {hist.length ? hist.map((h, i) => (
            <button key={h.at + "-" + i} className="mt-1 block w-full border-b py-1.5 text-left text-sm hover:text-primary" onClick={() => setOut(h.out)}>
              <b>{h.name}</b> · {new Date(h.at).toLocaleString("id-ID")}
            </button>
          )) : <p className="text-sm text-muted-foreground">Belum ada pekerjaan.</p>}
        </CardContent>
      </Card>
    </div>
  );
}
