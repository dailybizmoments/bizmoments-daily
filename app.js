const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = m => String(Math.floor(m/60)).padStart(2,"0") + "." + String(m%60).padStart(2,"0");
const store = { get:(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}}, set:(k,v)=>localStorage.setItem(k,JSON.stringify(v)) };
const byId = id => AGENTS.find(a => a.id === id);

/* ---------- Simulasi kantor ---------- */
const DAY_START = 510, DAY_END = 1080, URGENT_AFTER = 60;
// Tata letak denah: x = pusat zona (%), y = baris label zona (%), agen di bawah label, tersebar rata.
const ZONES = { "Ruang Pimpinan":[22,6], "Riset":[72,6], "Produksi":[30,36], "Tinjau & QA":[72,36], "Tayang & Distribusi":[50,64] };
const SPREAD = 22; // jarak antar agen dalam satu zona (%)
const office = $("#office");
Object.entries(ZONES).forEach(([n,[x,y]]) => office.insertAdjacentHTML("beforeend", `<div class="zone" style="left:${x}%;top:${y}%">${n}</div>`));
const perZone = {};
AGENTS.forEach(a => (perZone[a.zone] = perZone[a.zone] || []).push(a));
Object.entries(perZone).forEach(([z, list]) => list.forEach((a, i) => {
  const [x, y] = ZONES[z];
  a._x = x + (i - (list.length - 1) / 2) * SPREAD; a._y = y + 17;
}));
AGENTS.forEach(a => {
  office.insertAdjacentHTML("beforeend", `<div class="agent" id="ag-${a.id}" style="left:${a._x}%;top:${a._y}%"><span class="st">Belum masuk</span><span class="nm">${esc(a.name)}</span></div>`);
  $("#ag-"+a.id).onclick = () => showAgent(a);
});

let now = DAY_START, playing = false, speed = 1, tick;
let decisions = store.get("decisions", {});   // { idGerbang: {d:"Disetujui|Revisi|Ditolak", t:menit} }
const saveDec = () => store.set("decisions", decisions);

function approvedAt(g){
  for (const id of [g, g+"-r"]) { const x = decisions[id]; if (x && x.d === "Disetujui" && x.t <= now) return x.t; }
  return null;
}
// Susun semua kejadian yang berlaku pada keadaan keputusan Owner saat ini.
function buildEvents(){
  const ev = [];
  SIM.forEach(e => {
    if (e.after) { const a = approvedAt(e.after); if (a == null) return; ev.push({ ...e, t: a + e.dt }); }
    else ev.push({ ...e });
  });
  Object.entries(decisions).forEach(([id, x]) => {
    if (x.t > now) return;
    const base = SIM.find(e => e.id === id) || ev.find(e => e.id === id);
    if (!base) return;
    const who = base.who, nm = byId(who).name, label = base.approve.replace(/^\(Revisi\) /,"").slice(0,50);
    ev.push({ t:x.t, owner:true, log:`Owner: ${x.d} — ${label}…`,
      who, state: x.d === "Disetujui" ? "Bekerja" : x.d === "Revisi" ? "Merevisi" : "Istirahat" });
    if (x.d === "Revisi" && !id.endsWith("-r")) {
      ev.push({ t:x.t + 60, who, state:"Menunggu Owner", log:`${nm}: revisi selesai, diajukan ulang`, id:id+"-r", approve:"(Revisi) "+base.approve });
    }
  });
  return ev.sort((a, b) => a.t - b.t);
}

