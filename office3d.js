import * as THREE from "three";
import { OrbitControls } from "./vendor/three/OrbitControls.js";

/* ---------- Pembantu DOM & data bersama dengan dashboard 2D ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = m => String(Math.floor(m / 60)).padStart(2, "0") + "." + String(m % 60).padStart(2, "0");
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };
const byId = id => AGENTS.find(a => a.id === id);
const { DAY_START, DAY_END, URGENT_AFTER } = SimEngine;

/* ---------- Renderer ---------- */
const canvas = $("#scene");
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); }
catch (e) { $("#nogl").hidden = false; throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0c1116);
scene.fog = new THREE.Fog(0x0c1116, 38, 70);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
camera.position.set(-1, 22, 27);
const controls = new OrbitControls(camera, canvas);
controls.target.set(-1, 0, 2);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI / 2.15;
controls.minDistance = 6; controls.maxDistance = 80;

scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x1b2a33, 1.1));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(-10, 22, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 16, bottom: -16, near: 1, far: 60 });
scene.add(sun);

/* ---------- Bahan & pembantu ---------- */
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...o });
function box(w, h, d, color, x, y, z, parent = scene, o = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, o));
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function textSprite(draw, w, h, scale) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(scale, scale * h / w, 1);
  sp.userData.redraw = (...a) => { const g = c.getContext("2d"); g.clearRect(0, 0, w, h); draw(g, w, h, ...a); tex.needsUpdate = true; };
  return sp;
}
function pill(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

/* ---------- Lantai, dinding, zona ---------- */
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 28), mat(0x16222a));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const grid = new THREE.GridHelper(40, 40, 0x24343e, 0x1c2a33); grid.position.y = 0.01; scene.add(grid);
box(40, 3, 0.3, 0x1f2d36, 0, 1.5, -14, scene);                // dinding belakang
box(0.3, 3, 28, 0x1f2d36, -20, 1.5, 0, scene);                 // dinding kiri
for (let i = 0; i < 5; i++) box(3.2, 1.6, 0.1, 0x7fd0ff, -14 + i * 7, 1.7, -13.8, scene, { emissive: 0x2a6f99, emissiveIntensity: 0.7 }); // jendela

