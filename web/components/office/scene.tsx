"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { AGENTS } from "@/lib/agents";

type Api = { apply: (state: Record<string, string>, waiting: Set<string>) => void; select: (id: string | null) => void; setTime: (now: number, mood: "auto" | "day" | "night") => void };

type Props = { state: Record<string, string>; waiting: Set<string>; selected: string | null; now: number; onPick: (id: string | null) => void; onReady?: (ok: boolean) => void; quality?: "auto" | "lite" | "high"; mood?: "auto" | "day" | "night"; speed?: number; onChat?: (who: string, text: string) => void };

const ABSENT = ["Belum masuk", "Sudah pulang"];
const DESKS: Record<string, [number, number]> = {
  arya: [-10, -8.2], nadia: [10, -8.2], bayu: [-13, 1.6], sinta: [-9, 1.6], reza: [-5, 1.6], wulan: [10, 1.6], galih: [-6, 9.6], dinda: [0, 9.6], putri: [6, 9.6],
};
const ZONES: Record<string, { c: [number, number]; size: [number, number]; color: number }> = {
  "Ruang Pimpinan": { c: [-10, -7], size: [9, 6.5], color: 0x7a5a3e },
  Riset: { c: [10, -7], size: [9, 6.5], color: 0xcdbfa3 },
  Produksi: { c: [-9, 2.5], size: [14, 6.5], color: 0xc9a56f },
  "Tinjau & QA": { c: [10, 2.5], size: [9, 6.5], color: 0xd3c6a8 },
  "Tayang & Distribusi": { c: [-1, 10.5], size: [22, 6], color: 0xcfc3a6 },
  "Ruang Meeting": { c: [15.2, 10.65], size: [8.8, 6.3], color: 0x9a8a72 },
  Kantin: { c: [17.3, -3.4], size: [5.4, 18.7], color: 0xd9b98a },
  "Kantin Timur": { c: [-16.2, 10.6], size: [7.6, 6.2], color: 0xd9b98a },
};