function render(){
  const ev = buildEvents().filter(e => e.t <= now);
  const state = {};
  AGENTS.forEach(a => state[a.id] = INITIAL_PRESENT.includes(a.id) ? "Istirahat" : "Belum masuk");
  const logs = [], pending = [];
  ev.forEach(e => {
    if (e.who) state[e.who] = e.state;
    if (e.log) logs.push({ t:e.t, text:e.log });
    if (e.approve && !(decisions[e.id] && decisions[e.id].t <= now)) pending.push({ id:e.id, who:e.who, t:e.t, text:e.approve });
  });
  const waiting = new Set(pending.map(p => p.who));
  if (now >= DAY_END) AGENTS.forEach(a => { if (!waiting.has(a.id)) state[a.id] = "Sudah pulang"; });
  AGENTS.forEach(a => setState(a.id, state[a.id], waiting.has(a.id)));
  $("#clock").textContent = fmt(now);
  $("#timeSlider").value = now;
  $("#phase").textContent = now < DAY_START + 30 ? "Persiapan" : now < DAY_END ? "Jam kerja" : "Selesai";
  renderPending(pending); renderLog(logs);
}
function setState(id, st, alert){
  const el = $("#ag-"+id); el.querySelector(".st").textContent = st; el.classList.toggle("alert", !!alert);
  const cs = $("#cs-"+id); if (cs) { cs.textContent = (st === "Belum masuk" || st === "Sudah pulang" ? "○ " : "● ") + (st === "Belum masuk" ? "Belum masuk / sudah pulang" : st); cs.classList.toggle("wait", !!alert); }
}
const waitText = m => m < 60 ? m+" mnt" : Math.floor(m/60)+" jam"+(m%60 ? " "+(m%60)+" mnt" : "");
function pendHtml(p, extra){
  return `<div class="pend${extra ? " urgent" : ""}"><b>${esc(byId(p.who).name)}</b> · ${fmt(p.t)}${extra ? " · menunggu "+waitText(now-p.t) : ""}<br>${esc(p.text)}<div class="act"><button class="btn ok" data-id="${esc(p.id)}" data-d="Disetujui">Setujui</button><button class="btn" data-id="${esc(p.id)}" data-d="Revisi">Revisi</button><button class="btn" data-id="${esc(p.id)}" data-d="Ditolak">Tolak</button></div></div>`;
}
function renderPending(pending){
  const urgent = pending.filter(p => now - p.t >= URGENT_AFTER);
  $("#pendingCount").textContent = pending.length;
  $("#urgentCount").textContent = urgent.length;
  $("#pending").innerHTML = pending.length ? pending.map(p => pendHtml(p, false)).join("") : '<p class="muted">Tidak ada.</p>';
  $("#urgent").innerHTML = urgent.length ? urgent.map(p => pendHtml(p, true)).join("") : '<p class="muted">Aman, tidak ada yang mendesak.</p>';
  document.querySelectorAll("#pending button, #urgent button").forEach(b => b.onclick = () => decide(b.dataset.id, b.dataset.d));
}
function renderLog(logs){ $("#log").innerHTML = logs.length ? logs.slice().reverse().map(l=>`<li><b>${fmt(l.t)}</b>${esc(l.text)}</li>`).join("") : '<li class="muted">Belum ada aktivitas.</li>'; }
function decide(id, d){ decisions[id] = { d, t: now }; saveDec(); render(); }

function toggle(on){ playing = on ?? !playing; $("#play").textContent = playing ? "❚❚" : "▶"; clearInterval(tick); if (playing) tick = setInterval(step, 800/speed); }
function step(){ now = Math.min(now + 5, DAY_END); render(); if (now >= DAY_END) toggle(false); }
$("#play").onclick = () => { if (now >= DAY_END) now = DAY_START; toggle(); };
$("#speed").onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; $("#speed").textContent = speed+"×"; if (playing) toggle(true); };
$("#timeSlider").oninput = e => { now = +e.target.value; render(); };
$("#resetSim").onclick = () => { decisions = {}; saveDec(); now = DAY_START; toggle(false); render(); };

/* ---------- Alur ---------- */
$("#flow").innerHTML = FLOW.map(([id,a,b]) => id==="gate"
  ? `<div class="gate">${a}<small>${b}</small></div>`
  : `<div>${byId(id).name}<small>${a}</small></div>`).join("");

/* ---------- Karyawan ---------- */
$("#agents").innerHTML = AGENTS.map(a => `<div class="acard" data-id="${a.id}"><div class="ava" style="background:${esc(a.color)}">${esc(a.initial)}</div><div><b>${esc(a.name)}</b><div class="role">${esc(a.role)}</div><p>${esc(a.desc)}</p><div class="cst" id="cs-${a.id}"></div></div></div>`).join("");
document.querySelectorAll(".acard").forEach(c => c.onclick = () => showAgent(byId(c.dataset.id)));
render();
function showAgent(a){
  $("#dlgBody").innerHTML = `<h2>${esc(a.name)} — ${esc(a.role)}</h2><p>${esc(a.desc)}</p><p><b>Output wajib:</b> ${esc(a.output)}</p><p><b>Standar kerja:</b> ${esc(a.standard)}</p><b>Prompt siap pakai:</b><pre>${esc(a.prompt)}</pre><button class="btn" id="cp">Salin prompt</button> <button class="btn primary" id="use">Pakai di ruang perintah</button>`;
  $("#cp").onclick = () => navigator.clipboard.writeText(a.prompt);
  $("#use").onclick = () => { $("#agentSel").value = a.id; onAgent(); $("#dlg").close(); $("#input").scrollIntoView({behavior:"smooth"}); };
  $("#dlg").showModal();
}

