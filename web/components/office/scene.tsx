"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { AGENTS } from "@/lib/agents";

type Api = { apply: (state: Record<string, string>, waiting: Set<string>) => void; select: (id: string | null) => void; setTime: (now: number) => void };
type Props = { state: Record<string, string>; waiting: Set<string>; selected: string | null; now: number; onPick: (id: string | null) => void; onReady?: (ok: boolean) => void };

const ABSENT = ["Belum masuk", "Sudah pulang"];
const DESKS: Record<string, [number, number]> = {
  arya: [-10, -8.2], nadia: [10, -8.2], bayu: [-13, 1.6], sinta: [-9, 1.6], reza: [-5, 1.6], wulan: [10, 1.6], galih: [-6, 9.6], dinda: [0, 9.6], putri: [6, 9.6],
};
const ZONES: Record<string, { c: [number, number]; size: [number, number]; color: number }> = {
  "Ruang Pimpinan": { c: [-10, -7], size: [9, 6.5], color: 0x2a2433 },
  Riset: { c: [10, -7], size: [9, 6.5], color: 0x1d3140 },
  Produksi: { c: [-9, 2.5], size: [14, 6.5], color: 0x2a2a1e },
  "Tinjau & QA": { c: [10, 2.5], size: [9, 6.5], color: 0x2e2a1a },
  "Tayang & Distribusi": { c: [0, 10.5], size: [20, 6], color: 0x1d2c24 },
};

const lerpColor = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);

function textSprite(draw: (g: CanvasRenderingContext2D, w: number, h: number, ...a: unknown[]) => void, w: number, h: number, scale: number) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(scale, (scale * h) / w, 1);
  const redraw = (...a: unknown[]) => { const g = c.getContext("2d")!; g.clearRect(0, 0, w, h); draw(g, w, h, ...a); tex.needsUpdate = true; };
  return { sp, redraw };
}

