"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import "./dashboard.css";
import { ART, BG, SIGN } from "./static-art";
import { AGENTS, agentById } from "@/lib/agents";
import { computeSim, fmtTime, type Decisions } from "@/lib/sim";
import { useStored } from "@/lib/use-stored";
import { GERBANG, TAHAP, aktif, useJobs, type Hasil, type Job, type Klip } from "@/lib/jobs";

const DAY = { red: "#DD6246", teal: "#2B8797", obj: "#2D4460", obj2: "#8CA8BC", stars: 0, glow: "none" };
const SKY: Record<string, Record<string, string | number>> = {
  pagi: { ...DAY, sky: "#BFE0EC", text: "#13243C", soft: "#48596E", slab: "#F7FBFC", hover: "#FFF0C9", panel: "#F7FBFC", line: "#C3D3DB", ground: "#23514B", road: "#17403B", city: "#9CC7D8", win: "#D8EDF3", disc: "#FFF3C4", discTop: "176px", sign: "#13243C", cloud: "#F4FBFD", clouds: 0.9, r5: "#D3E5F4", r4: "#CFEBE6", r3: "#F7DFD4", r2: "#E3DCF2", r1: "#F9EAC6", r0: "#D8EAD2" },
  siang: { ...DAY, sky: "#86C9EA", text: "#0E2138", soft: "#44576D", slab: "#FFFFFF", hover: "#FFF0C9", panel: "#FFFFFF", line: "#C6D6DF", ground: "#1E5048", road: "#143E37", city: "#62AED4", win: "#A9D8EE", disc: "#FFE27A", discTop: "88px", sign: "#0E2138", cloud: "#FFFFFF", clouds: 0.95, r5: "#D3E5F4", r4: "#CFEBE6", r3: "#F7DFD4", r2: "#E3DCF2", r1: "#F9EAC6", r0: "#D8EAD2" },
  sore: { ...DAY, sky: "#F3A67C", text: "#2B1526", soft: "#6B4A55", slab: "#FFF1E6", hover: "#FFE6B0", obj: "#4A2D45", obj2: "#B48A8C", panel: "#FFF1E6", line: "#E0BFB0", ground: "#43283F", road: "#2E1A2C", city: "#D67F63", win: "#FFD08A", disc: "#FFE0A0", discTop: "196px", sign: "#2B1526", cloud: "#FBC9A6", clouds: 0.8, r5: "#F3D3C6", r4: "#E9CFCB", r3: "#F6D9B8", r2: "#E2C6D2", r1: "#F8DDAE", r0: "#E6D0BE" },
  malam: { sky: "#15244A", text: "#F2F5FC", soft: "#AEBBD8", slab: "#2B3D6B", hover: "#3A5088", obj: "#7D92C6", obj2: "#A3B4DC", red: "#CC7361", teal: "#55A0AE", panel: "#0F1A38", line: "#34477A", ground: "#0B1226", road: "#263765", city: "#20346A", win: "#E9BE62", disc: "#E6ECFA", discTop: "110px", sign: "#FFC53D", cloud: "#2A3D72", clouds: 0.5, stars: 1, glow: "0 0 28px rgba(255,197,61,.45)", r5: "#22376B", r4: "#1C4560", r3: "#3B2F63", r2: "#1D4A52", r1: "#4A2F55", r0: "#2A3A5C" },
};
const STAGES = TAHAP;
const STATUS_LABEL: Record<string, string> = { berjalan: "Sedang dikerjakan", menunggu: "Menunggu keputusanmu", jeda: "Dijeda", batal: "Dibatalkan", gagal: "Gagal", selesai: "Selesai" };
const FLOORS = [{ i: 5, n: "5", name: "Kantor 3D" }, { i: 4, n: "4", name: "Buat klip" }, { i: 3, n: "3", name: "Persetujuan" }, { i: 2, n: "2", name: "Hasil klip" }, { i: 1, n: "1", name: "Tim" }, { i: 0, n: "L", name: "Saldo" }];
const HASIL_URL = "https://github.com/dailybizmoments/bizmoments-daily/tree/claude/repository-structure-audit-sjsrdx/hasil";
const NO_DEC: Decisions = {};
const OVP = "var(--font-overpass), Overpass, sans-serif";
const H2: CSSProperties = { margin: 0, fontFamily: OVP, fontWeight: 900, fontSize: 32, lineHeight: 1.1 };
const MAIN: CSSProperties = { minHeight: 56, border: 0, backgroundColor: "#FFC53D", color: "#14213A", fontSize: 17, fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" };
const ALT: CSSProperties = { minHeight: 48, padding: "12px 16px", border: "1px solid var(--line)", backgroundColor: "transparent", color: "inherit", fontSize: 16, fontWeight: 500, textAlign: "left" };
const P0: CSSProperties = { margin: 0 };
const mmss = (s: number) => Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0");
function DaftarKlip({ klip }: { klip: Klip[] }) {
  return <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8, maxHeight: 220, overflowY: "auto", fontSize: 14 }}>{klip.map(k => <li key={k.no} style={{ borderLeft: "4px solid #FFC53D", paddingLeft: 10 }}><b>Klip {k.no}</b> · {mmss(k.mulai)}–{mmss(k.selesai)} ({k.durasi} dtk)<br /><span style={{ color: "var(--soft)" }}>&ldquo;{k.kutipan}&rdquo; · {k.alasan}</span></li>)}</ol>;
}