/* ---------- Jabatan cadangan ---------- */
$("#backup").innerHTML = "<tr><th>Departemen</th><th>Jabatan cadangan</th><th>Dipanggil saat</th></tr>" + BACKUP_ROLES.map(r=>"<tr>"+r.map(c=>`<td>${esc(c)}</td>`).join("")+"</tr>").join("");

/* ---------- Akun ---------- */
let accounts = store.get("accounts", ACCOUNTS_DEFAULT);
const COLS = [["name","Akun"],["platform","Platform"],["niche","Niche"],["target","Target"],["time","Jam tayang"],["manager","Pengelola"],["health","Kesehatan"]];
function renderAcc(){
  $("#accounts").innerHTML = "<tr>"+COLS.map(c=>`<th>${c[1]}</th>`).join("")+"<th></th></tr>" +
    accounts.map((a,i)=>"<tr>"+COLS.map(([k])=>`<td><input data-i="${i}" data-k="${k}" value="${esc(a[k])}"></td>`).join("")+`<td><button class="btn" data-del="${i}">×</button></td></tr>`).join("");
  $("#accounts").querySelectorAll("input").forEach(el => el.onchange = () => { accounts[el.dataset.i][el.dataset.k] = el.value; store.set("accounts",accounts); });
  $("#accounts").querySelectorAll("[data-del]").forEach(b => b.onclick = () => { accounts.splice(+b.dataset.del,1); store.set("accounts",accounts); renderAcc(); });
}
$("#addAcc").onclick = () => { accounts.push({name:"@akun.baru",platform:"Instagram",niche:"",target:"",time:"",manager:"Galih",health:"Normal"}); store.set("accounts",accounts); renderAcc(); };
renderAcc();

/* ---------- Ruang perintah ---------- */
$("#agentSel").innerHTML = AGENTS.map(a=>`<option value="${a.id}">${a.name} — ${a.role}</option>`).join("");
function onAgent(){ $("#input").placeholder = `Contoh untuk ${byId($("#agentSel").value).name}: ${byId($("#agentSel").value).hint}`; }
$("#agentSel").onchange = onAgent; onAgent();
$("#server").value = store.get("server",""); $("#ownerKey").value = store.get("ownerKey","");
const base = () => $("#server").value.trim().replace(/\/$/,"");
$("#connect").onclick = async () => {
  store.set("server",$("#server").value.trim()); store.set("ownerKey",$("#ownerKey").value);
  $("#connStatus").textContent = "Menguji…";
  try { const r = await fetch(base()+"/ping",{headers:{"X-Owner-Key":$("#ownerKey").value}}); $("#connStatus").textContent = r.ok ? "Tersambung ✓" : "Ditolak ("+r.status+")"; }
  catch { $("#connStatus").textContent = "Gagal terhubung"; }
};
let history = store.get("history", []), lastAgent = null;
function renderHist(){ $("#history").innerHTML = history.length ? history.map((h,i)=>`<div class="hist" data-i="${i}"><b>${esc(h.name)}</b> · ${new Date(h.at).toLocaleString("id-ID")}</div>`).join("") : '<p class="muted">Belum ada pekerjaan.</p>';
  $("#history").querySelectorAll(".hist").forEach(d => d.onclick = () => { $("#output").textContent = history[d.dataset.i].out; lastAgent = history[d.dataset.i].id; }); }
renderHist();
$("#run").onclick = async () => {
  const a = byId($("#agentSel").value), input = $("#input").value.trim();
  if (!input) return alert("Isi bahan untuk agen dulu.");
  $("#run").disabled = true; $("#output").textContent = a.name + " sedang bekerja…";
  try {
    const r = await fetch(base()+"/run",{method:"POST",headers:{"Content-Type":"application/json","X-Owner-Key":$("#ownerKey").value},body:JSON.stringify({system:a.prompt,input})});
    const d = await r.json(); if (!r.ok) throw new Error(d.error || r.status);
    $("#output").textContent = d.text; lastAgent = a.id;
    history.unshift({id:a.id,name:a.name,at:Date.now(),out:d.text}); history = history.slice(0,30); store.set("history",history); renderHist();
  } catch(e) { $("#output").textContent = "Gagal: " + e.message + "\n(Periksa alamat server & kunci Owner.)"; }
  $("#run").disabled = false;
};
$("#copy").onclick = () => navigator.clipboard.writeText($("#output").textContent);
$("#forward").onclick = () => {
  const order = ["arya","nadia","bayu","sinta","reza","wulan","galih","dinda","putri"];
  const next = order[(order.indexOf(lastAgent)+1) % order.length];
  $("#input").value = $("#output").textContent; $("#agentSel").value = next; onAgent(); $("#input").scrollIntoView({behavior:"smooth"});
};
