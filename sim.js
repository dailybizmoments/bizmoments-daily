// Mesin simulasi bersama (dashboard 2D & kantor 3D). Bergantung pada AGENTS, SIM, INITIAL_PRESENT dari agents.js.
// Keadaan kantor dihitung ulang dari: jadwal SIM + keputusan Owner + jam saat ini.
const SimEngine = (() => {
  const DAY_START = 510, DAY_END = 1080, URGENT_AFTER = 60;
  const agent = id => AGENTS.find(a => a.id === id);

  function approvedAt(dec, now, g){
    for (const id of [g, g + "-r"]) { const x = dec[id]; if (x && x.d === "Disetujui" && x.t <= now) return x.t; }
    return null;
  }

  function buildEvents(dec, now){
    const ev = [];
    SIM.forEach(e => {
      if (e.after) { const a = approvedAt(dec, now, e.after); if (a == null) return; ev.push({ ...e, t: a + e.dt }); }
      else ev.push({ ...e });
    });
    Object.entries(dec).forEach(([id, x]) => {
      if (x.t > now) return;
      const base = SIM.find(e => e.id === id) || ev.find(e => e.id === id);
      if (!base) return;
      const who = base.who, nm = agent(who).name, label = base.approve.replace(/^\(Revisi\) /, "").slice(0, 50);
      ev.push({ t: x.t, owner: true, log: `Owner: ${x.d} — ${label}…`,
        who, state: x.d === "Disetujui" ? "Bekerja" : x.d === "Revisi" ? "Merevisi" : "Istirahat" });
      if (x.d === "Revisi" && !id.endsWith("-r")) {
        ev.push({ t: x.t + 60, who, state: "Menunggu Owner", log: `${nm}: revisi selesai, diajukan ulang`, id: id + "-r", approve: "(Revisi) " + base.approve });
      }
    });
    return ev.sort((a, b) => a.t - b.t);
  }

  // -> { state:{id:teks}, waiting:Set(id agen), logs:[{t,text}], pending:[{id,who,t,text}] }
  function compute(dec, now){
    const state = {}, logs = [], pending = [];
    AGENTS.forEach(a => state[a.id] = INITIAL_PRESENT.includes(a.id) ? "Istirahat" : "Belum masuk");
    buildEvents(dec, now).filter(e => e.t <= now).forEach(e => {
      if (e.who) state[e.who] = e.state;
      if (e.log) logs.push({ t: e.t, text: e.log });
      if (e.approve && !(dec[e.id] && dec[e.id].t <= now)) pending.push({ id: e.id, who: e.who, t: e.t, text: e.approve });
    });
    const waiting = new Set(pending.map(p => p.who));
    if (now >= DAY_END) AGENTS.forEach(a => { if (!waiting.has(a.id)) state[a.id] = "Sudah pulang"; });
    return { state, waiting, logs, pending };
  }

  return { DAY_START, DAY_END, URGENT_AFTER, compute };
})();
