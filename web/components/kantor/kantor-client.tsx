"use client";

import { useEffect, useMemo, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { OfficeMap } from "@/components/kantor/office-map";
import { AgentDialog } from "@/components/kantor/agent-dialog";
import { Runner } from "@/components/kantor/runner";
import { AccountsTable } from "@/components/kantor/accounts-table";
import { AGENTS, BACKUP_ROLES, FLOW, agentById, type Agent } from "@/lib/agents";
import { DAY_END, DAY_START, URGENT_AFTER, computeSim, fmtTime, waitText, type Decisions, type Pending } from "@/lib/sim";
import { useStored } from "@/lib/use-stored";
import { cn } from "@/lib/utils";

const NO_DEC: Decisions = {};

function PendingItem({ p, now, urgent, onDecide }: { p: Pending; now: number; urgent: boolean; onDecide: (id: string, d: "Disetujui" | "Revisi" | "Ditolak") => void }) {
  return (
    <div className={cn("my-2 border-l-4 pl-3", urgent ? "border-warning" : "border-primary")}>
      <b>{agentById(p.who)?.name}</b> · {fmtTime(p.t)}{urgent && ` · menunggu ${waitText(now - p.t)}`}
      <p className="text-sm">{p.text}</p>
      <div className="mt-2 flex gap-2">
        <Button size="sm" variant="success" onClick={() => onDecide(p.id, "Disetujui")}>Setujui</Button>
        <Button size="sm" variant="secondary" onClick={() => onDecide(p.id, "Revisi")}>Revisi</Button>
        <Button size="sm" variant="secondary" onClick={() => onDecide(p.id, "Ditolak")}>Tolak</Button>
      </div>
    </div>
  );
}

export function KantorClient({ live }: { live: boolean }) {
  const [now, setNow] = useState(DAY_START);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [dec, setDec] = useStored<Decisions>("kantor.decisions", NO_DEC);
  const [picked, setPicked] = useState<Agent | null>(null);
  const [runnerAgent, setRunnerAgent] = useState("arya");

  const sim = useMemo(() => computeSim(dec, now), [dec, now]);
  const urgent = sim.pending.filter(p => now - p.t >= URGENT_AFTER);
  const phase = now < DAY_START + 30 ? "Persiapan" : now < DAY_END ? "Jam kerja" : "Selesai";

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setNow(n => Math.min(n + 5, DAY_END)), 800 / speed);
    return () => clearInterval(id);
  }, [playing, speed]);
  const running = playing && now < DAY_END;

  const decide = (id: string, d: "Disetujui" | "Revisi" | "Ditolak") => setDec({ ...dec, [id]: { d, t: now } });
  const reset = () => { setDec(NO_DEC); setNow(DAY_START); setPlaying(false); };
  const toggle = () => { if (now >= DAY_END) setNow(DAY_START); setPlaying(!running); };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Kantor AI Studio Klip</h1>
        <p className="text-sm text-muted-foreground">Sembilan karyawan AI mengerjakan campaign clipping: campaign → editing brief → hook → edit → QA → tayang dan submit. Tidak ada yang tayang tanpa persetujuanmu.</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <span className="text-3xl font-bold tabular-nums">{fmtTime(now)}</span>
        <span className="text-sm text-muted-foreground">{phase}</span>
        <Button variant="secondary" size="icon" onClick={toggle} aria-label={running ? "Jeda" : "Putar"}>{running ? <Pause /> : <Play />}</Button>
        <Button variant="secondary" onClick={() => setSpeed(speed === 1 ? 2 : speed === 2 ? 4 : 1)}>{speed}×</Button>
        <input type="range" min={DAY_START} max={DAY_END} step={5} value={now} onChange={e => setNow(+e.target.value)} aria-label="Waktu simulasi" className="min-w-32 flex-1 accent-primary" />
        <Button variant="outline" onClick={reset}><RotateCcw />Reset</Button>
      </div>

      <OfficeMap state={sim.state} waiting={sim.waiting} onPick={setPicked} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0"><CardTitle>Menunggu keputusan</CardTitle><Badge variant="secondary">{sim.pending.length}</Badge></CardHeader>
          <CardContent>{sim.pending.length ? sim.pending.map(p => <PendingItem key={p.id} p={p} now={now} urgent={false} onDecide={decide} />) : <p className="text-sm text-muted-foreground">Tidak ada.</p>}</CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0"><CardTitle>Mendesak</CardTitle><Badge variant={urgent.length ? "warning" : "secondary"}>{urgent.length}</Badge></CardHeader>
          <CardContent>{urgent.length ? urgent.map(p => <PendingItem key={p.id} p={p} now={now} urgent onDecide={decide} />) : <p className="text-sm text-muted-foreground">Aman, tidak ada yang mendesak.</p>}</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Ringkasan hari ini</CardTitle></CardHeader>
        <CardContent>
          {sim.logs.length ? (
            <ul className="space-y-2 text-sm">
              {sim.logs.slice().reverse().map((l, i) => <li key={i} className="border-l-2 pl-3"><span className="mr-2 text-muted-foreground">{fmtTime(l.t)}</span>{l.text}</li>)}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Belum ada aktivitas.</p>}
        </CardContent>
      </Card>

      <section>
        <h2 className="text-xl font-bold">Alur kerja dengan dua titik cek</h2>
        <p className="mb-3 text-sm text-muted-foreground">Satu agen, satu tugas. Hasil tiap agen menjadi bahan agen berikutnya. Kamu memutuskan di dua titik: sebelum produksi dan sebelum tayang.</p>
        <div className="flex flex-wrap items-center gap-2">
          {FLOW.map(([id, a, b], i) => id === "gate"
            ? <div key={i} className="rounded-lg bg-primary px-3 py-2 font-semibold text-primary-foreground">{a}<small className="block font-normal">{b}</small></div>
            : <div key={i} className="rounded-lg border bg-card px-3 py-2">{agentById(id)?.name}<small className="block text-muted-foreground">{a}</small></div>)}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Ruang perintah</h2>
        <p className="text-sm text-muted-foreground">Agen bekerja sungguhan lewat Claude API. Pilih agen, tempel bahannya (brief campaign, transkrip, atau hasil agen sebelumnya), lalu jalankan.</p>
        <Runner live={live} agentId={runnerAgent} setAgentId={setRunnerAgent} />
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Daftar akun</h2>
        <p className="text-sm text-muted-foreground">Akun dibuat dan dipegang Owner, satu niche per akun, target penonton luar negeri. Agen mengatur jadwal dan memantau kesehatannya; posting lewat API resmi atau aplikasi penjadwal. Mulai dengan 2–3 akun. Data disimpan di perangkat ini.</p>
        <AccountsTable />
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold">Daftar karyawan aktif</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {AGENTS.map(a => (
            <button key={a.id} onClick={() => setPicked(a)} className="flex gap-3 rounded-lg border bg-card p-4 text-left transition-colors hover:border-muted-foreground">
              <span className="grid size-9 shrink-0 place-items-center rounded-full font-bold text-white" style={{ background: a.color }}>{a.initial}</span>
              <span><b>{a.name}</b><span className="block text-sm text-[#5fc7e6]">{a.role}</span>
                <span className="mt-1 block text-sm text-muted-foreground">{a.desc}</span>
                <span className={cn("mt-1 block text-xs font-semibold", sim.waiting.has(a.id) ? "text-primary" : "text-muted-foreground")}>
                  {["Belum masuk", "Sudah pulang"].includes(sim.state[a.id]) ? "○ Belum masuk / sudah pulang" : "● " + sim.state[a.id]}
                </span></span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold">Jabatan lain: dipanggil saat dibutuhkan</h2>
        <p className="mb-3 text-sm text-muted-foreground">Karena Studio Klip bekerja dari campaign Whop dan tidak menawarkan jasa ke klien, departemen Marketing &amp; Growth serta jabatan yang berurusan dengan klien dikeluarkan.</p>
        <Card className="p-0">
          <Table>
            <THead><TR><TH>Departemen</TH><TH>Jabatan cadangan</TH><TH>Dipanggil saat</TH></TR></THead>
            <TBody>{BACKUP_ROLES.map(r => <TR key={r[0]}>{r.map(c => <TD key={c}>{c}</TD>)}</TR>)}</TBody>
          </Table>
        </Card>
      </section>

      <AgentDialog agent={picked} onClose={() => setPicked(null)} onUse={a => { setRunnerAgent(a.id); setPicked(null); document.getElementById("ruang-perintah")?.scrollIntoView({ behavior: "smooth" }); }} />
    </div>
  );
}