export function OfficeScene({ state, waiting, selected, now, onPick, onReady }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const pickRef = useRef(onPick);

  useEffect(() => { pickRef.current = onPick; }, [onPick]);

  useEffect(() => {
    const el = host.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { onReady?.(false); return; }
    onReady?.(true);
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1b2a38);
    scene.fog = new THREE.Fog(0x1b2a38, 40, 75);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    const narrow = el.clientWidth < 820;
    camera.position.set(-1, narrow ? 40 : 22, narrow ? 42 : 27);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(-1, 0, 2);
    controls.enableDamping = true; controls.maxPolarAngle = Math.PI / 2.15; controls.minDistance = 5; controls.maxDistance = 80;

    const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x1b2a33, 1.1); scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(-10, 22, 12); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 16, bottom: -16, near: 1, far: 60 });
    scene.add(sun);

    const disposables: { dispose: () => void }[] = [];
    const mat = (color: THREE.ColorRepresentation, o: THREE.MeshStandardMaterialParameters = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0.05, ...o }); disposables.push(m); return m; };
    const box = (w: number, h: number, d: number, color: THREE.ColorRepresentation, x: number, y: number, z: number, o: THREE.MeshStandardMaterialParameters = {}) => {
      const g = new THREE.BoxGeometry(w, h, d); disposables.push(g);
      const m = new THREE.Mesh(g, mat(color, o)); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; scene.add(m); return m;
    };

    // Lantai, dinding, jendela
    const fg = new THREE.PlaneGeometry(40, 28); disposables.push(fg);
    const floor = new THREE.Mesh(fg, mat(0x16222a)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const grid = new THREE.GridHelper(40, 40, 0x24343e, 0x1c2a33); grid.position.y = 0.01; scene.add(grid);
    box(40, 3, 0.3, 0x1f2d36, 0, 1.5, -14); box(0.3, 3, 28, 0x1f2d36, -20, 1.5, 0);
    const windows: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) windows.push(box(3.2, 1.6, 0.1, 0x7fd0ff, -14 + i * 7, 1.7, -13.8, { emissive: 0x2a6f99, emissiveIntensity: 0.7 }));

    Object.entries(ZONES).forEach(([name, z]) => {
      box(z.size[0], 0.12, z.size[1], z.color, z.c[0], 0.06, z.c[1]).castShadow = false;
      const { sp, redraw } = textSprite((g, w, h) => { g.fillStyle = "#9db6c4"; g.font = "700 44px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(name.toUpperCase(), w / 2, h / 2); }, 640, 80, 6.4);
      redraw(); sp.position.set(z.c[0], 0.5, z.c[1] - z.size[1] / 2 + 0.4); scene.add(sp);
    });
    box(6, 0.12, 4, 0x2b3a44, 0, 0.06, -6.5).castShadow = false;
    box(3.2, 0.6, 1, 0x4a5d6a, 0, 0.3, -8); box(3.2, 0.9, 0.3, 0x4a5d6a, 0, 0.75, -8.4); box(1.4, 0.35, 0.9, 0x8a6d4b, 0, 0.18, -6.3);
    { const { sp, redraw } = textSprite((g, w, h) => { g.fillStyle = "#9db6c4"; g.font = "700 44px system-ui,sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("LOUNGE", w / 2, h / 2); }, 640, 80, 4); redraw(); sp.position.set(0, 0.5, -4.7); scene.add(sp); }
    box(3, 0.05, 1.2, 0x3a4a55, 0, 0.03, 13).castShadow = false;

    // Meja
    const seat: Record<string, THREE.Vector3> = {};
    AGENTS.forEach(a => {
      const [x, z] = DESKS[a.id];
      box(2.4, 0.12, 1.2, 0xb08a62, x, 0.95, z);
      box(0.14, 0.95, 0.9, 0x6b5238, x - 1, 0.47, z); box(0.14, 0.95, 0.9, 0x6b5238, x + 1, 0.47, z);
      box(1, 0.7, 0.06, 0x111418, x, 1.4, z - 0.3);
      box(0.9, 0.6, 0.02, new THREE.Color(a.color), x, 1.4, z - 0.26, { emissive: new THREE.Color(a.color), emissiveIntensity: 0.55 }).castShadow = false;
      box(0.1, 0.3, 0.1, 0x111418, x, 1.12, z - 0.3);
      box(0.8, 0.12, 0.8, 0x2a3640, x, 0.55, z + 1.25);
      seat[a.id] = new THREE.Vector3(x, 0, z + 1.25);
    });

    // Karakter
    const DOOR = new THREE.Vector3(0, 0, 13);
    const LOUNGE = AGENTS.map((_, i) => new THREE.Vector3(-3.6 + (i % 5) * 1.8, 0, -5.4 + Math.floor(i / 5) * 1.6));
    type Actor = { g: THREE.Group; body: THREE.Mesh; head: THREE.Mesh; redraw: (...a: unknown[]) => void; bang: THREE.Sprite; status: string; wait: boolean; target: THREE.Vector3; placed: boolean; absent: boolean; idx: number; arms: THREE.Group[]; legs: THREE.Group[] };
    const actors: Record<string, Actor> = {};
    const eyeM = new THREE.MeshBasicMaterial({ color: 0x111111 }); disposables.push(eyeM);
    AGENTS.forEach((a, i) => {
      const g = new THREE.Group(); g.userData.agentId = a.id;
      const bg = new THREE.CapsuleGeometry(0.3, 0.55, 6, 14), hg = new THREE.SphereGeometry(0.25, 20, 16), eg = new THREE.SphereGeometry(0.035, 8, 8); disposables.push(bg, hg, eg);
      const body = new THREE.Mesh(bg, mat(new THREE.Color(a.color))); body.position.y = 0.72; body.castShadow = true;
      const head = new THREE.Mesh(hg, mat(0xf0c9a4)); head.position.y = 1.55; head.castShadow = true;
      [-0.09, 0.09].forEach(dx => { const e = new THREE.Mesh(eg, eyeM); e.position.set(dx, 1.58, 0.22); g.add(e); });
      // Rambut, tangan, kaki, cincin cahaya — supaya karakter lebih hidup
      const hairCols = [0x1b1b22, 0x3b2416, 0x0f0f14, 0x6b3b1e, 0x2a1a3a, 0x151a2a, 0x4a2c12, 0x101018, 0x5a2a2a];
      const hairG = new THREE.SphereGeometry(0.27, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.58); disposables.push(hairG);
      const hair = new THREE.Mesh(hairG, mat(hairCols[i % hairCols.length])); hair.position.set(0, 0.03, -0.02); hair.rotation.x = -0.25; head.add(hair);
      const limbG = new THREE.CapsuleGeometry(0.075, 0.42, 4, 8); disposables.push(limbG);
      const mkLimb = (x: number, y: number, color: THREE.ColorRepresentation, parent: THREE.Object3D) => {
        const pv = new THREE.Group(); pv.position.set(x, y, 0);
        const m = new THREE.Mesh(limbG, mat(color)); m.position.y = -0.26; m.castShadow = true; pv.add(m); parent.add(pv); return pv;
      };
      const arms = [mkLimb(-0.38, 0.3, a.color, body), mkLimb(0.38, 0.3, a.color, body)];
      const legs = [mkLimb(-0.14, 0.42, 0x23293a, g), mkLimb(0.14, 0.42, 0x23293a, g)];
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
      g.add(body, head, lab.sp, bang.sp);
      g.position.copy(DOOR); g.visible = false; scene.add(g);
      actors[a.id] = { g, body, head, redraw: lab.redraw, bang: bang.sp, status: "", wait: false, target: DOOR.clone(), placed: false, absent: true, idx: i, arms, legs };
    });

    let selectedId: string | null = null;
    let focus: { target: THREE.Vector3; cam: THREE.Vector3 } | null = null;

    api.current = {
      apply(st, waitSet) {
        AGENTS.forEach(a => {
          const A = actors[a.id], status = st[a.id] ?? "Belum masuk", wait = waitSet.has(a.id);
          if (A.status !== status || A.wait !== wait) { A.status = status; A.wait = wait; A.redraw(a.name, status, wait); A.bang.visible = wait; }
          A.absent = ABSENT.includes(status);
          A.target = A.absent ? DOOR : status === "Istirahat" ? LOUNGE[A.idx] : seat[a.id];
          if (!A.placed) { A.g.position.copy(A.target); A.placed = true; A.g.visible = !A.absent; }
          if (!A.absent) A.g.visible = true;
        });
      },
      select(id) {
        selectedId = id;
        if (id) {
          const p = actors[id].g.position;
          focus = { target: new THREE.Vector3(p.x, 1, p.z), cam: new THREE.Vector3(p.x + 4, 7, p.z + 9) };
        } else focus = null;
      },
      setTime(now) {
        const t = Math.min(Math.max((now - 510) / (1080 - 510), 0), 1), day = Math.sin(Math.PI * t);
        sun.intensity = 0.5 + 1.2 * day; hemi.intensity = 0.55 + 0.6 * day;
        sun.color.copy(lerpColor(0xffc58a, 0xffffff, Math.min(1, day * 1.6)));
        const sky = lerpColor(0x15202b, 0x2b4258, day).lerp(new THREE.Color(0x3a2230), Math.max(0, t - 0.8) * 4);
        (scene.background as THREE.Color).copy(sky); (scene.fog as THREE.Fog).color.copy(sky);
        windows.forEach(w => { (w.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.35 + 0.9 * (1 - day); });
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
    const frame = () => {
      const t0 = performance.now(), dt = Math.min((t0 - last) / 1000, 0.1); last = t0; elapsed += dt;
      Object.entries(actors).forEach(([id, A]) => {
        const d = A.target.clone().sub(A.g.position); d.y = 0;
        const dist = d.length();
        if (dist > 0.05) {
          d.normalize(); A.g.position.addScaledVector(d, Math.min(dist, 3.4 * dt));
          A.g.rotation.y = Math.atan2(d.x, d.z);
          A.body.position.y = 0.72 + Math.abs(Math.sin(elapsed * 11)) * 0.1;
          const sw = Math.sin(elapsed * 11) * 0.7; A.legs[0].rotation.x = sw; A.legs[1].rotation.x = -sw; A.arms[0].rotation.x = -sw; A.arms[1].rotation.x = sw;
        } else {
          A.body.position.y = 0.72 + Math.sin(elapsed * 2 + A.idx) * 0.015;
          A.legs.forEach(l => { l.rotation.x = 0; });
          const work = !A.absent && A.status !== "Istirahat";
          A.arms[0].rotation.x = work ? -1.0 + Math.sin(elapsed * 14 + A.idx) * 0.12 : 0; A.arms[1].rotation.x = work ? -1.0 + Math.cos(elapsed * 13 + A.idx) * 0.12 : 0;
          A.g.rotation.y = !A.absent && A.status !== "Istirahat" ? Math.PI : 0;
          if (A.absent) A.g.visible = false;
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
  }, [onReady]);

  useEffect(() => { api.current?.apply(state, waiting); }, [state, waiting]);
  useEffect(() => { api.current?.select(selected); }, [selected]);
  useEffect(() => { api.current?.setTime(now); }, [now]);

  return <div ref={host} className="absolute inset-0" />;
}