// Gabungkan semua mesh statis yang bermaterial sama jadi satu (ribuan draw call -> puluhan).
function mergeStatic(scene: THREE.Scene, keep: Set<THREE.Object3D>, disposables: { dispose: () => void }[]) {
  scene.updateMatrixWorld(true);
  const groups = new Map<string, { mat: THREE.MeshStandardMaterial; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[]; shadow: boolean }>();
  scene.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || keep.has(o)) return;
    const mt = m.material as THREE.MeshStandardMaterial; if (Array.isArray(mt) || !mt.isMeshStandardMaterial || mt.map) return;
    const key = [mt.color.getHex(), mt.emissive.getHex(), mt.emissiveIntensity, mt.roughness, mt.metalness, mt.transparent, mt.opacity, mt.side, m.castShadow].join("|");
    let g = groups.get(key); if (!g) { g = { mat: mt, geos: [], meshes: [], shadow: m.castShadow }; groups.set(key, g); }
    const geo = m.geometry.clone(); geo.applyMatrix4(m.matrixWorld); g.geos.push(geo); g.meshes.push(m);
  });
  groups.forEach(g => {
    const merged = mergeGeometries(g.geos, false); g.geos.forEach(x => x.dispose());
    if (!merged) return;
    g.meshes.forEach(m => m.parent?.remove(m));
    const mesh = new THREE.Mesh(merged, g.mat); mesh.castShadow = g.shadow; mesh.receiveShadow = true; scene.add(mesh); disposables.push(merged);
  });
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rx = 1, ry = 1) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}
const concreteTex = () => canvasTex(256, 256, g => {
  g.fillStyle = "#9a9c9e"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) { const v = 120 + Math.random() * 60; g.fillStyle = `rgba(${v},${v},${v + 2},0.25)`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  g.strokeStyle = "rgba(60,62,64,0.35)"; g.lineWidth = 2; g.strokeRect(0, 0, 256, 256);
}, 31, 25);
const marbleTex = () => canvasTex(512, 512, g => {
  g.fillStyle = "#e8e2d4"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${150 + Math.random() * 60},${140 + Math.random() * 60},${120 + Math.random() * 50},0.06)`; g.fillRect(Math.random() * 512, Math.random() * 512, 3, 3); }
  g.strokeStyle = "rgba(150,140,125,0.22)"; g.lineWidth = 1.2;
  for (let k = 0; k < 9; k++) { g.beginPath(); let x = Math.random() * 512, y = 0; g.moveTo(x, y); while (y < 512) { x += (Math.random() - 0.5) * 40; y += 30 + Math.random() * 30; g.lineTo(x, y); } g.stroke(); }
  g.strokeStyle = "rgba(190,180,160,0.5)"; g.lineWidth = 2; g.strokeRect(0, 0, 512, 512);
}, 9, 7);

function faceTex(f: boolean, hairC: number, irisC: number, beard: boolean) {
  const W = 512, hex = (c: number) => "#" + c.toString(16).padStart(6, "0");
  return canvasTex(W, W, g => {
    const ex = [0.236 * W, 0.764 * W], ey = 0.42 * W;
    // pipi merona & bayangan halus
    if (f) { [0.15, 0.85].forEach(u => { const gr = g.createRadialGradient(u * W, 0.62 * W, 4, u * W, 0.62 * W, 70); gr.addColorStop(0, "rgba(235,120,120,0.30)"); gr.addColorStop(1, "rgba(235,120,120,0)"); g.fillStyle = gr; g.fillRect(0, 0, W, W); }); }
    ex.forEach((x, i) => {
      const dir = i === 0 ? -1 : 1;
      const sh = g.createRadialGradient(x, ey + 14, 6, x, ey + 14, 70); sh.addColorStop(0, "rgba(110,60,40,0.16)"); sh.addColorStop(1, "rgba(110,60,40,0)"); g.fillStyle = sh; g.fillRect(0, 0, W, W);
      g.save(); g.beginPath(); g.ellipse(x, ey, 44, 21, 0, 0, Math.PI * 2); g.clip();
      g.fillStyle = "#f4efe9"; g.fillRect(x - 50, ey - 30, 100, 60);
      const ig = g.createRadialGradient(x, ey, 2, x, ey, 21); ig.addColorStop(0, "#050302"); ig.addColorStop(0.35, hex(irisC)); ig.addColorStop(1, "#150d08"); g.fillStyle = ig; g.beginPath(); g.arc(x, ey, 21, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#050302"; g.beginPath(); g.arc(x, ey, 9, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(255,255,255,0.9)"; g.beginPath(); g.arc(x - 7, ey - 7, 4, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(x + 6, ey + 6, 2, 0, Math.PI * 2); g.fill();
      const lid = g.createLinearGradient(0, ey - 22, 0, ey - 4); lid.addColorStop(0, "rgba(60,30,20,0.55)"); lid.addColorStop(1, "rgba(60,30,20,0)"); g.fillStyle = lid; g.fillRect(x - 50, ey - 24, 100, 20);
      g.restore();
      g.strokeStyle = "rgba(25,15,10,0.95)"; g.lineWidth = f ? 5 : 3.5; g.beginPath(); g.ellipse(x, ey + 2, 44, 21, 0, Math.PI * 1.06, Math.PI * 1.94); g.stroke();
      g.lineWidth = 1.5; g.strokeStyle = "rgba(25,15,10,0.45)"; g.beginPath(); g.ellipse(x, ey - 6, 42, 24, 0, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      g.strokeStyle = "rgba(120,70,55,0.5)"; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, ey, 44, 21, 0, Math.PI * 0.12, Math.PI * 0.88); g.stroke();
      if (f) { g.strokeStyle = "rgba(20,12,8,0.9)"; g.lineWidth = 2; for (let k = 0; k < 7; k++) { const a = Math.PI * (1.12 + k * 0.1), px = x + Math.cos(a) * 44, py = ey + 2 + Math.sin(a) * 21; g.beginPath(); g.moveTo(px, py); g.lineTo(px + dir * 5 + Math.cos(a) * 9, py + Math.sin(a) * 12); g.stroke(); } }
      // alis
      g.strokeStyle = hex(hairC); g.lineCap = "round"; g.lineWidth = f ? 8 : 13;
      const bx0 = x - 50, bx1 = x + 50, by = 0.25 * W; g.beginPath(); g.moveTo(bx0, by + (i === 0 ? 8 : -2)); g.quadraticCurveTo(x, by - 16, bx1, by + (i === 0 ? -2 : 8)); g.stroke();
    });
    // hidung
    const nx = W / 2, ny = 0.6 * W;
    g.fillStyle = "rgba(110,60,40,0.28)"; [-1, 1].forEach(d => { g.beginPath(); g.ellipse(nx + d * 20, ny + 10, 9, 6, 0, 0, Math.PI * 2); g.fill(); });
    const nb = g.createLinearGradient(nx - 22, 0, nx + 22, 0); nb.addColorStop(0, "rgba(120,70,50,0.18)"); nb.addColorStop(0.5, "rgba(255,230,210,0.12)"); nb.addColorStop(1, "rgba(120,70,50,0.18)"); g.fillStyle = nb; g.fillRect(nx - 22, ey, 44, ny - ey);
    // bibir
    const mx = W / 2, my = 0.83 * W, lip = f ? "#c4506a" : "#a8605a";
    g.fillStyle = lip; g.beginPath(); g.moveTo(mx - 70, my); g.quadraticCurveTo(mx - 30, my - 20, mx, my - 12); g.quadraticCurveTo(mx + 30, my - 20, mx + 70, my); g.quadraticCurveTo(mx, my + 5, mx - 70, my); g.fill();
    g.fillStyle = f ? "#d8657f" : "#b97268"; g.beginPath(); g.moveTo(mx - 70, my); g.quadraticCurveTo(mx, my + 34, mx + 70, my); g.quadraticCurveTo(mx, my + 5, mx - 70, my); g.fill();
    g.strokeStyle = "rgba(70,25,25,0.8)"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(mx - 72, my); g.quadraticCurveTo(mx, my + 7, mx + 72, my); g.stroke();
    g.fillStyle = "rgba(255,255,255,0.28)"; g.beginPath(); g.ellipse(mx, my + 14, 22, 4, 0, 0, Math.PI * 2); g.fill();
    if (beard) { g.fillStyle = "rgba(40,30,25,0.18)"; g.fillRect(0, 0.74 * W, W, 0.26 * W); }
  });
}

const lerpColor = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);

function textSprite(draw: (g: CanvasRenderingContext2D, w: number, h: number, ...a: unknown[]) => void, w: number, h: number, scale: number) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(scale, (scale * h) / w, 1);
  const redraw = (...a: unknown[]) => { const g = c.getContext("2d")!; g.clearRect(0, 0, w, h); draw(g, w, h, ...a); tex.needsUpdate = true; };
  return { sp, redraw };
}

export function OfficeScene({ state, waiting, selected, now, onPick, onReady, quality: qmode = "auto", mood = "auto", speed = 1, onChat }: Props) {
  const speedRef = useRef(speed); useEffect(() => { speedRef.current = speed; }, [speed]);
  const chatRef = useRef(onChat); useEffect(() => { chatRef.current = onChat; }, [onChat]);
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const pickRef = useRef(onPick);

  useEffect(() => { pickRef.current = onPick; }, [onPick]);

  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    const nav = navigator as Navigator & { deviceMemory?: number };
    const weak = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4 || matchMedia("(pointer: coarse)").matches;
    const lite = qmode === "lite" || (qmode === "auto" && weak);
    try { renderer = new THREE.WebGLRenderer({ antialias: !lite, powerPreference: "high-performance" }); } catch { onReady?.(false); return; }
    onReady?.(true);
    renderer.setPixelRatio(lite ? 1 : Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = !lite;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (!lite) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; }
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b1230);
    scene.fog = new THREE.Fog(0x0b1230, 110, 230);
    const camera = new THREE.PerspectiveCamera(45, 1, 1, 400);
    const narrow = el.clientWidth < 820;
    camera.position.set(1, narrow ? 62 : 40, narrow ? 68 : 47);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(1, 0, 2);
    controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2.15; controls.minDistance = 5; controls.maxDistance = 130;

    if (!lite) { const pm = new THREE.PMREMGenerator(renderer); const envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environment = envTex; scene.environmentIntensity = 0.5; pm.dispose(); }
    const hemi = new THREE.HemisphereLight(0xfff1d6, 0x6b5a48, 1.15); scene.add(hemi);
    const warm = new THREE.AmbientLight(0xffd9a0, 0); scene.add(warm); // cahaya lampu ruangan di malam hari
    const starGeo = new THREE.BufferGeometry(); { const n = 260, arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) { arr[i * 3] = (Math.random() - 0.5) * 220; arr[i * 3 + 1] = 12 + Math.random() * 70; arr[i * 3 + 2] = -70 - Math.random() * 30; } starGeo.setAttribute("position", new THREE.BufferAttribute(arr, 3)); }
    const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }); const stars = new THREE.Points(starGeo, starMat); stars.visible = false; scene.add(stars);
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(-10, 22, 12); sun.castShadow = !lite; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 22, bottom: -22, near: 1, far: 80 });
    scene.add(sun);

    const disposables: { dispose: () => void }[] = [];
    const anim: ((t: number) => void)[] = [];
    const lampMeshes: THREE.Mesh[] = [], glows: { sp: THREE.Sprite; k: number }[] = [];
    const glowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!; const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, "rgba(255,226,150,1)"); gr.addColorStop(0.3, "rgba(255,200,110,0.45)"); gr.addColorStop(1, "rgba(255,190,90,0)"); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const addGlow = (x: number, y: number, z: number, size: number) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false })); sp.position.set(x, y, z); sp.scale.set(size, size, 1); sp.visible = false; scene.add(sp); glows.push({ sp, k: size }); };
    const mat = (color: THREE.ColorRepresentation, o: THREE.MeshStandardMaterialParameters = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...o }); disposables.push(m); return m; };
    const box = (w: number, h: number, d: number, color: THREE.ColorRepresentation, x: number, y: number, z: number, o: THREE.MeshStandardMaterialParameters = {}) => {
      const g = new THREE.BoxGeometry(w, h, d); disposables.push(g);
      const m = new THREE.Mesh(g, mat(color, o)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
    };

    // Helper bentuk
    const cyl = (rt: number, rb: number, h: number, color: THREE.ColorRepresentation, x: number, y: number, z: number, o: THREE.MeshStandardMaterialParameters = {}) => {
      const g = new THREE.CylinderGeometry(rt, rb, h, 24); disposables.push(g);
      const m = new THREE.Mesh(g, mat(color, o)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
    };
    const sph = (r: number, color: THREE.ColorRepresentation, x: number, y: number, z: number, sy = 1, o: THREE.MeshStandardMaterialParameters = {}) => {
      const g = new THREE.SphereGeometry(r, 14, 10); disposables.push(g);
      const m = new THREE.Mesh(g, mat(color, o)); m.position.set(x, y, z); m.scale.y = sy; m.castShadow = true; scene.add(m); return m;
    };
    const flat = (w: number, d: number, color: THREE.ColorRepresentation, x: number, y: number, z: number) => box(w, 0.1, d, color, x, y, z).castShadow = false;
    const plant = (x: number, z: number, k = 1) => {
      cyl(0.28 * k, 0.22 * k, 0.5 * k, 0x6b4a32, x, 0.25 * k, z);
      [[0, 0.85, 0, 0.42], [0.16, 1.1, 0.08, 0.32], [-0.15, 1.0, -0.1, 0.34], [0.05, 1.3, -0.05, 0.25]].forEach(([dx, dy, dz, r]) => sph(r * k, 0x3f7d3a, x + dx * k, dy * k, z + dz * k, 1.1));
    };
    const glass = (w: number, d: number, x: number, z: number) => {
      box(w, 1.5, d, 0xbfe4ff, x, 0.85, z, { transparent: true, opacity: 0.22, roughness: 0.1 }).castShadow = false;
      box(w + 0.05, 0.08, d + 0.05, 0xc9a24a, x, 1.62, z, { metalness: 0.6, roughness: 0.35 }).castShadow = false;
    };
    const stool = (x: number, z: number) => { cyl(0.2, 0.2, 0.08, 0x2b1f17, x, 0.72, z); cyl(0.04, 0.04, 0.7, 0x333840, x, 0.35, z); };
    const roundTable = (x: number, z: number) => {
      cyl(0.6, 0.6, 0.07, 0x3a2a1e, x, 0.78, z); cyl(0.06, 0.1, 0.78, 0x2a2018, x, 0.39, z);
      sph(0.1, 0x3f7d3a, x, 0.9, z); 
      [0.4, 2.5, 4.6].forEach(a => {
        const cx = x + Math.cos(a) * 1.05, cz = z + Math.sin(a) * 1.05, th = Math.PI / 2 - a;
        box(0.5, 0.08, 0.5, 0x3b2a1f, cx, 0.5, cz).rotation.y = th; box(0.05, 0.5, 0.05, 0x2a2018, cx, 0.25, cz);
        const bk = box(0.5, 0.55, 0.07, 0x3b2a1f, x + Math.cos(a) * 1.28, 0.8, z + Math.sin(a) * 1.28); bk.rotation.y = th;
      });
    };

    // Slab gedung melayang, lantai marmer, dinding
    box(41, 1, 29.4, 0x3b2d22, 0, -0.55, 0.7); box(41.4, 0.1, 29.8, 0xc9a24a, 0, -0.11, 0.7, { metalness: 0.6, roughness: 0.4 }).castShadow = false;
    // Kawasan industri: tanah beton, jalan aspal, area kompleks perusahaan
    const bz = (w: number, h: number, d: number, color: THREE.ColorRepresentation, x: number, y: number, z: number, o: THREE.MeshStandardMaterialParameters = {}) => { const m = box(w, h, d, color, x, y, z, o); m.castShadow = false; return m; };
    box(124, 1.2, 100, 0x5a4a3a, 0, -1.15, 1.5).castShadow = false;
    { const ct = concreteTex(); disposables.push(ct); bz(124, 0.16, 100, 0xffffff, 0, -0.58, 1.5, { map: ct, roughness: 0.95 }); }
    bz(124.3, 0.1, 100.3, 0x3d352c, 0, -0.66, 1.5);
    bz(54, 0.1, 40, 0xc4c1b8, 0, -0.45, 1);                     // pelataran perusahaan
    const road = (x0: number, z0: number, x1: number, z1: number, color = 0x3a3d42) => bz(Math.abs(x1 - x0), 0.08, Math.abs(z1 - z0), color, (x0 + x1) / 2, -0.46, (z0 + z1) / 2);
    const dashes = (x0: number, z0: number, x1: number, z1: number) => { const horiz = z0 === z1, len = horiz ? x1 - x0 : z1 - z0; for (let d = 0; d < len - 1.5; d += 4) { const u = (horiz ? x0 : z0) + d + 1; if (horiz) { if ((Math.abs(u - 36) < 7 || Math.abs(u + 36) < 7 || Math.abs(u + 48) < 6)) continue; bz(2, 0.02, 0.2, 0xf2e6a0, u, -0.405, z0); } else { if (Math.abs(u - 36) < 7 || Math.abs(u + 30) < 7 || Math.abs(u - 34) < 7) continue; bz(0.2, 0.02, 2, 0xf2e6a0, x0, -0.405, u); } } };
    road(-62, 32, 62, 40); road(-62, -33, 62, -27); road(-39, -45, -33, 48); road(33, -45, 39, 48); road(-50.5, -27, -45.5, 32);
    dashes(-62, 36, 62, 36); dashes(-62, -30, 62, -30); dashes(-36, -45, -36, 48); dashes(36, -45, 36, 48);
    road(-17, 20, 17, 29, 0x4a4d52); road(-3, 29, 3, 32, 0x4a4d52);   // parkir & jalan masuk
    for (let x = -15; x <= 15; x += 3) { bz(0.12, 0.02, 4, 0xeeeeee, x, -0.405, 24.5); }
    [-45.5, -50.5].forEach(x => bz(0.9, 0.05, 59, 0xbdbab2, x + (x > -48 ? 0.5 : -0.5), -0.44, 2.5));
    // pagar kompleks perusahaan (gerbang di tengah depan)
    const fence = (x0: number, z0: number, x1: number, z1: number, gap = 0) => {
      const horiz = z0 === z1, len = horiz ? x1 - x0 : z1 - z0, n = Math.round(len / 3);
      for (let i = 0; i <= n; i++) { const u = (horiz ? x0 : z0) + (len * i) / n; if (gap && Math.abs(u) < gap) continue; if (horiz) bz(0.12, 1.3, 0.12, 0x44494f, u, 0.2, z0); else bz(0.12, 1.3, 0.12, 0x44494f, x0, 0.2, u); }
      [0.55, 0.95].forEach(y => { if (horiz) { if (gap) { bz(len / 2 - gap, 0.07, 0.05, 0x6a7078, x0 + (len / 2 - gap) / 2, y, z0); bz(len / 2 - gap, 0.07, 0.05, 0x6a7078, x1 - (len / 2 - gap) / 2, y, z0); } else bz(len, 0.07, 0.05, 0x6a7078, (x0 + x1) / 2, y, z0); } else bz(0.05, 0.07, len, 0x6a7078, x0, y, (z0 + z1) / 2); });
    };
    fence(-26, -19, 26, -19); fence(-26, 21, 26, 21, 3.5); fence(-26, -19, -26, 21); fence(26, -19, 26, 21);
    // jalan setapak batu dari pintu masuk menuju gerbang
    for (let i = 0; i < 8; i++) bz(2.6, 0.08, 1.5, i % 2 ? 0xcfc8b6 : 0xbdb6a4, 0, -0.36, 14.6 + i * 1.8);
    bz(3.2, 0.2, 0.8, 0xcfc8b6, 0, -0.3, 14.2); bz(3.6, 0.1, 0.6, 0xbdb6a4, 0, -0.27, 14.0);
    [4, 7, 10, 13].forEach(i => { const z = 14.6 + i * 0.9; [-2, 2].forEach(x => { cyl(0.05, 0.05, 1.2, 0x333840, x, 0.1, z); lampMeshes.push(sph(0.14, 0xffe0a0, x, 0.75, z, 1, { emissive: 0xffc860, emissiveIntensity: 0.2 })); addGlow(x, 0.75, z, 2.2); }); });
    const fg = new THREE.PlaneGeometry(40, 28); disposables.push(fg);
    const marble = marbleTex(); disposables.push(marble); const floor = new THREE.Mesh(fg, mat(0xffffff, { map: marble, roughness: 0.32, metalness: 0.08 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    [-14, 0, 14].forEach(x => flat(0.12, 28, 0xc9a24a, x, 0.01, 0)); // garis emas lantai
    box(40, 3.4, 0.3, 0xd9c9ad, 0, 1.7, -14); box(0.3, 3.4, 28, 0xd9c9ad, -20, 1.7, 0);
    box(40, 0.25, 0.4, 0x6b4a32, 0, 0.12, -13.9); box(0.4, 0.25, 28, 0x6b4a32, -19.9, 0.12, 0);
    const windows: THREE.Mesh[] = [];
    [-15, -9, 9, 15].forEach(x => windows.push(box(3.6, 1.8, 0.1, 0x7fb8e8, x, 1.9, -13.8, { emissive: 0x2a6f99, emissiveIntensity: 0.7 })));

    // Papan logo & resepsionis
    box(7.6, 2.5, 0.12, 0xc9a24a, 0, 2.0, -13.72, { metalness: 0.7, roughness: 0.3 }); box(7.2, 2.1, 0.14, 0x14181f, 0, 2.0, -13.65);
    box(5, 1.05, 0.9, 0x5a3c26, 0, 0.52, -11.6); box(5.2, 0.08, 1.1, 0xe9dfc9, 0, 1.08, -11.6);
    box(0.7, 0.45, 0.05, 0x111418, 0.9, 1.4, -11.8); box(0.1, 0.25, 0.1, 0x111418, 0.9, 1.2, -11.8);
    box(2.2, 0.02, 1.2, 0x7a5a3e, 0, 0.02, -9.9).castShadow = false; // keset

    // Zona lantai
    Object.entries(ZONES).forEach(([name, z]) => {
      flat(z.size[0], z.size[1], z.color, z.c[0], 0.06, z.c[1]);
      const { sp, redraw } = textSprite((g, w, h) => { g.fillStyle = "#5a4630"; g.font = "700 44px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(name.toUpperCase(), w / 2, h / 2); }, 640, 80, 5.6);
      redraw(); sp.position.set(z.c[0], 0.3, z.c[1] - z.size[1] / 2 + 0.4); scene.add(sp);
    });
    // Sekat kaca bergaris emas
    // Tembok per ruangan (potongan rumah boneka: sisi depan rendah / kaca agar isi ruangan tetap terlihat)
    type Gap = [number, number]; // [tengah, lebar]
    const wall = (x0: number, z0: number, x1: number, z1: number, h = 2.0, gaps: Gap[] = []) => {
      const horiz = z0 === z1, a = horiz ? x0 : z0, b = horiz ? x1 : z1;
      let segs: Gap[] = [[a, b]];
      gaps.forEach(([c, w]) => { segs = segs.flatMap(([s0, s1]) => { const g0 = c - w / 2, g1 = c + w / 2; if (g1 <= s0 || g0 >= s1) return [[s0, s1] as Gap]; const r: Gap[] = []; if (g0 > s0) r.push([s0, g0]); if (g1 < s1) r.push([g1, s1]); return r; }); });
      segs.forEach(([s0, s1]) => {
        const len = s1 - s0, mid = (s0 + s1) / 2;
        if (horiz) { box(len, h, 0.2, 0xe9dec7, mid, h / 2, z0); box(len + 0.04, 0.08, 0.28, 0xc9a24a, mid, h + 0.04, z0, { metalness: 0.5 }).castShadow = false; }
        else { box(0.2, h, len, 0xe9dec7, x0, h / 2, mid); box(0.28, 0.08, len + 0.04, 0xc9a24a, x0, h + 0.04, mid, { metalness: 0.5 }).castShadow = false; }
      });
    };
    // Pimpinan & Riset (pintu kaca di depan)
    wall(-14.5, -10.25, -5.5, -10.25); wall(-14.5, -10.25, -14.5, -3.75); wall(-5.5, -10.25, -5.5, -3.75);
    wall(5.5, -10.25, 14.5, -10.25); wall(5.5, -10.25, 5.5, -3.75); wall(14.5, -10.25, 14.5, -3.75);
    glass(4.3, 0.1, -12.35, -3.75); glass(2.3, 0.1, -6.65, -3.75); glass(2.3, 0.1, 6.65, -3.75); glass(4.3, 0.1, 12.35, -3.75);
    // Produksi & Tinjau (pintu di dinding samping ke koridor tengah)
    wall(-16, -0.75, -2, -0.75); wall(-16, -0.75, -16, 5.75); wall(-2, -0.75, -2, 5.75, 2.0, [[4, 2.4]]); wall(-16, 5.75, -2, 5.75, 0.5);
    wall(5.5, -0.75, 14.5, -0.75); wall(14.5, -0.75, 14.5, 5.75); wall(5.5, -0.75, 5.5, 5.75, 2.0, [[4, 2.4]]); wall(5.5, 5.75, 14.5, 5.75, 0.5);
    // Kafe (terbuka di depan, pintu ke lobi di belakang)
    wall(-4.9, -8.4, 4.9, -8.4, 2.0, [[0, 3]]); wall(-4.9, -8.4, -4.9, -1.9); wall(4.9, -8.4, 4.9, -1.9);
    // Tayang & Distribusi (pintu masuk utama di depan, pintu ke koridor di belakang)
    wall(-12, 7.5, 10, 7.5, 2.0, [[3, 3]]); wall(-12, 7.5, -12, 13.8);

    // Kafe / pantry (tengah)
    flat(9.4, 5.2, 0xc9a56f, 0, 0.07, -5.2);
    box(5.4, 1.05, 0.9, 0x3b2a1f, 0, 0.52, -6.9); box(5.6, 0.08, 1.1, 0xf0e6d2, 0, 1.08, -6.9);
    box(0.7, 0.4, 0.05, 0x111418, -1.6, 1.35, -6.9); box(0.45, 0.35, 0.4, 0x222222, 1.2, 1.28, -6.9);
    [-2, -1, 0, 1, 2].forEach(i => stool(i * 1.05, -5.95));
    box(4.2, 1.9, 0.4, 0x6b4a32, -0.6, 0.95, -7.9);
    [0.5, 1.1, 1.7].forEach((y, r) => [-2.4, -1.5, -0.6, 0.3, 1.2].forEach((x, c) => box(0.5, 0.3, 0.25, [0xb8863b, 0xcfc5ae, 0x8a3b2a, 0x3b6a4a][(r + c) % 4], x - 0.2, y, -7.75)));
    box(1, 1.9, 0.8, 0xb9c6cf, 3.0, 0.95, -7.8, { metalness: 0.3 }); box(0.9, 1.1, 0.05, 0x7fd0ff, 3.0, 1.0, -7.38, { emissive: 0x2a8ac0, emissiveIntensity: 0.4 }).castShadow = false;
    box(0.9, 1.1, 0.7, 0x6b4a32, 4.1, 0.55, -7.7);
    roundTable(-3.1, -3.6); roundTable(0.4, -3.2); roundTable(3.3, -4.2);
    plant(-4.4, -7.4, 1.1); plant(4.5, -2.7);

    // Studio: ring light + kamera
    cyl(0.04, 0.04, 1.6, 0x222, -2.6, 0.8, 4.4); cyl(0.04, 0.04, 1.2, 0x222, -3.2, 0.6, 4.4);
    { const tg = new THREE.TorusGeometry(0.42, 0.06, 10, 28); disposables.push(tg); const ring = new THREE.Mesh(tg, mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 1.2 })); ring.position.set(-2.6, 1.8, 4.4); scene.add(ring); }
    box(0.35, 0.25, 0.3, 0x111418, -3.2, 1.3, 4.4);

    // Rak & tanaman ruangan
    box(3, 2, 0.4, 0x5a3c26, -10, 1, -9.8); [0.5, 1.1, 1.7].forEach((y, r) => [-1.1, -0.35, 0.4, 1.1].forEach((x, c) => box(0.5, 0.35, 0.25, [0x2a4a6a, 0x8a3b2a, 0xcfc5ae, 0x4a6a3a][(r + c) % 4], -10 + x, y, -9.7)));
    box(3.2, 1.8, 0.1, 0xf5f2ea, 10, 1.5, -10.1); box(3.3, 1.9, 0.08, 0x8a8a8a, 10, 1.5, -10.15);
    [[-19, -13], [19, -13], [-7.2, -11.6], [7.2, -11.6], [-17.8, 5.2], [-5.4, 5.2], [5.2, 5.4], [13, -3.3], [-13.5, -3.3]].forEach(([x, z]) => plant(x, z, 1 + ((x + z) % 3) * 0.08));

    // ===== Furnitur ruangan =====
    type AddBox = (w: number, h: number, d: number, color: THREE.ColorRepresentation, x: number, y: number, z: number, o?: THREE.MeshStandardMaterialParameters) => THREE.Mesh;
    const furn = (x: number, z: number, rotY: number, build: (add: AddBox, g: THREE.Group) => void) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; scene.add(g);
      build((w, h, d, color, lx, ly, lz, o = {}) => {
        const geo = new THREE.BoxGeometry(w, h, d); disposables.push(geo);
        const m = new THREE.Mesh(geo, mat(color, o)); m.position.set(lx, ly, lz); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
      }, g);
      return g;
    };
    const sofa = (x: number, z: number, rot: number, color: number) => furn(x, z, rot, add => {
      add(2.2, 0.4, 0.95, color, 0, 0.3, 0); add(2.2, 0.65, 0.25, color, 0, 0.75, -0.36); add(0.25, 0.6, 0.95, color, -1.1, 0.5, 0); add(0.25, 0.6, 0.95, color, 1.1, 0.5, 0);
      add(0.9, 0.14, 0.7, 0xffffff, -0.5, 0.58, 0.05, { color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.25) }); add(0.9, 0.14, 0.7, 0xffffff, 0.5, 0.58, 0.05, { color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.25) });
      add(0.08, 0.12, 0.08, 0x2a2018, -0.95, 0.06, 0.35); add(0.08, 0.12, 0.08, 0x2a2018, 0.95, 0.06, 0.35);
    });
    const coffeeTable = (x: number, z: number, rot = 0) => furn(x, z, rot, add => {
      add(1.1, 0.06, 0.6, 0x3a2a1e, 0, 0.42, 0); [[-0.5, -0.25], [0.5, -0.25], [-0.5, 0.25], [0.5, 0.25]].forEach(([lx, lz]) => add(0.05, 0.4, 0.05, 0x2a2018, lx, 0.2, lz));
      add(0.14, 0.12, 0.14, 0xf5f5f5, -0.2, 0.51, 0.05); add(0.3, 0.03, 0.2, 0xc9a24a, 0.25, 0.47, -0.05, { metalness: 0.6 });
    });
    const rug = (x: number, z: number, w: number, d: number, c1: number, c2: number) => { flat(w, d, c2, x, 0.075, z); flat(w - 0.4, d - 0.4, c1, x, 0.085, z); };
    const floorLamp = (x: number, z: number) => { cyl(0.18, 0.2, 0.05, 0x222222, x, 0.03, z); cyl(0.025, 0.025, 1.6, 0x888888, x, 0.85, z); lampMeshes.push(cyl(0.22, 0.3, 0.38, 0xfff0c8, x, 1.75, z, { emissive: 0xffd98a, emissiveIntensity: 0.2 })); addGlow(x, 1.75, z, 3.0); };
    const painting = (x: number, y: number, z: number, rot: number, w: number, h: number, c1: number, c2: number, c3: number) => furn(x, z, rot, add => {
      add(w + 0.16, h + 0.16, 0.06, 0xc9a24a, 0, y, 0, { metalness: 0.6, roughness: 0.35 }); add(w, h, 0.07, c1, 0, y, 0.01);
      add(w * 0.8, h * 0.28, 0.08, c2, 0, y - h * 0.2, 0.02); add(w * 0.35, h * 0.35, 0.09, c3, -w * 0.18, y + h * 0.15, 0.03);
    });
    const wallTV = (x: number, y: number, z: number, rot: number, w: number, h: number, c: number) => furn(x, z, rot, add => {
      add(w + 0.1, h + 0.1, 0.08, 0x0e1014, 0, y, 0); const sc = add(w, h, 0.02, c, 0, y, 0.05, { emissive: c, emissiveIntensity: 0.55 }); sc.castShadow = false;
      add(w * 0.5, 0.06, 0.03, 0xffffff, -w * 0.15, y + h * 0.2, 0.065, { emissive: 0xffffff, emissiveIntensity: 0.4 }); add(w * 0.3, 0.05, 0.03, 0xffffff, -w * 0.25, y, 0.065, { emissive: 0xffffff, emissiveIntensity: 0.3 });
    });
    const clock = (x: number, y: number, z: number) => {
      const c = cyl(0.4, 0.4, 0.06, 0xf5f2ea, x, y, z); c.rotation.x = Math.PI / 2; cyl(0.43, 0.43, 0.04, 0xc9a24a, x, y, z - 0.01, { metalness: 0.6 }).rotation.x = Math.PI / 2;
      box(0.03, 0.26, 0.02, 0x111111, x, y + 0.1, z + 0.05); box(0.2, 0.03, 0.02, 0x111111, x + 0.08, y, z + 0.05);
    };
    const cabinet = (x: number, z: number, rot = 0) => furn(x, z, rot, add => {
      add(0.8, 1.3, 0.6, 0x9aa4ad, 0, 0.65, 0, { metalness: 0.3 }); [0.25, 0.65, 1.05].forEach(y => { add(0.7, 0.3, 0.02, 0x8a949d, 0, y, 0.3); add(0.2, 0.03, 0.03, 0x333, 0, y, 0.32); });
    });
    const serverRack = (x: number, z: number) => {
      furn(x, z, 0, add => {
        add(0.85, 2.1, 0.8, 0x14181f, 0, 1.05, 0, { metalness: 0.4 });
        for (let i = 0; i < 7; i++) { add(0.7, 0.14, 0.02, 0x232a35, 0, 0.3 + i * 0.27, 0.41); add(0.05, 0.05, 0.03, i % 2 ? 0x4cff8a : 0x4cc2ff, -0.25, 0.3 + i * 0.27, 0.42, { emissive: i % 2 ? 0x2cff6a : 0x2caaff, emissiveIntensity: 1.4 }); }
      });
    };
    const beanbag = (x: number, z: number, c: number) => { sph(0.55, c, x, 0.4, z, 0.7); sph(0.3, c, x + 0.05, 0.75, z - 0.25, 0.8); };

    // Lobi: sofa tunggu + karpet
    rug(0, -9.9, 3.2, 1.8, 0x7a5a3e, 0xc9a24a);
    sofa(-4.4, -12.2, 0, 0x8a6a4a); sofa(4.4, -12.2, 0, 0x8a6a4a); coffeeTable(-4.4, -10.9); coffeeTable(4.4, -10.9);
    painting(-8.5, 1.9, -13.7, 0, 2.2, 1.2, 0x2a4a6a, 0xe8c36a, 0xcf6a4a); painting(8.5, 1.9, -13.7, 0, 2.2, 1.2, 0x3a2a4a, 0x7ad0a8, 0xe8a43a);
    clock(-12, 2.3, -13.6); floorLamp(-6.6, -12.6); floorLamp(6.6, -12.6);

    // Ruang Pimpinan
    rug(-10, -7.4, 4.6, 3.4, 0x6a2a2e, 0xc9a24a);
    sofa(-13.2, -5.4, Math.PI / 2, 0x3b4a5a); coffeeTable(-11.9, -5.4, Math.PI / 2); floorLamp(-13.6, -9.4); floorLamp(-6.1, -4.4);
    painting(-6.8, 1.9, -10.1, 0, 2.2, 1.2, 0x2a3a4a, 0xe8c36a, 0xcf6a4a);
    sph(0.18, 0x2f6fa8, -8.9, 1.17, -8.3); cyl(0.03, 0.03, 0.12, 0xc9a24a, -8.9, 1.05, -8.3); cyl(0.06, 0.08, 0.06, 0x111111, -11.0, 1.04, -8.5);

    // Ruang Riset
    rug(10, -7.4, 4.6, 3.4, 0x3b5a6a, 0xa9bcc8);
    serverRack(13.6, -9.5); serverRack(12.6, -9.5); beanbag(6.9, -5.1, 0xd9703a); beanbag(7.9, -4.6, 0x3a8ad9);
    wallTV(6.9, 1.7, -10.1, 0, 1.8, 1.0, 0x1f6fc8); cabinet(6.5, -9.6); box(0.9, 0.7, 0.6, 0x6b4a32, 13.3, 0.35, -4.9); box(0.6, 0.3, 0.45, 0xe8e8e8, 13.3, 0.85, -4.9);

    // Ruang Produksi
    rug(-9, 3.2, 8, 3.8, 0x5a4636, 0xc9a24a);
    wallTV(-9, 1.7, -0.6, 0, 3.0, 1.35, 0x7a2fc8); 
    box(0.1, 2.3, 3.2, 0x2fbf4a, -15.85, 1.15, 3.2); box(0.5, 0.03, 0.5, 0x222222, -15.3, 0.03, 3.2);
    [[-15.2, 1.8], [-15.2, 4.9]].forEach(([x, z]) => { cyl(0.03, 0.03, 1.9, 0x222222, x, 0.95, z); box(0.5, 0.5, 0.18, 0xf5f2ea, x + 0.1, 1.95, z, { emissive: 0xffffff, emissiveIntensity: 0.7 }); });
    cabinet(-3.2, -0.2, 0); box(1.4, 0.8, 0.6, 0x5a3c26, -6.5, 0.4, 5.3); box(0.5, 0.3, 0.4, 0x222222, -6.8, 0.95, 5.3); beanbag(-3.2, 5.0, 0xd94a6a);

    // Ruang Tinjau & QA
    rug(10, 3.0, 5, 3.4, 0x6a5a3a, 0xc9a24a);
    wallTV(10, 1.7, -0.6, 0, 2.6, 1.3, 0x2fb878); cabinet(6.5, 0.1); sofa(13.5, 4.3, -Math.PI / 2, 0x4a5a3b); coffeeTable(12.2, 4.3, Math.PI / 2); floorLamp(13.8, 0.6);

    // Tayang & Distribusi
    rug(-1, 10.5, 16, 3.6, 0x4a5a6a, 0xc9a24a);
    clock(-8, 1.6, 7.65); wallTV(-4.5, 1.5, 7.62, 0, 2.2, 1.1, 0x2fa0c8); cabinet(-11.4, 9.0, Math.PI / 2); cabinet(-11.4, 10.0, Math.PI / 2); cabinet(-11.4, 11.0, Math.PI / 2);
    cyl(0.17, 0.17, 0.45, 0x5ab8e8, 8.6, 1.35, 8.3, { transparent: true, opacity: 0.8 }); box(0.45, 0.95, 0.45, 0xf1f1f1, 8.6, 0.48, 8.3); box(1.0, 0.7, 0.6, 0x6b4a32, 6.2, 0.35, 8.3); box(0.6, 0.3, 0.45, 0xe8e8e8, 6.2, 0.85, 8.3);
    floorLamp(-11.3, 12.8);

    // Kafe: isi bar
    [-2.2, -1.2, 1.4, 2.0].forEach((x, i) => { cyl(0.07, 0.07, 0.28, [0x6a3a2a, 0x2a6a3a, 0xc9a24a, 0x2a4a6a][i], x, 1.26, -6.8); });
    sph(0.35, 0xdff4ff, 0.2, 1.3, -6.9, 0.8, { transparent: true, opacity: 0.35 }); cyl(0.38, 0.38, 0.06, 0xf0e6d2, 0.2, 1.14, -6.9);
    painting(0, 1.5, -8.28, 0, 1.6, 0.9, 0x2a3a2a, 0xe8c36a, 0x8a3b2a);

    // Ruang meeting (bekas kolam): tembok kaca, meja panjang, layar
    flat(8.8, 6.3, 0x9a8a72, 15.2, 0.07, 10.65);
    wall(10.8, 7.5, 19.6, 7.5); wall(19.6, 7.5, 19.6, 13.8); wall(10.8, 7.5, 10.8, 13.8, 2.0, [[12.2, 2.4]]);
    glass(8.8, 0.1, 15.2, 13.8);
    rug(15.2, 10.4, 7.2, 3.6, 0x3b4a5a, 0xc9a24a);
    furn(15.2, 10.4, 0, add => {
      add(5.4, 0.1, 1.7, 0x4a3426, 0, 0.95, 0); add(5.3, 0.04, 1.6, 0x5a4232, 0, 1.0, 0);
      [-2.4, 2.4].forEach(x => add(0.2, 0.95, 1.4, 0x23272d, x, 0.47, 0));
      [-2, -0.7, 0.7, 2].forEach(x => { add(0.4, 0.02, 0.28, 0x22262b, x, 1.03, -0.45); add(0.4, 0.02, 0.28, 0x22262b, x, 1.03, 0.45); add(0.12, 0.12, 0.12, 0xf5f5f5, x + 0.3, 1.08, 0); });
      [-2, -0.7, 0.7, 2].forEach(x => [-1.35, 1.35].forEach(z => { add(0.6, 0.1, 0.6, 0x1a1d22, x, 0.55, z); add(0.6, 0.7, 0.1, 0x1a1d22, x, 0.95, z + (z < 0 ? -0.28 : 0.28)); }));
      add(0.6, 0.1, 0.6, 0x1a1d22, -3.3, 0.55, 0); add(0.6, 0.1, 0.6, 0x1a1d22, 3.3, 0.55, 0);
    });
    wallTV(15.2, 1.7, 7.62, 0, 3.4, 1.6, 0x1f6fc8); clock(12.2, 2.5, 7.65); clock(18.2, 2.5, 7.65);
    box(0.1, 1.6, 3, 0xf5f2ea, 19.5, 1.5, 10.4); box(0.08, 1.7, 3.1, 0x8a8a8a, 19.54, 1.5, 10.4);
    floorLamp(11.6, 8.0); floorLamp(19.0, 13.2);

    // Kantin timur (jajan kantin sisi kanan)
    flat(5.4, 18.7, 0xd9b98a, 17.3, 0.075, -3.4); wall(20, -14, 20, 7.5, 2.4);
    [-10.5, -6.5, -2.5, 1.5].forEach((z, i) => {
      const c = [0xc9503a, 0x2f8a5a, 0xd9a02a, 0x3a6aa8][i], name = ["NASI", "BAKSO", "KOPI", "JAJANAN"][i];
      furn(19.55, z, -Math.PI / 2, add => {
        add(2.8, 1.1, 0.8, 0x5a3c26, 0, 0.55, 0); add(2.9, 0.08, 0.95, 0xf0e6d2, 0, 1.12, 0);
        add(0.1, 1.2, 0.1, 0x3a2a1e, -1.3, 1.9, 0.38); add(0.1, 1.2, 0.1, 0x3a2a1e, 1.3, 1.9, 0.38); add(3.1, 0.12, 1.4, c, 0, 2.5, 0.1);
        add(0.5, 0.3, 0.4, 0xdddddd, -0.8, 1.31, 0.05, { metalness: 0.4 }); add(0.35, 0.2, 0.35, 0xf5f5f5, 0.4, 1.26, 0); add(0.5, 0.3, 0.4, 0xb98a4a, 1.0, 1.31, 0);
      });
      const { sp, redraw } = textSprite((g, w, h) => { g.fillStyle = "#fff"; g.font = "800 70px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(name, w / 2, h / 2); }, 360, 100, 1.6);
      redraw(); sp.position.set(18.9, 2.95, z); scene.add(sp);
    });
    [-10.5, -7.4, -4.3, -1.2, 1.9].forEach(z => [15.65, 17.85].forEach(x => furn(x, z, 0, add => {
      add(0.9, 0.08, 2.4, 0xb98a5a, 0, 0.78, 0); add(0.08, 0.78, 2.2, 0x3a2a1e, -0.3, 0.39, 0); add(0.08, 0.78, 2.2, 0x3a2a1e, 0.3, 0.39, 0);
      [-0.75, 0.75].forEach(dx => { add(0.4, 0.07, 2.2, 0x7a5a3a, dx, 0.48, 0); add(0.06, 0.48, 2.0, 0x3a2a1e, dx, 0.24, 0); });
      add(0.3, 0.05, 0.3, 0xffffff, 0, 0.84, -0.7); add(0.3, 0.05, 0.3, 0xffffff, 0, 0.84, 0.7);
    })));
    [[4.4, 0x2a6ac8], [5.4, 0xc83a2a]].forEach(([z, c]) => furn(19.3, z, -Math.PI / 2, add => { add(1.0, 2.0, 0.8, 0x2a2f38, 0, 1, 0); add(0.8, 1.3, 0.05, c as number, 0, 1.2, 0.42, { emissive: c as number, emissiveIntensity: 0.7 }); }));
    plant(15, 5.4, 1.1); plant(19, -13, 1.2);

    // Kantin barat (pojok kiri bawah)
    flat(7.6, 6.2, 0xd9b98a, -16.2, 0.075, 10.6);
    roundTable(-17.8, 9.2); roundTable(-14.4, 9.2); roundTable(-17.8, 12.2); roundTable(-14.4, 12.2);
    [[-12.5, 8.6], [-12.5, 9.9]].forEach(([x, z]) => furn(x, z, Math.PI / 2, add => { add(1.0, 2.0, 0.8, 0x2a2f38, 0, 1, 0); add(0.8, 1.3, 0.05, 0xe8a43a, 0, 1.2, 0.42, { emissive: 0xe8a43a, emissiveIntensity: 0.7 }); }));
    // Kantin kiri (konter kopi sepanjang dinding)
    flat(3.6, 12, 0xd9b98a, -18.2, 0.075, -6.7); furn(-19.3, -6.7, Math.PI / 2, add => { add(8, 1.05, 0.9, 0x3b2a1f, 0, 0.52, 0); add(8.2, 0.08, 1.1, 0xf0e6d2, 0, 1.08, 0); [-3, -1.5, 0, 1.5, 3].forEach(x => { add(0.5, 0.35, 0.4, 0x222222, x, 1.28, 0); add(0.25, 0.2, 0.25, 0xffffff, x + 0.5, 1.2, 0.1); }); });
    [-9.5, -8, -6.5, -5, -3.5].forEach(z => stool(-18.3, z)); roundTable(-17.2, -1.0);

    // ===== Kawasan sekitar: pohon, industri, perumahan =====
    type Inst = { m: THREE.Matrix4; c: THREE.Color };
    const trunks: Inst[] = [], leaves: Inst[] = [];
    const put = (list: Inst[], x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number) => { list.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)), c: new THREE.Color(color) }); };
    const tree = (x: number, z: number, k = 1) => {
      put(trunks, x, -0.5 + 0.9 * k, z, 0.22 * k, 1.8 * k, 0.22 * k, 0x6b4a2a);
      [[0, 2.4, 0, 1.2], [0.7, 2.0, 0.3, 0.9], [-0.7, 2.1, -0.3, 0.95], [0.1, 3.1, 0, 0.8]].forEach(([dx, dy, dz, r], i) => put(leaves, x + dx * k, -0.5 + dy * k, z + dz * k, r * k, r * k, r * k, [0x3f8a3a, 0x4a9a42, 0x377a33, 0x56a84a][i]));
    };
    const bush = (x: number, z: number, k = 1) => { put(leaves, x, -0.2, z, 0.55 * k, 0.44 * k, 0.55 * k, 0x3a8a3a); put(leaves, x + 0.45 * k, -0.28, z + 0.1, 0.4 * k, 0.32 * k, 0.4 * k, 0x4a9a46); };
    for (let z = -12; z <= 14; z += 3.2) { bush(-21.2, z, 1); bush(21.2, z, 1); }
    for (let x = -18; x <= 18; x += 3.6) if (Math.abs(x) > 2.5) bush(x, 15.4, 0.9);
    const bw = (w: number, h: number, d: number, color: THREE.ColorRepresentation, x: number, y: number, z: number, o: THREE.MeshStandardMaterialParameters = {}) => { const m = box(w, h, d, color, x, y, z, o); m.castShadow = false; return m; };
    const COL = [0xc0392b, 0x2e86c1, 0x27ae60, 0xf1c40f, 0xe67e22, 0x7f8c8d, 0x8e44ad];

    // Gudang / pabrik
    const warehouse = (cx: number, cz: number, w: number, d: number, h: number, wall: number, roof: number, doorsFacing: 1 | -1 = -1) => {
      bw(w, h, d, wall, cx, h / 2 - 0.5, cz); bw(w + 0.5, 0.5, d + 0.5, roof, cx, h - 0.25, cz);
      bw(w * 0.9, 0.4, 0.4, 0x6a7078, cx, h + 0.1, cz);
      const fx = cx + doorsFacing * (w / 2 + 0.06);
      for (let i = 0; i < Math.max(2, Math.floor(d / 6)); i++) { const zz = cz - d / 2 + 3 + i * 6; bw(0.12, 3.6, 3.2, 0x4a6a8a, fx, 1.3, zz); [0.4, 1.0, 1.6, 2.2, 2.8].forEach(y => bw(0.14, 0.06, 3.1, 0x3a5a78, fx, y - 0.2, zz)); }
      bw(0.12, 0.8, d * 0.8, 0x2a3a4a, fx, h - 1.4, cz);
      for (let i = 0; i < 3; i++) { bw(1.6, 0.8, 1.6, 0x9aa0a8, cx - w / 4 + i * (w / 4), h + 0.4, cz + (i - 1) * d / 4); }
    };
    warehouse(49, -16, 14, 20, 7.5, 0xb8bcc2, 0x7a8088); warehouse(49, 12, 14, 18, 6.5, 0x9fb4c8, 0x6a7a88);
    warehouse(0, -41, 24, 10, 7, 0xc2b8a0, 0x7a7466, 1); warehouse(-26, -41, 16, 10, 6, 0xa8b8a0, 0x6a7a66, 1);
    [-32, 0, 32].forEach((x, i) => warehouse(x, 46, 18, 8, 6, [0xb0b4ba, 0xc2b2a2, 0xa6b6c2][i], 0x6a7078, 1));
    // pabrik + cerobong
    bw(12, 9, 9, 0xa8554a, 50, 4, 26.5); bw(12.6, 0.6, 9.6, 0x5a3a36, 50, 8.8, 26.5); bw(6, 3, 6, 0x8a4a42, 47, 10.3, 26.5);
    cyl(0.9, 1.15, 16, 0xb0524a, 46.5, 7.5, 24); cyl(1.0, 1.0, 1.2, 0xf1ede0, 46.5, 12.5, 24); cyl(0.9, 1.15, 16, 0xb0524a, 52, 7.5, 24); cyl(1.0, 1.0, 1.2, 0xf1ede0, 52, 12.5, 24);
    [0, 1, 2].forEach(i => bw(0.12, 2.2, 3, 0x7fb8e8, 43.94, 2.3, 22.5 + i * 3.2, { emissive: 0x2a6f99, emissiveIntensity: 0.4 }));
    // silo & tangki
    [44, 48, 52, 56].forEach(x => { cyl(2.1, 2.1, 12, 0xd8dadc, x, 5.5, -38, { metalness: 0.3 }); sph(2.1, 0xc0c4c8, x, 11.5, -38, 0.5); cyl(2.2, 2.2, 0.5, 0x8a9096, x, 2, -38); });
    bw(14, 0.5, 0.6, 0x7a8088, 50, 9, -38); [-47, -41].forEach(z => cyl(3.2, 3.2, 5, 0x9aa8b4, 44, 2, z));
    [[56, -45, 0xc0c8d0], [49, -45, 0xd0c8c0]].forEach(([x, z, c]) => cyl(3.4, 3.4, 4.5, c as number, x as number, 1.8, z as number));
    // halaman kontainer + crane
    [[43.5, -4], [43.5, 0], [50, -4], [50, 0], [56.5, -4], [56.5, 0]].forEach(([x, z], i) => { bw(6.1, 2.6, 2.4, COL[i % COL.length], x, 0.8, z); if (i % 2 === 0) bw(6.1, 2.6, 2.4, COL[(i + 3) % COL.length], x, 3.4, z); });
    [43, 58].forEach(x => [-6.5, 2.5].forEach(z => bw(0.4, 9, 0.4, 0xd9a82a, x, 4, z))); bw(16, 0.6, 0.7, 0xd9a82a, 50.5, 8.6, -6.5); bw(16, 0.6, 0.7, 0xd9a82a, 50.5, 8.6, 2.5); [43, 58].forEach(x => bw(0.7, 0.6, 9.5, 0xd9a82a, x, 8.6, -2));
    // tiang lampu sorot
    const flood = (x: number, z: number) => { cyl(0.12, 0.16, 9, 0x555a62, x, 4, z); lampMeshes.push(bw(1.2, 0.5, 0.7, 0xfff4d0, x, 8.7, z, { emissive: 0xffe9a8, emissiveIntensity: 0.2 })); addGlow(x, 8.7, z, 6); };
    flood(41, -7); flood(41, 3); flood(59, -7); flood(59, 3);
    // lampu jalan
    const streetLamp = (x: number, z: number, rot: number) => { cyl(0.08, 0.1, 6, 0x4a4f57, x, 2.5, z); const dx = Math.cos(rot) * 0.9, dz = Math.sin(rot) * 0.9; bw(Math.abs(dx) + 0.1, 0.1, Math.abs(dz) + 0.1, 0x4a4f57, x + dx / 2, 5.5, z + dz / 2); lampMeshes.push(bw(0.7, 0.2, 0.4, 0xfff4d0, x + dx, 5.4, z + dz, { emissive: 0xffe9a8, emissiveIntensity: 0.2 })); addGlow(x + dx, 5.4, z + dz, 4); };
    for (let x = -54; x <= 54; x += 18) streetLamp(x, 31.2, 0);
    [-22, -4, 14, 28].forEach(z => streetLamp(-45, z, 0)); [-20, 0, 20].forEach(z => streetLamp(32, z, 0));

    // Perumahan (di barat kawasan)
    const HOUSE_COL = [0xf0e2c8, 0xe8d0b0, 0xd8e4ea, 0xf2d6d0, 0xdfe8cf, 0xf5ecd2];
    const ROOF_COL = [0xb5523a, 0x7a5a4a, 0x56606a, 0xa04030];
    const houses: { inner: [number, number]; front: [number, number]; spot: [number, number]; side: [number, number] }[] = [];
    const house = (x: number, z: number, rot: number, i: number) => furn(x, z, rot, (add, g) => {
      add(5.4, 2.8, 4.6, HOUSE_COL[i % HOUSE_COL.length], 0, 1.4 - 0.5, 0);
      const rg = new THREE.ConeGeometry(3.9, 1.9, 4); disposables.push(rg); const roof = new THREE.Mesh(rg, mat(ROOF_COL[i % ROOF_COL.length])); roof.rotation.y = Math.PI / 4; roof.scale.set(1.0, 1, 0.88); roof.position.y = 2.8 - 0.5 + 0.95; roof.castShadow = false; g.add(roof);
      add(0.95, 1.9, 0.1, 0x6b4a32, 0, 0.45, 2.33); add(2.0, 0.12, 1.0, 0xd8d2c6, 0, -0.35, 2.7); add(1.8, 0.1, 0.9, 0xb5523a, 0, 2.2, 2.75);
      [-1.7, 1.7].forEach(wx => { lampMeshes.push(add(1.0, 0.9, 0.08, 0xaed0ea, wx, 1.0, 2.33, { emissive: 0xffc860, emissiveIntensity: 0.2, roughness: 0.2 })); add(1.15, 0.08, 0.14, 0xffffff, wx, 0.5, 2.36); });
      lampMeshes.push(add(0.9, 0.8, 0.08, 0xaed0ea, 2.0, 1.0, -2.33, { emissive: 0xffc860, emissiveIntensity: 0.2 }));
      add(0.7, 1.5, 0.7, 0xa0583e, -1.6, 3.4, -0.8); // cerobong
      add(8, 0.06, 7.6, 0x6aa04a, 0, -0.46, 0.3); // halaman rumput
      add(7.6, 0.5, 0.08, 0xf2efe6, 0, -0.2, 3.75); add(0.08, 0.5, 7.4, 0xf2efe6, -3.8, -0.2, 0.2); add(0.08, 0.5, 7.4, 0xf2efe6, 3.8, -0.2, 0.2); // pagar putih
      if (i % 2 === 0) { add(2.4, 0.1, 4.2, 0x9a9ea4, 3.4, -0.43, 1); }
    });
    [-20, -11, -2, 7, 16, 25].forEach((z, i) => { house(-42, z, -Math.PI / 2, i); house(-53.5, z + 2, Math.PI / 2, i + 3); houses.push({ inner: [-44.3, z], front: [-45.5, z], spot: [-46.8, z - 1.5], side: [-45.5, z - 1.5] }, { inner: [-51.2, z + 2], front: [-50.3, z + 2], spot: [-49.2, z + 1], side: [-50.3, z + 1] }); tree(-39.4, z - 3.2, 0.9); tree(-56.8, z + 4.6, 1); bush(-44.4, z + 2.8, 0.9); bush(-51.2, z + 5, 0.9); });
    [-58, -56].forEach(x => [-28, -10, 8, 26].forEach(z => tree(x - 2, z, 1.15)));

    // Pohon pembatas
    for (let i = 0; i < 12; i++) { tree(-58 + i * 2, 44 + (i % 2) * 1.4, 1); tree(40 + i * 1.7, -48 + (i % 2), 0.9); }
    [-27, -20, 27, 20, -10, 10].forEach((x, i) => tree(x, -23 - (i % 2) * 1.8, 1));
    const instance = (geo: THREE.BufferGeometry, list: Inst[]) => {
      disposables.push(geo); const m = mat(0xffffff); const im = new THREE.InstancedMesh(geo, m, list.length);
      list.forEach((it, i) => { im.setMatrixAt(i, it.m); im.setColorAt(i, it.c); }); im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false; scene.add(im);
    };
    instance(new THREE.CylinderGeometry(0.8, 1.1, 1, 8), trunks); instance(new THREE.SphereGeometry(1, 10, 8), leaves);

    // Meja kerja
    const seat: Record<string, THREE.Vector3> = {};
    AGENTS.forEach(a => {
      const [x, z] = DESKS[a.id];
      box(2.5, 0.1, 1.15, 0x4a3426, x, 0.95, z);
      box(0.1, 0.95, 1.0, 0x23272d, x - 1.15, 0.47, z); box(0.1, 0.95, 1.0, 0x23272d, x + 1.15, 0.47, z);
      [-0.6, 0.6].forEach(dx => {
        const mn = box(0.95, 0.56, 0.05, 0x111418, x + dx, 1.5, z - 0.3); mn.rotation.y = -dx * 0.35;
        const sc = box(0.85, 0.46, 0.02, new THREE.Color(a.color), x + dx, 1.5, z - 0.26, { emissive: new THREE.Color(a.color), emissiveIntensity: 0.6 }); sc.rotation.y = -dx * 0.35; sc.castShadow = false;
        box(0.08, 0.28, 0.08, 0x111418, x + dx, 1.17, z - 0.32);
      });
      box(0.8, 0.03, 0.28, 0x22262b, x, 1.02, z + 0.2);
      box(0.7, 0.1, 0.7, 0x1a1d22, x, 0.55, z + 1.25); box(0.7, 0.85, 0.1, 0x1a1d22, x, 1.0, z + 1.62); cyl(0.04, 0.04, 0.5, 0x555a62, x, 0.27, z + 1.25);
      seat[a.id] = new THREE.Vector3(x, 0, z + 1.25);
    });

    mergeStatic(scene, new Set<THREE.Object3D>([...windows, ...lampMeshes]), disposables);

    // Kendaraan bergerak & asap cerobong (dibuat setelah merge agar tetap bisa dianimasikan)
    const drive = (color: number, truck: boolean, lane: number, speed: number, offset: number, dir: 1 | -1) => {
      const g = furn(0, lane, dir > 0 ? Math.PI / 2 : -Math.PI / 2, add => {
        if (truck) { add(2.2, 2.6, 6, 0xdadde0, 0, 1.6, -1.4); add(2.1, 1.7, 1.8, color, 0, 1.2, 2.3); add(1.9, 0.8, 0.1, 0xcfe0ec, 0, 1.7, 3.2); }
        else { add(1.8, 0.7, 4.0, color, 0, 0.55, 0); add(1.6, 0.55, 2.1, 0xcfe0ec, 0, 1.15, -0.1); }
        [-1, 1].forEach(sx => [-2.2, 0, 2.2].forEach(sz => add(0.25, 0.7, 0.7, 0x1a1a1f, sx * 0.95, 0.35, truck ? sz * 0.9 : sz * 0.6)));
        add(0.3, 0.12, 0.05, 0xfff2b0, -0.6, 0.65, truck ? 3.25 : 2.01, { emissive: 0xfff2b0, emissiveIntensity: 0.3 }); add(0.3, 0.12, 0.05, 0xfff2b0, 0.6, 0.65, truck ? 3.25 : 2.01, { emissive: 0xfff2b0, emissiveIntensity: 0.3 });
      });
      anim.push(t => { g.position.x = ((((t * speed + offset) % 130) + 130) % 130 - 65) * dir; });
    };
    drive(0xc0392b, true, 34, 4.5, 10, 1); drive(0x2e86c1, false, 34, 6.5, 70, 1); drive(0xf1c40f, false, 38, 5.5, 40, -1); drive(0x27ae60, true, 38, 3.8, 100, -1);
    drive(0x8e44ad, false, 36, 0, 0, 1);
    [[46.5, 24], [52, 24]].forEach(([cx, cz]) => {
      for (let k = 0; k < 5; k++) {
        const sm = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xcfd2d6, transparent: true, opacity: 0.5, depthWrite: false, fog: false })); disposables.push(sm.geometry, sm.material as THREE.Material); scene.add(sm);
        anim.push(t => { const ph = ((t * 0.18 + k / 5 + cx * 0.1) % 1); sm.position.set(cx + ph * 3.5, 15.5 + ph * 9, cz + ph * 1.5); const sc = 0.9 + ph * 2.6; sm.scale.setScalar(sc); (sm.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - ph); });
      }
    });

    // Karakter
    const DOOR = new THREE.Vector3(0, 0, 13);
    const LOUNGE_PTS: [number, number][] = [[14.9, -10.5], [16.4, -10.5], [17.1, -7.4], [18.6, -7.4], [14.9, -4.3], [16.4, -4.3], [0.2, -4.9], [1.3, -4.9], [2.4, -4.9]];
    const LOUNGE = AGENTS.map((_, i) => new THREE.Vector3(LOUNGE_PTS[i % LOUNGE_PTS.length][0], 0, LOUNGE_PTS[i % LOUNGE_PTS.length][1]));
    type Actor = { g: THREE.Group; body: THREE.Mesh; head: THREE.Mesh; redraw: (...a: unknown[]) => void; bang: THREE.Sprite; status: string; wait: boolean; target: THREE.Vector3; placed: boolean; absent: boolean; idx: number; arms: THREE.Group[]; legs: THREE.Group[]; path: THREE.Vector3[]; phase: "home" | "busy" | "office"; script: Step[]; car: THREE.Group; stall: number; hs: (typeof houses)[number]; say: (t: string) => void; bt: number; bsp: THREE.Sprite };
    type Step = { k: "walk" | "drive"; pts: THREE.Vector3[] } | { k: "hide" } | { k: "show"; p: THREE.Vector3 } | { k: "say"; t: string } | { k: "arrive" } | { k: "home" };
    const actors: Record<string, Actor> = {};
    // Manusia 3D semi-realistis: tiap bagian digabung per mesh (vertex color) supaya ringan
    type Look = { f: boolean; skin: number; hair: "short" | "long" | "bun" | "curly" | "bald" | "gray" | "hijab" | "bob"; hairC: number; glasses?: boolean; beard?: boolean; suit?: boolean; bottom: number; skirt?: boolean; top?: number };
    const LOOKS: Record<string, Look> = {
      arya: { f: false, skin: 0xd2a074, hair: "gray", hairC: 0xa6a6ad, glasses: true, suit: true, bottom: 0x1e222b },
      nadia: { f: true, skin: 0xe0b088, hair: "long", hairC: 0x2a1a12, bottom: 0x3a4252 },
      bayu: { f: false, skin: 0xc68c5f, hair: "short", hairC: 0x15151a, bottom: 0x2f3a4f },
      sinta: { f: true, skin: 0xd8a47a, hair: "bun", hairC: 0x3a2012, bottom: 0x2f2a3a, skirt: true },
      reza: { f: false, skin: 0xbf875a, hair: "curly", hairC: 0x1b1b1b, glasses: true, bottom: 0x3a3f4a },
      wulan: { f: true, skin: 0xe0b088, hair: "hijab", hairC: 0xf0e4d0, bottom: 0x3a3548, skirt: true },
      galih: { f: false, skin: 0xd2a074, hair: "bald", hairC: 0x222222, glasses: true, beard: true, bottom: 0x2d3a3a },
      dinda: { f: true, skin: 0xd8a47a, hair: "long", hairC: 0x5a3a22, bottom: 0x4a3a4a, skirt: true },
      putri: { f: true, skin: 0xe8b88f, hair: "bob", hairC: 0x2a1a30, bottom: 0x2f4a4a },
    };
    const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 }); disposables.push(bodyMat);
    type Parts = THREE.BufferGeometry[];
    const part = (list: Parts, geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
      geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
      const c = new THREE.Color(color), n = geo.attributes.position.count, arr = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) { arr[k * 3] = c.r; arr[k * 3 + 1] = c.g; arr[k * 3 + 2] = c.b; }
      geo.setAttribute("color", new THREE.BufferAttribute(arr, 3)); list.push(geo);
    };
    const finish = (list: Parts) => { const g = mergeGeometries(list, false)!; list.forEach(x => x.dispose()); disposables.push(g); const m = new THREE.Mesh(g, bodyMat); m.castShadow = true; return m; };
    const SPH = (r: number) => new THREE.SphereGeometry(r, 14, 10), BOX = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d), CAP = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 4, 10);
    const shade = (c: number, t: number, to = 0x5a3a28) => new THREE.Color(c).lerp(new THREE.Color(to), t).getHex();

    AGENTS.forEach((a, i) => {
      const g = new THREE.Group(); g.userData.agentId = a.id;
      const L = LOOKS[a.id] ?? LOOKS.bayu, top = L.suit ? 0x1e222b : parseInt(a.color.replace("#", ""), 16);
      // Kepala: wajah, rambut, aksesori (titik asal = pusat kepala)
      const hp: Parts = [];
      part(hp, SPH(0.25), L.skin, 0, 0, 0, 0.88, 1.08, 0.96);
      [-1, 1].forEach(sd => {
        part(hp, SPH(0.04), L.skin, sd * 0.225, 0, 0, 0.5, 1, 1);
      });
      part(hp, SPH(0.036), shade(L.skin, 0.12), 0, -0.04, 0.245, 1, 1.15, 1);
      if (L.glasses) {
        [-1, 1].forEach(sd => part(hp, new THREE.TorusGeometry(0.058, 0.007, 6, 18), 0x15151a, sd * 0.085, 0.035, 0.245));
        part(hp, BOX(0.05, 0.01, 0.01), 0x15151a, 0, 0.045, 0.248);
      }
      if (L.beard) { part(hp, SPH(0.1), L.hairC, 0, -0.17, 0.1, 1, 0.8, 0.9); part(hp, BOX(0.1, 0.02, 0.025), L.hairC, 0, -0.095, 0.232); }
      const hc = L.hairC, capGeo = () => new THREE.SphereGeometry(0.268, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
      switch (L.hair) {
        case "short": case "gray": part(hp, capGeo(), hc, 0, 0.03, -0.015, 0.92, 1.1, 1.0, -0.2); part(hp, BOX(0.36, 0.06, 0.08), hc, 0.03, 0.2, 0.17, 1, 1, 1, 0.5, 0, -0.08); break;
        case "long": part(hp, capGeo(), hc, 0, 0.03, -0.015, 0.92, 1.1, 1.0, -0.2); part(hp, BOX(0.2, 0.07, 0.08), hc, -0.1, 0.2, 0.17, 1, 1, 1, 0.5, 0, 0.35); part(hp, BOX(0.46, 0.62, 0.13), hc, 0, -0.22, -0.17); part(hp, BOX(0.05, 0.4, 0.2), hc, -0.225, -0.1, -0.05); part(hp, BOX(0.05, 0.4, 0.2), hc, 0.225, -0.1, -0.05); break;
        case "bob": part(hp, capGeo(), hc, 0, 0.03, -0.015, 0.92, 1.1, 1.0, -0.2); part(hp, BOX(0.46, 0.32, 0.14), hc, 0, -0.1, -0.17); part(hp, BOX(0.05, 0.28, 0.2), hc, -0.225, -0.06, -0.03); part(hp, BOX(0.05, 0.28, 0.2), hc, 0.225, -0.06, -0.03); break;
        case "bun": part(hp, capGeo(), hc, 0, 0.03, -0.015, 0.92, 1.1, 1.0, -0.2); part(hp, SPH(0.11), hc, 0, 0.27, -0.12); break;
        case "curly": [[0, 0.25, 0], [-0.15, 0.2, 0], [0.15, 0.2, 0], [0, 0.2, -0.15], [-0.14, 0.12, -0.13], [0.14, 0.12, -0.13], [0, 0.22, 0.1]].forEach(([x, y, z]) => part(hp, SPH(0.13), hc, x, y, z)); break;
        case "hijab": part(hp, SPH(0.3), hc, 0, 0.02, -0.065, 0.93, 1.05, 0.95); part(hp, BOX(0.6, 0.42, 0.3), hc, 0, -0.33, -0.08); part(hp, SPH(0.28), hc, 0, -0.3, -0.06, 1.05, 0.7, 0.9); break;
        default: break;
      }
      const head = finish(hp); head.position.y = 1.55;
      { const ft = faceTex(L.f, L.hairC, [0x4a2c1a, 0x3a2212, 0x5a3a20][i % 3], Boolean(L.beard)); disposables.push(ft);
        const fgm = new THREE.SphereGeometry(0.2535, 32, 24, Math.PI / 2 - 0.75, 1.5, Math.PI / 2 - 0.7, 1.4); fgm.scale(0.88, 1.08, 0.96); disposables.push(fgm);
        const fm = new THREE.MeshStandardMaterial({ map: ft, transparent: true, roughness: 0.55, depthWrite: false }); disposables.push(fm);
        const face = new THREE.Mesh(fgm, fm); face.renderOrder = 2; head.add(face); }
      // Badan: leher, kemeja/jas, dasi, rok (titik asal = pusat badan)
      const bp: Parts = [];
      part(bp, CAP(0.26, 0.45), top, 0, 0, 0, L.f ? 1.0 : 1.18, 1, 0.78);
      part(bp, new THREE.CylinderGeometry(0.075, 0.09, 0.2, 10), L.skin, 0, 0.55, 0.01);
      part(bp, BOX(0.11, 0.05, 0.2), 0xf4f1ea, -0.07, 0.5, 0.07, 1, 1, 1, 0.3, 0, 0.4); part(bp, BOX(0.11, 0.05, 0.2), 0xf4f1ea, 0.07, 0.5, 0.07, 1, 1, 1, 0.3, 0, -0.4);
      if (!L.suit) [0.3, 0.14, -0.02].forEach(y => part(bp, SPH(0.014), 0xf5f1e8, 0, y, 0.2, 1, 1, 0.5));
      part(bp, BOX(0.56, 0.04, 0.3), 0x1a1a1f, 0, -0.34, 0, L.f ? 0.92 : 1.1, 1, 0.92); part(bp, BOX(0.07, 0.05, 0.02), 0xc9a24a, 0, -0.34, 0.145, 1, 1, 1);
      if (L.suit) { part(bp, BOX(0.14, 0.42, 0.03), 0xffffff, 0, 0.28, 0.2); part(bp, BOX(0.06, 0.4, 0.035), parseInt(a.color.replace("#", ""), 16), 0, 0.22, 0.22); }
      else part(bp, BOX(0.5, 0.05, 0.03), shade(top, 0.25, 0xffffff), 0, 0.12, 0.2);
      part(bp, BOX(0.5, 0.12, 0.3), L.bottom, 0, -0.43, 0, L.f ? 0.9 : 1.1, 1, 0.9);
      if (L.skirt) part(bp, new THREE.CylinderGeometry(0.28, 0.4, 0.55, 18), L.bottom, 0, -0.62, 0);
      const body = finish(bp); body.position.y = 0.72;
      // Tangan & kaki
      const mkArm = (x: number) => {
        const pv = new THREE.Group(); pv.position.set(x, 0.3, 0);
        const ap: Parts = []; part(ap, SPH(0.1), top, 0, 0, 0); part(ap, CAP(0.072, 0.17), top, 0, -0.18, 0); pv.add(finish(ap));
        const ev = new THREE.Group(); ev.position.set(0, -0.34, 0); ev.rotation.x = -0.2; pv.add(ev); pv.userData.elbow = ev;
        const fp: Parts = []; part(fp, SPH(0.066), top, 0, 0, 0); part(fp, CAP(0.062, 0.18), top, 0, -0.17, 0); part(fp, BOX(0.075, 0.07, 0.035), L.skin, 0, -0.37, 0);
        [-0.027, -0.009, 0.009, 0.027].forEach(fx => part(fp, CAP(0.011, 0.05), L.skin, fx, -0.43, 0)); part(fp, CAP(0.012, 0.04), L.skin, x < 0 ? 0.045 : -0.045, -0.38, 0.01, 1, 1, 1, 0, 0, x < 0 ? -0.6 : 0.6);
        ev.add(finish(fp)); body.add(pv); return pv;
      };
      const mkLeg = (x: number) => { const pv = new THREE.Group(); pv.position.set(x, 0.42, 0); const lp: Parts = []; part(lp, CAP(0.095, 0.3), L.skirt ? L.skin : L.bottom, 0, -0.2, 0); part(lp, BOX(0.15, 0.08, 0.27), L.skirt || L.f ? 0x2a2018 : 0x1a1a1f, 0, -0.43, 0.05); const m = finish(lp); pv.add(m); g.add(pv); return pv; };
      const arms = [mkArm(-0.42), mkArm(0.42)], legs = [mkLeg(-0.14), mkLeg(0.14)];
      const ringG = new THREE.RingGeometry(0.5, 0.62, 40); disposables.push(ringG);
      const ring = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: a.color, transparent: true, opacity: 0.75, side: THREE.DoubleSide })); disposables.push(ring.material as THREE.Material);
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
      const lab = textSprite((gx, w, h, ...r) => {
        const [name, status, wait] = r as [string, string, boolean];
        gx.fillStyle = "#0b0f13e6"; gx.beginPath(); gx.roundRect(6, 6, w - 12, h - 12, 40); gx.fill();
        gx.lineWidth = 6; gx.strokeStyle = wait ? "#ff6a3d" : "#2a323b"; gx.stroke();
        gx.textAlign = "center"; gx.fillStyle = "#fff"; gx.font = "700 46px system-ui,sans-serif"; gx.fillText(name, w / 2, 64);
        gx.fillStyle = wait ? "#ffb59d" : "#9aa5b1"; gx.font = "500 34px system-ui,sans-serif"; gx.fillText(status, w / 2, 108);
      }, 420, 140, 3.1);
      lab.sp.position.y = 2.75;
      const bang = textSprite((gx, w, h) => { gx.fillStyle = "#ff6a3d"; gx.beginPath(); gx.arc(w / 2, h / 2, w / 2 - 4, 0, 7); gx.fill(); gx.fillStyle = "#fff"; gx.font = "800 70px system-ui,sans-serif"; gx.textAlign = "center"; gx.textBaseline = "middle"; gx.fillText("!", w / 2, h / 2 + 3); }, 100, 100, 0.7);
      bang.redraw(); bang.sp.position.y = 3.7; bang.sp.visible = false;
      const bub = textSprite((gx, w, h, ...r) => {
        const txt = String(r[0] ?? ""); gx.font = "600 34px system-ui,sans-serif";
        const words = txt.split(" "), lines: string[] = []; let cur = "";
        words.forEach(wd => { if (gx.measureText(cur + " " + wd).width > w - 64 && cur) { lines.push(cur); cur = wd; } else cur = cur ? cur + " " + wd : wd; }); lines.push(cur);
        gx.fillStyle = "#ffffff"; gx.strokeStyle = "#1c232b"; gx.lineWidth = 5; gx.beginPath(); gx.roundRect(8, 8, w - 16, h - 40, 28); gx.fill(); gx.stroke();
        gx.beginPath(); gx.moveTo(w / 2 - 14, h - 33); gx.lineTo(w / 2, h - 6); gx.lineTo(w / 2 + 14, h - 33); gx.fillStyle = "#fff"; gx.fill();
        gx.fillStyle = "#1c232b"; gx.textAlign = "center"; gx.textBaseline = "middle";
        const lh = 40, y0 = (h - 32) / 2 - ((lines.length - 1) * lh) / 2; lines.slice(0, 3).forEach((ln, k) => gx.fillText(ln, w / 2, y0 + k * lh));
      }, 440, 170, 3.6);
      bub.sp.position.y = 4.35; bub.sp.visible = false; bub.sp.renderOrder = 20; (bub.sp.material as THREE.SpriteMaterial).depthTest = false;
      g.add(body, head, lab.sp, bang.sp, bub.sp);
      const stallX = [1.5, 4.5, 7.5, 10.5, 13.5, -1.5, -4.5, -7.5, -10.5][i % 9], hs = houses[(i * 5 + 1) % houses.length];
      const carG = furn(0, 0, 0, add => {
        const cc = parseInt(a.color.replace("#", ""), 16);
        add(1.8, 0.7, 4.0, cc, 0, 0.55, 0); add(1.6, 0.55, 2.1, 0xcfe0ec, 0, 1.15, -0.1, { roughness: 0.2 });
        [-0.85, 0.85].forEach(sx => [-1.3, 1.3].forEach(sz => add(0.25, 0.6, 0.6, 0x1a1a1f, sx, 0.3, sz)));
        [-0.6, 0.6].forEach(sx => add(0.3, 0.12, 0.05, 0xfff2b0, sx, 0.6, 2.01, { emissive: 0xfff2b0, emissiveIntensity: 0.3 }));
      });
      g.position.copy(DOOR); g.visible = false; scene.add(g);
      actors[a.id] = { g, body, head, redraw: lab.redraw, bang: bang.sp, status: "", wait: false, target: DOOR.clone(), placed: false, absent: false, idx: i, arms, legs, path: [], phase: "home", script: [], car: carG, stall: stallX, hs, bt: 0, bsp: bub.sp,
        say: (t: string) => { bub.redraw(t); bub.sp.visible = true; (bub.sp.material as THREE.SpriteMaterial).opacity = 1; actors[a.id].bt = 4.2 + t.length * 0.03; chatRef.current?.(a.name, t); } };
    });

    // Jalur jalan lewat pintu (tidak menembus tembok)
    const V = (x: number, z: number) => new THREE.Vector3(x, 0, z);
    type Room = "tayang" | "deck" | "kantin" | "prod" | "tinjau" | "pim" | "riset" | "cafe" | "spine";
    const roomOf = (x: number, z: number): Room => {
      if (z > 7.5) return x > 10.6 ? "deck" : "tayang";
      if (x > 14.6 && z < 6.2) return "kantin";
      if (z < -3.75 && x < -5.5) return "pim";
      if (z < -3.75 && x > 5.5) return "riset";
      if (z < -1.9 && x > -4.9 && x < 4.9) return "cafe";
      if (z > -0.75 && z < 5.75) { if (x < -2) return "prod"; if (x > 5.5) return "tinjau"; }
      return "spine";
    };
    const routeOut = (r: Room, p: THREE.Vector3): THREE.Vector3[] => {
      switch (r) {
        case "prod": case "tinjau": return [V(p.x, 4), V(1.8, 4)];
        case "pim": return [V(-9, -4.9), V(-9, -2.25), V(1.8, -2.25)];
        case "riset": return [V(9, -4.9), V(9, -2.25), V(1.8, -2.25)];
        case "cafe": return [V(1.8, -2.25)];
        case "kantin": return [V(17, 6.6), V(1.8, 6.6)];
        case "tayang": return [V(p.x, 12.2), V(3, 12.2), V(3, 6.6), V(1.8, 6.6)];
        case "deck": return [V(11.5, 12.2), V(3, 12.2), V(3, 6.6), V(1.8, 6.6)];
        default: return [V(1.8, Math.min(6.6, Math.max(-2.25, p.z)))];
      }
    };
    const buildPath = (from: THREE.Vector3, to: THREE.Vector3) => {
      const rf = roomOf(from.x, from.z), rt = roomOf(to.x, to.z);
      if (rf === rt && rf !== "spine") return [to.clone()];
      return [...routeOut(rf, from), ...routeOut(rt, to).reverse(), to.clone()];
    };

    if (lite) scene.add(new THREE.AmbientLight(0xffffff, 0.75)); // pengganti pantulan lingkungan
    if (lite) {
      // Mode ringan: material Lambert (jauh lebih murah dari PBR), tanpa bayangan
      const cache = new Map<THREE.Material, THREE.Material>();
      scene.traverse(o => {
        const m = o as THREE.Mesh; if (!m.isMesh) return;
        const st = m.material as THREE.MeshStandardMaterial; if (!st.isMeshStandardMaterial) return;
        let lm = cache.get(st);
        if (!lm) { lm = new THREE.MeshLambertMaterial({ color: st.color, map: st.map, vertexColors: st.vertexColors, emissive: st.emissive, emissiveIntensity: st.emissiveIntensity, transparent: st.transparent, opacity: st.opacity, side: st.side }); cache.set(st, lm); disposables.push(lm); }
        m.material = lm; m.castShadow = false; m.receiveShadow = false;
      });
    }
    let selectedId: string | null = null;
    let focus: { target: THREE.Vector3; cam: THREE.Vector3 } | null = null;

    // ===== Siklus harian: rumah <-> kantor, dan percakapan =====
    let lastSt: Record<string, string> = {}, lastWait = new Set<string>(), curNow = 510, lastNow: number | null = null;
    const applyLast = () => {
      AGENTS.forEach(a => {
        const A = actors[a.id], raw = lastSt[a.id] ?? "Belum masuk", wait = lastWait.has(a.id);
        const status = ABSENT.includes(raw) ? (A.phase === "office" ? "Istirahat" : A.phase === "busy" ? "Di perjalanan" : "Di rumah") : raw;
        if (A.status !== status || A.wait !== wait) { A.status = status; A.wait = wait; A.redraw(a.name, status, wait); A.bang.visible = wait && A.phase === "office"; }
        const nt = status === "Istirahat" ? LOUNGE[A.idx] : seat[a.id] ?? LOUNGE[A.idx];
        if (A.phase === "office" && A.placed && nt.distanceToSquared(A.target) > 0.01) A.path = buildPath(A.g.position, nt);
        A.target = nt;
      });
    };
    const P = (x: number, z: number) => new THREE.Vector3(x, 0, z);
    const SZ = 25.2;
    const carOut = (A: Actor) => {
      const { spot } = A.hs, east = spot[0] > -48, xs = A.stall;
      const r = [P(xs, 27.9), P(0, 27.9), P(0, 38), P(-49.2, 38)];
      if (east) r.push(P(-49.2, spot[1] + 4), P(-46.8, spot[1] + 1.5), P(-46.8, spot[1])); else r.push(P(-49.2, spot[1]));
      return r;
    };
    const carBack = (A: Actor) => {
      const { spot } = A.hs, east = spot[0] > -48, xs = A.stall;
      return [...(east ? [] : [P(-46.8, spot[1] + 2)]), P(-46.8, 34), P(0, 34), P(0, 27.9), P(xs, 27.9), P(xs, SZ)];
    };
    const parkHome = (A: Actor) => { A.car.position.set(A.hs.spot[0], 0, A.hs.spot[1]); A.car.rotation.y = 0; };
    const parkWork = (A: Actor) => { A.car.position.set(A.stall, 0, SZ); A.car.rotation.y = Math.PI; };
    const snap = (A: Actor, want: "home" | "office") => {
      A.script = []; A.path = []; A.phase = want; A.placed = true;
      applyLast();
      if (want === "home") { A.g.visible = false; parkHome(A); } else { A.g.position.copy(A.target); A.g.visible = true; parkWork(A); }
    };
    const goWork = (A: Actor) => {
      A.phase = "busy"; applyLast(); const h = A.hs;
      A.script = [
        { k: "show", p: P(h.inner[0], h.inner[1]) }, { k: "say", t: "Berangkat dulu ya, dah!" },
        { k: "walk", pts: [P(h.front[0], h.front[1]), P(h.side[0], h.side[1])] }, { k: "hide" },
        { k: "drive", pts: carBack(A) },
        { k: "show", p: P(A.stall, 21.9) }, { k: "walk", pts: [P(A.stall, 21.3), P(0, 21.3), P(0, 13)] }, { k: "arrive" },
      ];
    };
    const goHome = (A: Actor) => {
      A.phase = "busy"; applyLast(); const h = A.hs;
      A.script = [
        { k: "say", t: "Sudah selesai, saya pulang duluan!" },
        { k: "walk", pts: [...buildPath(A.g.position, P(0, 13)), P(0, 21.3), P(A.stall, 21.3)] }, { k: "hide" },
        { k: "drive", pts: carOut(A) },
        { k: "show", p: P(h.side[0], h.side[1]) }, { k: "walk", pts: [P(h.front[0], h.front[1]), P(h.inner[0], h.inner[1])] }, { k: "say", t: "Sampai rumah. Capek, tapi puas!" }, { k: "hide" }, { k: "home" },
      ];
    };
    const DEP = (i: number) => 372 + i * 5, LEAVE = (i: number) => 1085 + i * 4;
    const evaluate = (jump: boolean) => {
      AGENTS.forEach(a => {
        const A = actors[a.id], want = curNow >= DEP(A.idx) && curNow < LEAVE(A.idx) ? "office" : "home";
        if (jump || !A.placed) snap(A, want);
        else if (A.phase === "home" && want === "office") goWork(A);
        else if (A.phase === "office" && want === "home") goHome(A);
      });
    };
    const swing = (A: Actor, on: boolean) => {
      if (on) {
        A.body.position.y = 0.72 + Math.abs(Math.sin(elapsed * 11)) * 0.1;
        const sw = Math.sin(elapsed * 11) * 0.7; A.legs[0].rotation.x = sw; A.legs[1].rotation.x = -sw; A.arms[0].rotation.x = -sw * 0.8; A.arms[1].rotation.x = sw * 0.8; A.arms.forEach(m => { (m.userData.elbow as THREE.Group).rotation.x = -0.35; });
      } else { A.body.position.y = 0.72; A.legs.forEach(l => { l.rotation.x = 0; }); A.arms.forEach(m => { m.rotation.x = 0; (m.userData.elbow as THREE.Group).rotation.x = -0.2; }); }
    };
    const runScript = (A: Actor, dt: number) => {
      for (let guard = 0; guard < 6 && A.script.length; guard++) {
        const st = A.script[0];
        if (st.k === "hide") { A.g.visible = false; A.script.shift(); continue; }
        if (st.k === "show") { A.g.position.copy(st.p); A.g.visible = true; A.script.shift(); continue; }
        if (st.k === "say") { A.say(st.t); A.script.shift(); continue; }
        if (st.k === "home") { A.phase = "home"; A.script.shift(); applyLast(); continue; }
        if (st.k === "arrive") { A.phase = "office"; A.script.shift(); applyLast(); A.path = buildPath(A.g.position, A.target); A.say("Pagi! Siap kerja hari ini."); return; }
        const goal = st.pts[0]; if (!goal) { A.script.shift(); continue; }
        if (st.k === "walk") {
          const d = goal.clone().sub(A.g.position); d.y = 0; const dist = d.length();
          if (dist < 0.06) { st.pts.shift(); continue; }
          d.normalize(); A.g.position.addScaledVector(d, Math.min(dist, 3.4 * dt)); A.g.rotation.y = Math.atan2(d.x, d.z); swing(A, true); return;
        }
        // drive
        const c = A.car, d = goal.clone().sub(c.position); d.y = 0; const dist = d.length();
        if (dist < 0.15) { st.pts.shift(); continue; }
        d.normalize(); c.position.addScaledVector(d, Math.min(dist, 15 * dt));
        const want = Math.atan2(d.x, d.z); const dy = ((want - c.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; c.rotation.y += dy * Math.min(1, dt * 7);
        return;
      }
      swing(A, false);
    };
    // Percakapan
    const WORK: [string, string][] = [
      ["{b}, brief klip hari ini sudah masuk?", "Sudah, tinggal saya pecah jadi tiga hook."],
      ["Render batch pertama sudah jalan, ya.", "Mantap, nanti saya cek kualitas subtitlenya."],
      ["Hook yang ini kurang kuat nggak sih?", "Coba potong 3 detik pertama, langsung ke inti."],
      ["{b}, jadwal posting jam berapa?", "Jam 7 malam, pas waktu ramai."],
      ["Tolong QA klip nomor 4 ya.", "Siap, audionya agak pecah, saya perbaiki."],
      ["Ada yang butuh persetujuan saya?", "Dua klip menunggu keputusan, {b}."],
      ["Tren minggu ini lagi naik di konten podcast.", "Oke, kita ambil momen lucunya saja."],
    ];
    const CASUAL: [string, string][] = [
      ["Kopinya enak banget hari ini.", "Iya, tambah satu lagi ah."],
      ["{b}, makan siang apa nih?", "Nasi goreng kantin kayaknya."],
      ["Semalam nonton apa?", "Serial baru, bikin begadang!"],
      ["Macet nggak tadi pagi?", "Lancar, untung berangkat pagi."],
    ];
    const SOLO = ["Hmm, sedikit lagi selesai...", "Kopi dulu, baru lanjut.", "Deadline mepet, semangat!", "Klip ini bakal viral nih."];
    const queue: { at: number; A: Actor; t: string }[] = [];
    let chatT = 3, reT = 0;
    const talk = () => {
      const here = Object.values(actors).filter(A => A.phase === "office" && A.g.visible && !A.script.length);
      if (!here.length) return;
      const a = here[Math.floor(Math.random() * here.length)];
      const near = here.filter(o => o !== a && roomOf(o.g.position.x, o.g.position.z) === roomOf(a.g.position.x, a.g.position.z) && o.g.position.distanceTo(a.g.position) < 9);
      if (!near.length) { if (Math.random() < 0.5) queue.push({ at: elapsed, A: a, t: SOLO[Math.floor(Math.random() * SOLO.length)] }); return; }
      const b = near[Math.floor(Math.random() * near.length)];
      const both = a.status === "Istirahat" && b.status === "Istirahat", set = both ? CASUAL : WORK, pr = set[Math.floor(Math.random() * set.length)];
      const nm = (A: Actor) => AGENTS[A.idx].name.split(" ")[0];
      queue.push({ at: elapsed, A: a, t: pr[0].replace("{b}", nm(b)) }, { at: elapsed + 2.8, A: b, t: pr[1].replace("{b}", nm(a)) });
      [a, b].forEach((X, k) => { const o = k ? a : b; X.g.rotation.y = Math.atan2(o.g.position.x - X.g.position.x, o.g.position.z - X.g.position.z); });
    };
    const chatTick = (dt: number) => {
      reT += dt; if (reT > 1) { reT = 0; evaluate(false); }
      chatT -= dt; if (chatT <= 0) { chatT = 4.5 + Math.random() * 3.5; talk(); }
      for (let k = queue.length - 1; k >= 0; k--) if (queue[k].at <= elapsed) { const q = queue.splice(k, 1)[0]; if (q.A.phase === "office" && q.A.g.visible) q.A.say(q.t); }
      Object.values(actors).forEach(A => { if (A.bt > 0) { A.bt -= dt; (A.bsp.material as THREE.SpriteMaterial).opacity = Math.min(1, A.bt / 0.6); if (A.bt <= 0) A.bsp.visible = false; } });
    };

    api.current = {
      apply(st, waitSet) { lastSt = st; lastWait = waitSet; applyLast(); },
      select(id) {
        selectedId = id;
        if (id) {
          const p = actors[id].g.position;
          focus = { target: new THREE.Vector3(p.x, 1, p.z), cam: new THREE.Vector3(p.x + 4, 7, p.z + 9) };
        } else focus = null;
      },
      setTime(now, mood) {
        const jump = lastNow === null || now < lastNow || now - lastNow > 45; lastNow = now; curNow = now; evaluate(jump);
        const t = Math.min(Math.max((now - 360) / (1140 - 360), 0), 1), sday = Math.sin(Math.PI * t);
        const d = mood === "night" ? 0 : mood === "day" ? 1 : sday;
        const night = mood === "night" ? 1 : mood === "day" ? 0 : Math.min(1, Math.max(0, 1 - sday / 0.45));
        sun.intensity = 0.15 + 1.55 * d; hemi.intensity = 0.3 + 0.85 * d; warm.intensity = 0.55 * night;
        sun.color.copy(lerpColor(0x8fa8ff, 0xffc58a, Math.min(1, d * 3))).lerp(new THREE.Color(0xffffff), Math.min(1, Math.max(0, d * 1.6 - 0.6)));
        const sky = lerpColor(0x070c20, 0x1f3f7a, d); if (mood === "auto") sky.lerp(new THREE.Color(0x3a2250), Math.max(0, t - 0.8) * 4);
        (scene.background as THREE.Color).copy(sky); (scene.fog as THREE.Fog).color.copy(sky);
        windows.forEach(w => { const m = w.material as THREE.MeshStandardMaterial; m.emissiveIntensity = 0.35 + 0.9 * night; m.emissive.copy(lerpColor(0x2a6f99, 0xffc060, night)); });
        lampMeshes.forEach(m => { (m.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.2 + 1.9 * night; });
        glows.forEach(gl => { gl.sp.visible = night > 0.02; (gl.sp.material as THREE.SpriteMaterial).opacity = night * 0.9; });
        stars.visible = night > 0.05; starMat.opacity = night;
      },
    };

    // Klik agen
    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
    let down: [number, number] | null = null;
    const pick = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(Object.values(actors).filter(A => A.g.visible).map(A => A.g), true)[0];
      if (!hit) return null;
      let o: THREE.Object3D | null = hit.object; while (o && !o.userData.agentId) o = o.parent;
      return o ? (o.userData.agentId as string) : null;
    };
    const dom = renderer.domElement;
    const onDown = (e: PointerEvent) => { down = [e.clientX, e.clientY]; focus = null; };
    const onUp = (e: PointerEvent) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) <= 5) pickRef.current(pick(e)); down = null; };
    const onMove = (e: PointerEvent) => { if (e.buttons === 0) dom.style.cursor = pick(e) ? "pointer" : "grab"; };
    dom.addEventListener("pointerdown", onDown); dom.addEventListener("pointerup", onUp); dom.addEventListener("pointermove", onMove);

    // Loop
    let raf = 0, last = performance.now(), elapsed = 0;
    // Kualitas adaptif: bila perangkat lambat, turunkan resolusi lalu matikan bayangan
    let quality = 0, frames = 0, acc = 0, cnt = 0;
    const degrade = () => {
      quality++;
      if (quality === 1) { renderer.setPixelRatio(1); sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.mapSize.set(1024, 1024); }
      else { renderer.setPixelRatio(0.8); sun.castShadow = false; }
      resize();
    };
    const frame = () => {
      if (lite && performance.now() - last < 30) { raf = requestAnimationFrame(frame); return; }
      const t0 = performance.now(), dt = Math.min((t0 - last) / 1000, 0.1); last = t0; elapsed += dt; anim.forEach(f => f(elapsed));
      if (++frames > 90 && document.visibilityState === "visible") { acc += dt; cnt++; if (cnt >= 60) { if (acc / cnt > 0.03 && quality < 2) degrade(); acc = 0; cnt = 0; } }
      chatTick(dt);
      Object.entries(actors).forEach(([id, A]) => {
        if (A.phase !== "office") { runScript(A, dt * Math.min(Math.max(speedRef.current, 1), 6)); A.head.position.y = A.body.position.y + 0.83; return; }
        const goal = A.path[0] ?? A.target;
        const d = goal.clone().sub(A.g.position); d.y = 0;
        const dist = d.length();
        if (dist > 0.05) {
          d.normalize(); A.g.position.addScaledVector(d, Math.min(dist, 3.4 * dt));
          A.g.rotation.y = Math.atan2(d.x, d.z);
          A.body.position.y = 0.72 + Math.abs(Math.sin(elapsed * 11)) * 0.1;
          const sw = Math.sin(elapsed * 11) * 0.7; A.legs[0].rotation.x = sw; A.legs[1].rotation.x = -sw; A.arms[0].rotation.x = -sw * 0.8; A.arms[1].rotation.x = sw * 0.8; A.arms.forEach(m => { (m.userData.elbow as THREE.Group).rotation.x = -0.35; });
        } else if (A.path.length) {
          A.path.shift();
        } else {
          A.body.position.y = 0.72 + Math.sin(elapsed * 2 + A.idx) * 0.015;
          A.legs.forEach(l => { l.rotation.x = 0; });
          const work = !A.absent && A.status !== "Istirahat";
          A.arms[0].rotation.x = work ? -0.65 + Math.sin(elapsed * 14 + A.idx) * 0.08 : 0; A.arms[1].rotation.x = work ? -0.65 + Math.cos(elapsed * 13 + A.idx) * 0.08 : 0; A.arms.forEach(m => { (m.userData.elbow as THREE.Group).rotation.x = work ? -1.05 : -0.2; });
          A.g.rotation.y = !A.absent && A.status !== "Istirahat" ? Math.PI : 0;
        }
        A.head.position.y = A.body.position.y + 0.83;
        if (A.bang.visible) A.bang.position.y = 3.7 + Math.sin(elapsed * 5) * 0.12;
        const hl = id === selectedId ? 1.12 : 1; A.body.scale.setScalar(hl); A.head.scale.setScalar(hl);
      });
      if (focus) {
        controls.target.lerp(focus.target, 0.07); camera.position.lerp(focus.cam, 0.05);
        if (controls.target.distanceTo(focus.target) < 0.05 && camera.position.distanceTo(focus.cam) < 0.1) focus = null;
      }
      controls.update();
      renderer.render(scene, camera);
      raf = requestAnimationFrame(frame);
    };
    const resize = () => { const w = el.clientWidth || 1, h = el.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    const ro = new ResizeObserver(resize); ro.observe(el); resize();
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf); ro.disconnect();
      dom.removeEventListener("pointerdown", onDown); dom.removeEventListener("pointerup", onUp); dom.removeEventListener("pointermove", onMove);
      controls.dispose(); disposables.forEach(d => d.dispose()); renderer.dispose(); dom.remove(); api.current = null;
    };
  }, [onReady, qmode]);

  useEffect(() => { api.current?.apply(state, waiting); }, [state, waiting]);
  useEffect(() => { api.current?.select(selected); }, [selected]);
  useEffect(() => { api.current?.setTime(now, mood); }, [now, mood]);

  return <div ref={host} className="absolute inset-0" />;
}