const ZONES = {
  "Ruang Pimpinan":      { c: [-10, -7],  size: [9, 6.5], color: 0x2a2433 },
  "Riset":               { c: [10, -7],   size: [9, 6.5], color: 0x1d3140 },
  "Produksi":            { c: [-9, 2.5],  size: [14, 6.5], color: 0x2a2a1e },
  "Tinjau & QA":         { c: [10, 2.5],  size: [9, 6.5], color: 0x2e2a1a },
  "Tayang & Distribusi": { c: [0, 10.5],  size: [20, 6], color: 0x1d2c24 },
};
Object.entries(ZONES).forEach(([name, z]) => {
  const p = box(z.size[0], 0.12, z.size[1], z.color, z.c[0], 0.06, z.c[1], scene);
  p.castShadow = false;
  const lab = textSprite((g, w, h) => { g.fillStyle = "#9db6c4"; g.font = "700 44px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(name.toUpperCase(), w / 2, h / 2); }, 640, 80, 6.4);
  lab.userData.redraw(); lab.position.set(z.c[0], 0.5, z.c[1] - z.size[1] / 2 + 0.4); scene.add(lab);
});
// Area istirahat (lounge) di tengah: sofa & meja kopi
box(6, 0.12, 4, 0x2b3a44, 0, 0.06, -6.5, scene).castShadow = false;
box(3.2, 0.6, 1, 0x4a5d6a, 0, 0.3, -8, scene); box(3.2, 0.9, 0.3, 0x4a5d6a, 0, 0.75, -8.4, scene);
box(1.4, 0.35, 0.9, 0x8a6d4b, 0, 0.18, -6.3, scene);
const loungeLabel = textSprite((g, w, h) => { g.fillStyle = "#9db6c4"; g.font = "700 44px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("LOUNGE", w / 2, h / 2); }, 640, 80, 4);
loungeLabel.userData.redraw(); loungeLabel.position.set(0, 0.5, -4.7); scene.add(loungeLabel);
// Pintu masuk
box(3, 0.05, 1.2, 0x3a4a55, 0, 0.03, 13, scene).castShadow = false;   // keset pintu masuk

/* ---------- Meja, kursi, monitor ---------- */
const DESK_SLOTS = {   // posisi meja per agen (x, z) — agen berdiri di depan meja (z lebih besar)
  arya: [-10, -8.2], nadia: [10, -8.2],
  bayu: [-13, 1.6], sinta: [-9, 1.6], reza: [-5, 1.6],
  wulan: [10, 1.6],
  galih: [-6, 9.6], dinda: [0, 9.6], putri: [6, 9.6],
};
const seat = {};
AGENTS.forEach(a => {
  const [x, z] = DESK_SLOTS[a.id];
  box(2.4, 0.12, 1.2, 0xb08a62, x, 0.95, z);                       // meja
  box(0.14, 0.95, 0.9, 0x6b5238, x - 1.0, 0.47, z); box(0.14, 0.95, 0.9, 0x6b5238, x + 1.0, 0.47, z);
  box(1.0, 0.7, 0.06, 0x111418, x, 1.4, z - 0.3);                   // monitor
  box(0.9, 0.6, 0.02, new THREE.Color(a.color), x, 1.4, z - 0.26, scene, { emissive: new THREE.Color(a.color), emissiveIntensity: 0.55 }).castShadow = false;
  box(0.1, 0.3, 0.1, 0x111418, x, 1.12, z - 0.3);
  box(0.8, 0.12, 0.8, 0x2a3640, x, 0.55, z + 1.25);                  // kursi
  seat[a.id] = new THREE.Vector3(x, 0, z + 1.25);
});

/* ---------- Karakter agen ---------- */
const DOOR = new THREE.Vector3(0, 0, 13);
const LOUNGE = AGENTS.map((_, i) => new THREE.Vector3(-3.6 + (i % 5) * 1.8, 0, -5.4 + Math.floor(i / 5) * 1.6));
const ABSENT = ["Belum masuk", "Sudah pulang"];
const actors = {};
AGENTS.forEach((a, i) => {
  const g = new THREE.Group(); g.userData.agentId = a.id;
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.55, 6, 14), mat(new THREE.Color(a.color)));
  body.position.y = 0.72; body.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 20, 16), mat(0xf0c9a4));
  head.position.y = 1.55; head.castShadow = true;
  const eyeM = new THREE.MeshBasicMaterial({ color: 0x111111 });
  [-0.09, 0.09].forEach(dx => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), eyeM); e.position.set(dx, 1.58, 0.22); g.add(e); });
  const label = textSprite((gx, w, h, name, status, wait) => {
    gx.fillStyle = "#0b0f13e6"; pill(gx, 6, 6, w - 12, h - 12, 40); gx.fill();
    gx.lineWidth = 6; gx.strokeStyle = wait ? "#ff6a3d" : "#2a323b"; gx.stroke();
    gx.textAlign = "center"; gx.fillStyle = "#fff"; gx.font = "700 46px system-ui,sans-serif"; gx.fillText(name, w / 2, 64);
    gx.fillStyle = wait ? "#ffb59d" : "#9aa5b1"; gx.font = "500 34px system-ui,sans-serif"; gx.fillText(status, w / 2, 108);
  }, 420, 140, 3.1);
  label.position.y = 2.75;
  const bang = textSprite((gx, w, h) => { gx.fillStyle = "#ff6a3d"; gx.beginPath(); gx.arc(w / 2, h / 2, w / 2 - 4, 0, 7); gx.fill(); gx.fillStyle = "#fff"; gx.font = "800 70px system-ui,sans-serif"; gx.textAlign = "center"; gx.textBaseline = "middle"; gx.fillText("!", w / 2, h / 2 + 3); }, 100, 100, 0.7);
  bang.userData.redraw(); bang.position.y = 3.7; bang.visible = false;
  g.add(body, head, label, bang);
  g.position.copy(DOOR); g.visible = false; scene.add(g);
  actors[a.id] = { g, body, head, label, bang, status: "", wait: false, target: DOOR.clone(), placed: false, walking: false, idx: i };
});

function setActor(id, status, wait) {
  const A = actors[id];
  if (A.status !== status || A.wait !== wait) {
    A.status = status; A.wait = wait;
    A.label.userData.redraw(byId(id).name, status, wait);
    A.bang.visible = wait;
  }
  const absent = ABSENT.includes(status);
  A.absent = absent;
  A.target = absent ? DOOR : status === "Istirahat" ? LOUNGE[A.idx] : seat[id];
  if (!A.placed) { A.g.position.copy(A.target); A.placed = true; A.g.visible = !absent; }
  if (!absent) A.g.visible = true;
}

/* ---------- Status & keputusan Owner (dibagikan dengan dashboard 2D lewat localStorage) ---------- */
let now = DAY_START, playing = false, speed = 1, tick, selected = null;
let decisions = store.get("decisions", {});
let snap = SimEngine.compute(decisions, now);

function refresh() {
  snap = SimEngine.compute(decisions, now);
  AGENTS.forEach(a => setActor(a.id, snap.state[a.id], snap.waiting.has(a.id)));
  $("#clock").textContent = fmt(now);
  $("#timeSlider").value = now;
  $("#phase").textContent = now < DAY_START + 30 ? "Persiapan" : now < DAY_END ? "Jam kerja" : "Selesai";
  const p = snap.pending;
  $("#pendingCount").textContent = p.length;
  $("#pending").innerHTML = p.length ? p.map(x => pendHtml(x)).join("") : '<p class="muted">Tidak ada.</p>';
  $("#log").innerHTML = snap.logs.length ? snap.logs.slice(-8).reverse().map(l => `<li><b>${fmt(l.t)}</b>${esc(l.text)}</li>`).join("") : '<li class="muted">Belum ada aktivitas.</li>';
  document.querySelectorAll("#pending button, #agentPanel button[data-d]").forEach(b => b.onclick = () => decide(b.dataset.id, b.dataset.d));
  renderPanel();
}
function pendHtml(x, urgentLabel = true) {
  const late = now - x.t >= URGENT_AFTER;
  return `<div class="pend${late ? " urgent" : ""}"><b>${esc(byId(x.who).name)}</b> · ${fmt(x.t)}${late && urgentLabel ? " · mendesak" : ""}<br>${esc(x.text)}<div class="act"><button class="btn ok" data-id="${esc(x.id)}" data-d="Disetujui">Setujui</button><button class="btn" data-id="${esc(x.id)}" data-d="Revisi">Revisi</button><button class="btn" data-id="${esc(x.id)}" data-d="Ditolak">Tolak</button></div></div>`;
}
function decide(id, d) { decisions[id] = { d, t: now }; store.set("decisions", decisions); refresh(); }