function HasilKlip({ hasil, urlKlip }: { hasil: Hasil[]; urlKlip: (p: string) => Promise<string | null> }) {
  const [urls, setUrls] = useState<Record<string, string | null>>({});
  const kunci = hasil.map(h => h.path).join("|");
  useEffect(() => {
    let batal = false;
    void Promise.all(hasil.map(async h => [h.path, await urlKlip(h.path)] as const)).then(r => { if (!batal) setUrls(Object.fromEntries(r)); });
    return () => { batal = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kunci, urlKlip]);
  return <div style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 4 }}>{hasil.map(h => (
    <figure key={h.path} style={{ margin: 0, flex: "none", width: 150, display: "flex", flexDirection: "column", gap: 6 }}>
      {urls[h.path] ? <video src={urls[h.path] ?? undefined} controls preload="metadata" playsInline style={{ width: 150, aspectRatio: "9 / 16", background: "#000" }} /> : <div style={{ width: 150, aspectRatio: "9 / 16", background: "var(--line)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, color: "var(--soft)", textAlign: "center", padding: 8 }}>{h.path in urls ? "Tautan tidak tersedia" : "Memuat…"}</div>}
      <figcaption style={{ fontSize: 13 }}>Klip {h.no} · {h.durasi} dtk · {(h.ukuran / 1e6).toFixed(1)} MB{urls[h.path] && <> · <a href={urls[h.path] ?? undefined} download={`klip-${h.no}.mp4`} style={{ color: "inherit" }}>Unduh</a></>}</figcaption>
    </figure>))}</div>;
}

export function DashboardMenu({ anon = false }: { anon?: boolean }) {
  const [ms, setMs] = useState(0);
  const [f, setF] = useState(5);
  const [mode, setMode] = useState("auto");
  const [link, setLink] = useState("");
  const [count, setCount] = useState(4);
  const [msg, setMsg] = useState("");
  const [jobId, setJobId] = useState("");
  const [aturan, setAturan] = useState("");
  const { jobs: all, tambah, aksi, urlKlip, simpanDi, dbNote } = useJobs(anon);
  const [dec, setDec] = useStored<Decisions>("kantor.decisions", NO_DEC);

  useEffect(() => {
    const tick = () => setMs(Date.now());
    const first = setTimeout(tick, 0), id = setInterval(tick, 10000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, []);

  const d = new Date((ms || 12 * 3600000) + 7 * 3600000), h = ms ? d.getUTCHours() : 12, mnt = d.getUTCMinutes();
  const wib = h * 60 + mnt;
  const auto = h >= 5 && h < 10 ? "pagi" : h >= 10 && h < 15 ? "siang" : h >= 15 && h < 18 ? "sore" : "malam";
  const t = SKY[mode === "auto" ? auto : mode];
  const sim = useMemo(() => computeSim(dec, wib), [dec, wib]);

  const jobs: Job[] = all.filter(aktif);
  const job: Job | undefined = all.find(j => j.id === jobId) ?? jobs[0];
  const gateJobs = jobs.filter(j => j.status === "menunggu" && GERBANG.includes(j.tahap));
  const waiting = gateJobs.length + sim.pending.length;
  const go = (i: number) => { setF(i); setMsg(""); };
  const pend = sim.pending[0];
  const decide = (id: string, x: "Disetujui" | "Revisi" | "Ditolak") => setDec({ ...dec, [id]: { d: x, t: wib } });
  const undo = (id: string) => { const n = { ...dec }; delete n[id]; setDec(n); };
  const decided = Object.entries(dec);
  const sub: Record<number, string> = { 5: "Buka", 4: jobs.filter(j => j.tahap === 2).length + " diproduksi", 3: waiting ? waiting + " menunggu" : "Beres", 2: jobs.filter(j => j.tahap === 4).length + " siap posting", 1: AGENTS.length + " karyawan", 0: "Segera hadir" };
  const vars: Record<string, string | number> = { ...t };
  const rootStyle = Object.fromEntries(Object.entries(vars).map(([k, v]) => ["--" + k, v])) as CSSProperties;
  const p2 = (n: number) => String(n).padStart(2, "0");

  async function make() {
    if (!/^https?:\/\/\S+\.\S+/.test(link)) { setMsg("Tempel link video dulu, diawali https://"); return; }
    const id = await tambah(link, count, aturan.trim());
    if (!id) { setMsg("Gagal menyimpan pekerjaan. Coba lagi."); return; }
    setLink(""); setAturan(""); setJobId(id); setMsg("Pekerjaan dibuat di tahap Brief. Pantau dan kendalikan di jalur status di bawah.");
  }

  return (
    <div className="sk" style={{ ...rootStyle, position: "relative", overflow: "hidden", minHeight: "100vh", boxSizing: "border-box", display: "flex", flexDirection: "column", background: "var(--sky)", color: "var(--text)", fontFamily: "var(--font-geist-sans), Geist, system-ui, sans-serif", transition: "background .6s" }}>
      <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: BG }} />

      <header style={{ position: "relative", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "16px 32px", padding: "22px clamp(16px, 4vw, 64px) 8px" }}>
        <h1 style={{ margin: 0, fontFamily: OVP, fontWeight: 900, fontSize: "clamp(32px, 3.4vw, 48px)", lineHeight: 1.05, letterSpacing: "-0.02em" }}>Mau ke lantai mana?</h1>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px 20px" }}>
          <p style={{ ...P0, fontSize: 16, fontWeight: 500 }}><span style={{ fontVariantNumeric: "tabular-nums", fontWeight: 600 }}>{ms ? p2(h) + "." + p2(mnt) : "--.--"}</span> WIB, kerja {auto}</p>
          <nav aria-label="Situs" style={{ display: "flex", gap: 8 }}>
            <a href="/kantor" style={{ minHeight: 44, padding: "0 14px", display: "flex", alignItems: "center", borderRadius: 22, background: "var(--panel)", fontSize: 14, fontWeight: 600, textDecoration: "none" }}>Kantor 3D</a>
            {anon && <a href="/login" style={{ minHeight: 44, padding: "0 14px", display: "flex", alignItems: "center", borderRadius: 22, background: "#FFC53D", color: "#14213A", fontSize: 14, fontWeight: 600, textDecoration: "none" }}>Masuk</a>}
          </nav>
          <div role="group" aria-label="Waktu cahaya" style={{ display: "flex", padding: 3, borderRadius: 24, background: "var(--panel)" }}>
            {[["auto", "Otomatis"], ["pagi", "Pagi"], ["siang", "Siang"], ["sore", "Sore"], ["malam", "Malam"]].map(([k, label]) => (
              <button key={k} type="button" className="seg" aria-pressed={mode === k} onClick={() => setMode(k)} style={{ minHeight: 44, padding: "0 clamp(9px, 1vw, 14px)", border: 0, borderRadius: 22, backgroundColor: mode === k ? String(t.text) : "transparent", color: mode === k ? String(t.panel) : String(t.text), fontSize: 14, fontWeight: 500 }}>{label}</button>
            ))}
          </div>
        </div>
      </header>

      <main style={{ position: "relative", marginTop: "auto", display: "flex", flexWrap: "wrap", alignItems: "flex-end", gap: "32px clamp(24px, 4vw, 64px)", padding: "0 clamp(16px, 4vw, 64px)" }}>
        <nav aria-label="Menu utama" style={{ flex: "999 1 620px", minWidth: 0, maxWidth: 880 }}>
          <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }} dangerouslySetInnerHTML={{ __html: SIGN }} />
          <div style={{ position: "relative", display: "flex", borderTop: "12px solid var(--slab)", background: "var(--slab)" }}>
            <div aria-hidden="true" style={{ position: "relative", flex: "0 0 52px", background: "var(--line)" }}>
              <div style={{ position: "absolute", left: 25, top: 0, bottom: 0, width: 2, background: "var(--slab)" }} />
              <div style={{ position: "absolute", left: 5, top: 8, width: 42, height: 72, background: "#FFC53D", display: "flex", gap: 2, padding: 6, boxSizing: "border-box", transform: `translateY(${(5 - (f % 6)) * 92}px)`, transition: "transform .55s cubic-bezier(.5,0,.2,1)" }}><span style={{ flex: 1, background: "#14213A" }} /><span style={{ flex: 1, background: "#14213A" }} /></div>
            </div>
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
              {FLOORS.map(fl => (
                <button key={fl.i} type="button" className="fl" aria-pressed={f === fl.i} onClick={() => go(fl.i)} style={{ ["--room" as string]: t["r" + fl.i], display: "flex", height: 88, padding: 0, border: 0, textAlign: "left" } as CSSProperties}>
                  <span style={{ flex: "0 0 clamp(168px, 16vw, 216px)", alignSelf: "center", boxSizing: "border-box", padding: "0 12px 0 16px", display: "flex", alignItems: "center", gap: 12 }}>
                    <span style={{ fontFamily: OVP, fontWeight: 900, fontSize: 38, lineHeight: 1, flex: "none", width: 26 }}>{fl.n}</span>
                    <span style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 17, fontWeight: 600, lineHeight: 1.2 }}>{fl.name}<span style={{ fontSize: 14, fontWeight: 400 }}>{sub[fl.i]}</span></span>
                  </span>
                  <span style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: ART[5 - fl.i] }} />
                </button>
              ))}
            </div>
          </div>
        </nav>

        <section aria-live="polite" style={{ flex: "1 1 320px", minWidth: 0, minHeight: 440, boxSizing: "border-box", marginBottom: 40, padding: 28, display: "flex", flexDirection: "column", gap: 18, background: "var(--panel)", borderTop: "8px solid #FFC53D", fontSize: 16, lineHeight: 1.5 }}>
          {f === 5 && <>
            <h2 style={H2}>Kantor 3D</h2>
            <p style={P0}>Lihat timmu bekerja di ruangannya. Klik karyawan untuk memberi tugas, seret untuk memutar ruangan.</p>
            {waiting > 0 && <button type="button" className="alt" onClick={() => go(3)} style={ALT}>{waiting} persetujuan menunggu kamu</button>}
            <p style={{ margin: "auto 0 0", fontSize: 14, color: "var(--soft)" }}>Kantor 3D perlu browser dengan WebGL. Menu di lantai lain tetap bisa dipakai tanpa itu.</p>
            <a className="main" href="/kantor" style={MAIN}>Masuk kantor</a>
          </>}

          {f === 4 && <>
            <h2 style={H2}>Buat klip</h2>
            <p style={P0}>Ubah video panjang jadi klip pendek siap posting.</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label htmlFor="link" style={{ fontWeight: 600 }}>Link video</label>
              <input id="link" type="url" value={link} onChange={e => { setLink(e.target.value); setMsg(""); }} placeholder="https://" style={{ boxSizing: "border-box", minHeight: 52, padding: "0 14px", border: "1px solid var(--soft)", background: "transparent", color: "inherit", fontSize: 16 }} />
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <span style={{ fontWeight: 600 }}>Jumlah klip</span>
              <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button type="button" className="alt" aria-label="Kurangi jumlah klip" onClick={() => setCount(Math.max(1, count - 1))} style={{ ...ALT, width: 48, padding: 0, textAlign: "center", fontSize: 22 }}>−</button>
                <span style={{ minWidth: 28, textAlign: "center", fontWeight: 600, fontSize: 18 }}>{count}</span>
                <button type="button" className="alt" aria-label="Tambah jumlah klip" onClick={() => setCount(Math.min(20, count + 1))} style={{ ...ALT, width: 48, padding: 0, textAlign: "center", fontSize: 22 }}>+</button>
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}><label htmlFor="aturan" style={{ fontWeight: 600 }}>Aturan campaign (opsional)</label><textarea id="aturan" rows={3} value={aturan} onChange={e => setAturan(e.target.value)} placeholder="Platform, durasi, hashtag wajib, larangan" style={{ boxSizing: "border-box", padding: 12, border: "1px solid var(--soft)", background: "transparent", color: "inherit", fontSize: 15, resize: "vertical" }} /></div>
            <p style={{ margin: "auto 0 0", fontSize: 15 }}>{msg || "Pastikan Anda berhak memakai video ini dan sesuai aturan campaign. Jika pekerja video belum dijalankan, tahap bisa Anda majukan sendiri."}</p>
            <button type="button" className="main" onClick={make} style={MAIN}>Buat {count} klip</button>
          </>}

          {f === 3 && <>
            <h2 style={H2}>Persetujuan</h2>
            {gateJobs.map(j => (
              <div key={j.id} style={{ display: "flex", flexDirection: "column", gap: 8, borderBottom: "1px solid var(--line)", paddingBottom: 12 }}>
                <p style={P0}><span style={{ fontWeight: 600 }}>{j.nama}</span> · {j.jumlah} klip · gerbang {j.tahap === 1 ? "1 (brief klip)" : "2 (hasil akhir)"}</p>
                {j.tahap === 3 && j.hasil.length > 0 ? <HasilKlip hasil={j.hasil} urlKlip={urlKlip} /> : j.usulan.length > 0 && <DaftarKlip klip={j.usulan} />}
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" className="main" onClick={() => void aksi(j.id, "setujui")} style={{ ...MAIN, minHeight: 48, padding: "0 16px", fontSize: 16 }}>Setujui</button>
                  <button type="button" className="alt" onClick={() => void aksi(j.id, "revisi")} style={{ ...ALT, minHeight: 48 }}>Revisi</button>
                  <button type="button" className="alt" onClick={() => void aksi(j.id, "tolak")} style={{ ...ALT, minHeight: 48 }}>Tolak</button>
                </div>
              </div>
            ))}
            {pend ? <>
              <p style={{ ...P0, fontSize: 13, color: "var(--soft)" }}>Dari simulasi kantor</p>
              <p style={P0}><span style={{ fontWeight: 600 }}>{agentById(pend.who)?.name ?? pend.who}</span>, diajukan {fmtTime(pend.t)}</p>
              <p style={{ ...P0, fontSize: 18 }}>{pend.text}</p>
              <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
                <button type="button" className="main" onClick={() => decide(pend.id, "Disetujui")} style={MAIN}>Setujui</button>
                <button type="button" className="alt" onClick={() => decide(pend.id, "Revisi")} style={ALT}>Minta revisi</button>
                <button type="button" className="alt" onClick={() => decide(pend.id, "Ditolak")} style={ALT}>Tolak</button>
              </div>
            </> : gateJobs.length === 0 && <>
              <p style={{ ...P0, fontSize: 18 }}>Tidak ada yang menunggu keputusanmu.</p>
              {decided.map(([id, x]) => (
                <div key={id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, borderTop: "1px solid var(--line)", padding: "10px 0" }}>
                  <span>{x.d} · {fmtTime(x.t)}</span>
                  <button type="button" className="alt" onClick={() => undo(id)} style={{ ...ALT, minHeight: 40, padding: "6px 12px", fontSize: 14 }}>Batalkan</button>
                </div>
              ))}
            </>}
          </>}

          {f === 2 && <>
            <h2 style={H2}>Hasil klip</h2>
            {all.filter(j => j.hasil.length > 0 && j.tahap >= 3 && j.status !== "batal").map(j => (
              <div key={j.id} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <p style={P0}><span style={{ fontWeight: 600 }}>{j.nama}</span> · {j.hasil.length} klip · {j.tahap === 3 ? "menunggu cek akhir" : "disetujui"}</p>
                <HasilKlip hasil={j.hasil} urlKlip={urlKlip} />
              </div>))}
            {!all.some(j => j.hasil.length > 0 && j.tahap >= 3 && j.status !== "batal") && <p style={{ ...P0, color: "var(--soft)" }}>Belum ada klip yang selesai dirender. Klip muncul di sini setelah pekerja video selesai tahap produksi.</p>}
            <p style={P0}>Hasil kerja agen (teks) tersimpan di panel tiap karyawan dan di folder hasil di GitHub.</p>
            <a className="alt" href={HASIL_URL} target="_blank" rel="noopener noreferrer" style={{ ...ALT, display: "flex", alignItems: "center", textDecoration: "none" }}>Buka folder hasil di GitHub</a>
            <button type="button" className="main" onClick={() => go(4)} style={{ ...MAIN, marginTop: "auto" }}>Buat klip</button>
          </>}

          {f === 1 && <>
            <h2 style={H2}>Tim</h2>
            <ul style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", maxHeight: 360, overflowY: "auto" }}>
              {AGENTS.map(a => {
                const s = sim.state[a.id]; const st = s === "Sudah pulang" || s === "Belum masuk" ? "Bekerja" : s;
                return <li key={a.id} style={{ borderBottom: "1px solid var(--line)" }}><a href={"/kantor?agen=" + a.id} style={{ display: "flex", flexDirection: "column", padding: "12px 0", textDecoration: "none" }} aria-label={"Beri tugas ke " + a.name}><span style={{ fontWeight: 600 }}>{a.name} <span style={{ fontWeight: 400, color: "var(--soft)" }}>· {a.role}</span></span><span style={{ color: "var(--soft)" }}>{st} · beri tugas</span></a></li>;
              })}
            </ul>
            <a className="main" href="/kantor" style={{ ...MAIN, marginTop: "auto" }}>Beri tugas di kantor</a>
          </>}

          {f === 0 && <>
            <h2 style={H2}>Saldo</h2>
            <p style={{ ...P0, fontFamily: OVP, fontWeight: 700, fontSize: 28, lineHeight: 1.2 }}>Segera hadir</p>
            <p style={P0}>Bayar per pemakaian, tanpa langganan bulanan. Saldo dan harga per klip akan tampil di sini setelah pembayaran diaktifkan.</p>
            <button type="button" disabled style={{ ...MAIN, marginTop: "auto", opacity: 0.5, cursor: "not-allowed" }}>Isi saldo (belum aktif)</button>
          </>}

          {f === 6 && (job ? <>
            <div><h2 style={H2}>{job.nama}</h2><p style={{ margin: "4px 0 0", color: "var(--soft)" }}>{job.jumlah} klip · {STATUS_LABEL[job.status]}</p></div>
            <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 10 }}>
              {STAGES.map((label, i) => { const done = i < job.tahap || job.status === "selesai", nowS = i === job.tahap && !done; return (
                <li key={label} style={{ display: "flex", alignItems: "center", gap: 12, fontWeight: nowS ? 600 : 400 }}>
                  <span aria-hidden="true" style={{ flex: "none", boxSizing: "border-box", width: 26, height: 26, borderRadius: "50%", border: `2px solid ${done ? "#1C8A9A" : nowS ? "#FFC53D" : "var(--soft)"}`, background: done ? "#1C8A9A" : nowS ? "#FFC53D" : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>{done && <svg viewBox="0 0 14 14" style={{ width: 14, height: 14, fill: "none", stroke: "#fff", strokeWidth: 2.4 }}><path d="M2 7.5l3.5 3.5L12 3.5" /></svg>}</span>
                  <span style={{ flex: 1 }}>{label}</span>
                  <span style={{ fontSize: 14, fontWeight: 400, color: "var(--soft)" }}>{nowS ? STATUS_LABEL[job.status] : done ? "Selesai" : ""}</span>
                </li>); })}
            </ol>
            {job.usulan.length > 0 && <DaftarKlip klip={job.usulan} />}
            {job.hasil.length > 0 && <HasilKlip hasil={job.hasil} urlKlip={urlKlip} />}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {job.status === "gagal" && <button type="button" className="main" onClick={() => void aksi(job.id, "ulangi")} style={{ ...MAIN, minHeight: 48, padding: "0 16px", fontSize: 16 }}>Ulangi</button>}
              {job.status === "menunggu" && GERBANG.includes(job.tahap) && <>
                <button type="button" className="main" onClick={() => void aksi(job.id, "setujui")} style={{ ...MAIN, minHeight: 48, padding: "0 16px", fontSize: 16 }}>Setujui</button>
                <button type="button" className="alt" onClick={() => void aksi(job.id, "revisi")} style={{ ...ALT, minHeight: 48 }}>Revisi</button>
                <button type="button" className="alt" onClick={() => void aksi(job.id, "tolak")} style={{ ...ALT, minHeight: 48 }}>Tolak</button>
              </>}
              {job.status === "berjalan" && !GERBANG.includes(job.tahap) && job.tahap < 4 && <button type="button" className="alt" onClick={() => void aksi(job.id, "maju")} style={{ ...ALT, minHeight: 48 }}>Tandai tahap ini selesai</button>}
              {(job.status === "berjalan" || job.status === "menunggu") && <button type="button" className="alt" onClick={() => void aksi(job.id, "jeda")} style={{ ...ALT, minHeight: 48 }}>Jeda</button>}
              {job.status === "jeda" && <button type="button" className="main" onClick={() => void aksi(job.id, "lanjut")} style={{ ...MAIN, minHeight: 48, padding: "0 16px", fontSize: 16 }}>Lanjutkan</button>}
              {job.status !== "batal" && job.status !== "selesai" && <button type="button" className="alt" onClick={() => void aksi(job.id, "batal")} style={{ ...ALT, minHeight: 48 }}>Batalkan</button>}
            </div>
            <div style={{ marginTop: "auto" }}>
              <p style={{ margin: "0 0 6px", fontWeight: 600 }}>Catatan kejadian</p>
              <ul style={{ margin: 0, padding: 0, listStyle: "none", maxHeight: 120, overflowY: "auto", fontSize: 14, color: "var(--soft)" }}>
                {job.log.slice().reverse().slice(0, 8).map((l, i) => <li key={i}><span style={{ fontVariantNumeric: "tabular-nums" }}>{fmtTime(new Date(l.t + 7 * 3600000).getUTCHours() * 60 + new Date(l.t + 7 * 3600000).getUTCMinutes())}</span> {l.teks}</li>)}
              </ul>
              <p style={{ margin: "8px 0 0", fontSize: 12, color: "var(--soft)" }}>Disimpan di {simpanDi === "akun" ? "akunmu" : "perangkat ini"}.{dbNote ? " " + dbNote : ""}</p>
            </div>
          </> : <><h2 style={H2}>Pekerjaan</h2><p style={P0}>Belum ada pekerjaan berjalan.</p></>)}
        </section>
      </main>

      <section aria-labelledby="st" style={{ position: "relative", display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 32px", padding: "12px clamp(16px, 4vw, 64px) 14px", background: "var(--ground)", color: "#F4F7FB" }}>
        <div style={{ flex: "1 0 225px" }}><h2 id="st" style={{ margin: 0, fontFamily: OVP, fontWeight: 900, fontSize: 24, lineHeight: 1.15 }}>Status pengerjaan</h2><p style={{ margin: "4px 0 0", fontSize: 15, lineHeight: 1.4 }}>{jobs.length ? jobs.length + " pekerjaan" + (waiting ? ", " + waiting + " menunggu kamu" : " berjalan lancar") : "Belum ada pekerjaan. Buat dari lantai 4."}</p></div>
        <div style={{ flex: "999 1 640px", minWidth: 0, overflowX: "auto" }}><div style={{ position: "relative", minWidth: 720, height: 116 }}>
          <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: 74, height: 12, background: "var(--road)" }} />
          <ol style={{ position: "absolute", left: 0, right: 0, top: 74, margin: 0, padding: 0, listStyle: "none", display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))" }}>
            {STAGES.map(label => <li key={label} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, fontSize: 15, fontWeight: 500 }}><span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: "50%", background: "#F4F7FB" }} />{label}</li>)}
          </ol>
          {jobs.map(j => {
            const peers = jobs.filter(k => k.tahap === j.tahap), q = peers.indexOf(j), on6 = f === 6 && job?.id === j.id;
            return (
              <button key={j.id} type="button" className="van" aria-pressed={on6} aria-label={j.nama + ", tahap " + STAGES[j.tahap] + ", " + STATUS_LABEL[j.status]} onClick={() => { setJobId(j.id); setF(6); }} style={{ position: "absolute", left: (j.tahap + 0.5) * 20 + "%", top: 2, width: 116, height: 78, marginLeft: -58 + (q - (peers.length - 1) / 2) * Math.min(104, 210 / peers.length), padding: 0, border: 0, background: "transparent", color: "#F4F7FB", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", transition: "left .8s cubic-bezier(.5,0,.2,1), margin-left .4s" }}>
                <span style={{ maxWidth: 116, padding: "1px 6px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 14, fontWeight: 600, lineHeight: 1.3, background: on6 ? "#FFC53D" : "transparent", color: on6 ? "#14213A" : "#F4F7FB" }}>{j.nama}</span>
                <svg aria-hidden="true" viewBox="0 0 96 54" style={{ display: "block", width: 92, height: 52 }}><path d="M4 4h58v38H4z" style={{ fill: j.status === "menunggu" ? "#FFC53D" : j.status === "jeda" ? "#9AA5B1" : j.tahap === 4 ? "#8FD19E" : "#5DB9C7" }} /><path d="M64 14h16l12 14v14H64z" style={{ fill: "#F4F7FB" }} /><path d="M69 18h9l8 10H69z" style={{ fill: "#1B2A48" }} /><path d="M24 14l18 9-18 9z" style={{ fill: "#14213A" }} /><circle cx="22" cy="44" r="8" style={{ fill: "#0B1226" }} /><circle cx="74" cy="44" r="8" style={{ fill: "#0B1226" }} /><circle cx="22" cy="44" r="3" style={{ fill: "#C9D3E6" }} /><circle cx="74" cy="44" r="3" style={{ fill: "#C9D3E6" }} /></svg>
              </button>
            );
          })}
        </div></div>
      </section>
    </div>
  );
}
