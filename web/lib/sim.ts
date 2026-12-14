import { AGENTS, INITIAL_PRESENT, SIM, agentById, type SimEvent } from "@/lib/agents";

export const DAY_START = 510, DAY_END = 1080, URGENT_AFTER = 60;
export type Decision = { d: "Disetujui" | "Revisi" | "Ditolak"; t: number };
export type Decisions = Record<string, Decision>;
export type Pending = { id: string; who: string; t: number; text: string };
export type SimResult = { state: Record<string, string>; waiting: Set<string>; logs: { t: number; text: string }[]; pending: Pending[] };

type Ev = SimEvent & { t: number };

function approvedAt(dec: Decisions, now: number, g: string): number | null {
  for (const id of [g, g + "-r"]) { const x = dec[id]; if (x && x.d === "Disetujui" && x.t <= now) return x.t; }
  return null;
}

function buildEvents(dec: Decisions, now: number): Ev[] {
  const ev: Ev[] = [];
  SIM.forEach(e => {
    if (e.after) { const a = approvedAt(dec, now, e.after); if (a == null) return; ev.push({ ...e, t: a + (e.dt ?? 0) }); }
    else ev.push({ ...e, t: e.t ?? 0 });
  });
  Object.entries(dec).forEach(([id, x]) => {
    if (x.t > now) return;
    const base = SIM.find(e => e.id === id) ?? ev.find(e => e.id === id);
    if (!base || !base.approve) return;
    const who = base.who, nm = agentById(who)?.name ?? who, label = base.approve.replace(/^\(Revisi\) /, "").slice(0, 50);
    ev.push({ t: x.t, log: `Owner: ${x.d} — ${label}…`, who, state: x.d === "Disetujui" ? "Bekerja" : x.d === "Revisi" ? "Merevisi" : "Istirahat" });
    if (x.d === "Revisi" && !id.endsWith("-r")) {
      ev.push({ t: x.t + 60, who, state: "Menunggu Owner", log: `${nm}: revisi selesai, diajukan ulang`, id: id + "-r", approve: "(Revisi) " + base.approve });
    }
  });
  return ev.sort((a, b) => a.t - b.t);
}

export function computeSim(dec: Decisions, now: number): SimResult {
  const state: Record<string, string> = {}, logs: SimResult["logs"] = [], pending: Pending[] = [];
  AGENTS.forEach(a => { state[a.id] = INITIAL_PRESENT.includes(a.id) ? "Istirahat" : "Belum masuk"; });
  buildEvents(dec, now).filter(e => e.t <= now).forEach(e => {
    state[e.who] = e.state;
    if (e.log) logs.push({ t: e.t, text: e.log });
    if (e.approve && e.id && !(dec[e.id] && dec[e.id].t <= now)) pending.push({ id: e.id, who: e.who, t: e.t, text: e.approve });
  });
  const waiting = new Set(pending.map(p => p.who));
  if (now >= DAY_END) AGENTS.forEach(a => { if (!waiting.has(a.id)) state[a.id] = "Sudah pulang"; });
  return { state, waiting, logs, pending };
}

export const fmtTime = (m: number) => String(Math.floor(m / 60)).padStart(2, "0") + "." + String(m % 60).padStart(2, "0");
export const waitText = (m: number) => (m < 60 ? m + " mnt" : Math.floor(m / 60) + " jam" + (m % 60 ? " " + (m % 60) + " mnt" : ""));