function renderPanel() {
  const el = $("#agentPanel");
  document.body.classList.toggle("has-agent", !!selected);
  if (!selected) { el.hidden = true; return; }
  const a = byId(selected), st = snap.state[a.id], mine = snap.pending.filter(x => x.who === a.id);
  el.hidden = false;
  el.innerHTML = `<button class="btn close" id="closeAgent" aria-label="Tutup">×</button><h2>${esc(a.name)}</h2><div class="role">${esc(a.role)}</div>
    <span class="st${snap.waiting.has(a.id) ? " wait" : ""}">${esc(st)}</span>
    <p>${esc(a.desc)}</p><p><b>Output:</b> ${esc(a.output)}</p><p><b>Standar:</b> ${esc(a.standard)}</p>
    ${mine.map(x => pendHtml(x, false)).join("")}`;
  $("#closeAgent").onclick = () => select(null);
  el.querySelectorAll("button[data-d]").forEach(b => b.onclick = () => decide(b.dataset.id, b.dataset.d));
}
function select(id) { selected = id; renderPanel(); }

/* ---------- Kontrol waktu ---------- */
function toggle(on) { playing = on ?? !playing; $("#play").textContent = playing ? "❚❚" : "▶"; clearInterval(tick); if (playing) tick = setInterval(step, 800 / speed); }
function step() { now = Math.min(now + 5, DAY_END); refresh(); if (now >= DAY_END) toggle(false); }
$("#play").onclick = () => { if (now >= DAY_END) now = DAY_START; toggle(); };
$("#speed").onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; $("#speed").textContent = speed + "×"; if (playing) toggle(true); };
$("#timeSlider").oninput = e => { now = +e.target.value; refresh(); };
$("#resetSim").onclick = () => { decisions = {}; store.set("decisions", decisions); now = DAY_START; toggle(false); selected = null; Object.values(actors).forEach(A => A.placed = false); refresh(); };

/* ---------- Klik agen ---------- */
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
let downAt = null;
function pick(e) {
  const r = canvas.getBoundingClientRect();
  mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const hit = ray.intersectObjects(Object.values(actors).filter(A => A.g.visible).map(A => A.g), true)[0];
  if (!hit) return null;
  let o = hit.object; while (o && !o.userData.agentId) o = o.parent;
  return o ? o.userData.agentId : null;
}
canvas.addEventListener("pointerdown", e => { downAt = [e.clientX, e.clientY]; });
canvas.addEventListener("pointerup", e => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return; // seret = putar kamera
  select(pick(e));
});
canvas.addEventListener("pointermove", e => { if (e.buttons === 0) canvas.style.cursor = pick(e) ? "pointer" : "grab"; });

/* ---------- Loop animasi ---------- */
let last = performance.now(), elapsed = 0;
function frame() {
  const nowMs = performance.now(), dt = Math.min((nowMs - last) / 1000, 0.1); last = nowMs; elapsed += dt; const t = elapsed;
  Object.entries(actors).forEach(([id, A]) => {
    const d = A.target.clone().sub(A.g.position); d.y = 0;
    const dist = d.length();
    A.walking = dist > 0.05;
    if (A.walking) {
      d.normalize(); A.g.position.addScaledVector(d, Math.min(dist, 3.4 * dt));
      A.g.rotation.y = Math.atan2(d.x, d.z);
      A.body.position.y = 0.72 + Math.abs(Math.sin(t * 11)) * 0.1;
    } else {
      A.body.position.y = 0.72 + Math.sin(t * 2 + A.idx) * 0.015;
      const sitting = !A.absent && A.status !== "Istirahat";
      A.g.rotation.y = sitting ? Math.PI : 0;           // menghadap meja / menghadap kamera
      if (A.absent) A.g.visible = false;
    }
    A.head.position.y = A.body.position.y + 0.83;
    if (A.bang.visible) A.bang.position.y = 3.7 + Math.sin(t * 5) * 0.12;
    const hl = id === selected ? 1.12 : 1; A.body.scale.setScalar(hl); A.head.scale.setScalar(hl);
  });
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  if (w < 820) { camera.position.set(-1, 40, 42); }
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();
refresh();
window.__office = { actors, get now() { return now; }, camera };   // untuk pengujian
requestAnimationFrame(frame);
