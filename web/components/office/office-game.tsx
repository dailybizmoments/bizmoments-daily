"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bell, Clock, LayoutDashboard, Moon, Sun, SunMoon, Pause, Play, RotateCcw, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OfficeScene } from "@/components/office/scene";
import { AgentPanel } from "@/components/office/agent-panel";
import { agentById } from "@/lib/agents";
import { DAY_START, URGENT_AFTER, computeSim, fmtTime, waitText, type Decisions } from "@/lib/sim";
import { useStored } from "@/lib/use-stored";
import { cn } from "@/lib/utils";

const NO_DEC: Decisions = {};
const CLK_START = 360, CLK_END = 1260;
const wibMinutes = () => {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  return Number(p.find(x => x.type === "hour")?.value) * 60 + Number(p.find(x => x.type === "minute")?.value);
};
const glass = "pointer-events-auto rounded-xl border bg-card/95 shadow-xl ";

export function OfficeGame({ live, anon = false, initialAgent }: { live: boolean; anon?: boolean; initialAgent?: string }) {
  const [now, setNow] = useState(DAY_START);
  const nowRef = useRef(DAY_START); useEffect(() => { nowRef.current = now; }, [now]);
  const [chat, setChat] = useState<{ t: number; who: string; text: string }[]>([]);
  const onChat = useCallback((who: string, text: string) => setChat(c => [...c.slice(-5), { t: nowRef.current, who, text }]), []);
  const [playing, setPlaying] = useState(true);
  const [realtime, setRealtime] = useState(true); // true = ikut jam nyata (WIB)
  const [speed, setSpeed] = useState(1);
  const [dec, setDec] = useStored<Decisions>("kantor.decisions", NO_DEC);
  const [selected, setSelected] = useState<string | null>(initialAgent && agentById(initialAgent) ? initialAgent : null);
  const [showLog, setShowLog] = useState(false);
  const [gl, setGl] = useState<boolean | null>(null);
  const [mood, setMood] = useStored<"auto" | "day" | "night">("kantor.cahaya", "auto");
  const [q, setQ] = useStored<"auto" | "lite" | "high">("kantor.kualitas", "auto");

  const sim = useMemo(() => computeSim(dec, now), [dec, now]);
  const phase = now < 360 ? "Kerja dini hari" : now < 660 ? "Kerja pagi" : now < 900 ? "Kerja siang" : now < 1080 ? "Kerja sore" : "Kerja malam";

  useEffect(() => {
    if (!realtime) return;
    const tick = () => setNow(wibMinutes());
    const first = setTimeout(tick, 0), id = setInterval(tick, 10000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [realtime]);
  useEffect(() => {
    if (!playing || realtime) return;
    const id = setInterval(() => setNow(n => (n >= CLK_END ? CLK_START : Math.min(n + 5, CLK_END))), 800 / speed);
    return () => clearInterval(id);
  }, [playing, speed, realtime]);
  const running = playing && !realtime;

  const decide = (id: string, d: "Disetujui" | "Revisi" | "Ditolak") => setDec({ ...dec, [id]: { d, t: now } });
  const toggle = () => { if (realtime) { setRealtime(false); setPlaying(false); } else setPlaying(!playing); };
  const reset = () => { setDec(NO_DEC); setNow(CLK_START); setRealtime(false); setPlaying(false); setSelected(null); };
  const agent = selected ? agentById(selected) : undefined;

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0c1116]">
      <OfficeScene key={q} quality={q} mood={mood} state={sim.state} waiting={sim.waiting} selected={selected} now={now} speed={realtime ? 1 : speed} onChat={onChat} onPick={setSelected} onReady={setGl} />

      {gl === false && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-background p-6 text-center">
          <div><p className="mb-3">Browser ini tidak mendukung WebGL, jadi kantor 3D tidak bisa ditampilkan.</p>
            </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 z-10 flex flex-col p-3 sm:p-4">
        {/* Bar atas */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className={cn(glass, "flex flex-wrap items-center gap-2 px-3 py-2")}>
            <span className="text-2xl font-bold tabular-nums">{fmtTime(now)}</span>
            <span className="hidden text-xs text-muted-foreground sm:inline">{phase}</span>
            <Button variant="secondary" size="icon" className="size-8" onClick={toggle} aria-label={running ? "Jeda" : "Putar"}>{running ? <Pause /> : <Play />}</Button>
            <Link href="/" className="pointer-events-auto inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-muted px-3 text-sm font-medium text-foreground hover:bg-muted/70" aria-label="Buka dashboard"><LayoutDashboard className="size-4" />Dashboard{sim.pending.length > 0 && <span className="rounded-full bg-primary px-1.5 text-xs text-primary-foreground">{sim.pending.length}</span>}</Link>
            <Button variant="secondary" size="sm" onClick={() => { setRealtime(false); setPlaying(true); setSpeed(speed === 1 ? 2 : speed === 2 ? 4 : 1); }}>{speed}×</Button>
            <Button variant={realtime ? "default" : "secondary"} size="sm" onClick={() => setRealtime(!realtime)} aria-label="Jam nyata"><Clock />{realtime ? "Jam nyata WIB" : "Simulasi"}</Button>
            <input type="range" min={CLK_START} max={CLK_END} step={5} value={now} onChange={e => { setRealtime(false); setNow(+e.target.value); }} aria-label="Waktu simulasi" className="w-28 accent-primary sm:w-44" />
            <Button variant="ghost" size="icon" className="size-8" onClick={reset} aria-label="Reset"><RotateCcw /></Button>
          </div>

          <div className="flex w-full flex-col items-end gap-2 sm:w-[340px]">
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" className="pointer-events-auto" onClick={() => setMood(mood === "auto" ? "night" : mood === "night" ? "day" : "auto")} aria-label="Waktu cahaya">{mood === "night" ? <Moon /> : mood === "day" ? <Sun /> : <SunMoon />}{mood === "auto" ? "Otomatis" : mood === "night" ? "Malam" : "Siang"}</Button>
              <Button variant="secondary" size="sm" className="pointer-events-auto" onClick={() => setQ(q === "auto" ? "lite" : q === "lite" ? "high" : "auto")} aria-label="Kualitas grafis">Grafis: {q === "auto" ? "Otomatis" : q === "lite" ? "Ringan" : "HD"}</Button>
              <Button variant="secondary" size="sm" className="pointer-events-auto" onClick={() => setShowLog(!showLog)}><ScrollText />Ringkasan</Button>
              <span className={cn(glass, "flex items-center gap-1.5 px-3 text-sm", sim.pending.length && "border-primary")}>
                <Bell className={cn("size-4", sim.pending.length && "text-primary")} />{sim.pending.length}
              </span>
            </div>
            {sim.pending.slice(0, 3).map(p => {
              const late = now - p.t >= URGENT_AFTER;
              return (
                <div key={p.id} className={cn(glass, "w-full border-l-4 p-3 text-sm", late ? "border-l-warning" : "border-l-primary")}>
                  <p><b>{agentById(p.who)?.name}</b> · {fmtTime(p.t)}{late && <span className="text-warning"> · mendesak, menunggu {waitText(now - p.t)}</span>}</p>
                  <p className="my-1 text-muted-foreground">{p.text}</p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="success" onClick={() => decide(p.id, "Disetujui")}>Setujui</Button>
                    <Button size="sm" variant="secondary" onClick={() => decide(p.id, "Revisi")}>Revisi</Button>
                    <Button size="sm" variant="secondary" onClick={() => decide(p.id, "Ditolak")}>Tolak</Button>
                  </div>
                </div>
              );
            })}
            {showLog && (
              <div className={cn(glass, "max-h-64 w-full overflow-y-auto p-3 text-sm")}>
                {sim.logs.length ? <ul className="space-y-1.5">{sim.logs.slice().reverse().map((l, i) => <li key={i}><span className="mr-2 text-muted-foreground">{fmtTime(l.t)}</span>{l.text}</li>)}</ul> : <p className="text-muted-foreground">Belum ada aktivitas.</p>}
              </div>
            )}
          </div>
        </div>

        <div className="flex-1" />
        {chat.length > 0 && (
          <div className="pointer-events-none absolute bottom-14 right-3 hidden w-72 flex-col gap-1 sm:flex">
            {chat.slice(-5).map((c, i) => <p key={i} className="rounded-lg bg-background/80 px-2.5 py-1 text-xs shadow"><span className="mr-1.5 tabular-nums text-muted-foreground">{fmtTime(c.t)}</span><b>{c.who.split(" ")[0]}:</b> {c.text}</p>)}
          </div>
        )}

        {/* Bawah: panel agen + petunjuk */}
        <div className="flex items-end justify-between gap-3">
          {agent
            ? <AgentPanel key={agent.id} agent={agent} status={["Sudah pulang", "Belum masuk"].includes(sim.state[agent.id]) ? "Bekerja" : sim.state[agent.id]} pending={sim.pending.filter(p => p.who === agent.id)} now={now} live={live} anon={anon} onDecide={decide} onClose={() => setSelected(null)} />
            : <p className="pointer-events-none rounded-full bg-background/70 px-3 py-1 text-xs text-muted-foreground">Seret untuk memutar · scroll untuk zoom · klik karyawan untuk memberi tugas</p>}
        </div>
      </div>
    </div>
  );
}
