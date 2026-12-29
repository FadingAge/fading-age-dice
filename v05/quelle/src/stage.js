// Bühne für 3D-Würfel. Zwei Arten: "tisch" (durchsichtig, bildschirmfüllend, mehrere Würfe zugleich) und "brett" (kleine Ablage im Fenster)
import * as THREE from "three";
import * as CANNON from "cannon";
import { FACES, NORMALS, roundedCube, materials } from "./dice-looks.js";
import { klangPlan, laeuft } from "./sound.js";
import { hit, panicked } from "./rules.js";
const DT = 1 / 60, MAX_STEPS = 320, UP = new THREE.Vector3(0, 1, 0), rnd = (a, b) => a + Math.random() * (b - a);
const geo = roundedCube(16, 0.15), shGeo = new THREE.PlaneGeometry(2, 2);
let shTex = null;
function shadowTex() {
  if (shTex) return shTex;
  const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, "rgba(0,0,0,.9)"); gr.addColorStop(0.55, "rgba(0,0,0,.4)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (shTex = new THREE.CanvasTexture(c));
}
function upFace(q) {
  const n = new THREE.Vector3(); let face = 1, y = -2;
  for (const f in NORMALS) { n.set(...NORMALS[f]).applyQuaternion(q); if (n.y > y) { y = n.y; face = +f; } }
  return { face, y };
}
const offsetFor = (v, face) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...NORMALS[v]), new THREE.Vector3(...NORMALS[face]));

// Ein Wurf, vorab berechnet und danach abgespielt.
// Tisch: ohne Wände, die Würfel kommen mit Schwung herein und rollen von selbst aus. Brett: mit Rand, an dem sie abprallen.
const SUB = 2, H = DT / SUB;
function attempt(items, o) {
  const world = new CANNON.World(); world.gravity.set(0, -o.g, 0); world.solver.iterations = 12;
  const mD = new CANNON.Material("d"), mB = new CANNON.Material("b"), mW = new CANNON.Material("w");
  world.addContactMaterial(new CANNON.ContactMaterial(mD, mB, { friction: 0.32, restitution: 0.45 })); world.addContactMaterial(new CANNON.ContactMaterial(mD, mD, { friction: 0.15, restitution: 0.4 })); world.addContactMaterial(new CANNON.ContactMaterial(mD, mW, { friction: 0.05, restitution: 0.6 }));
  const wall = (kind, x, z, axis, ang) => { const b = new CANNON.Body({ mass: 0, material: kind === "wall" ? mW : mB }); b.addShape(new CANNON.Plane()); b.position.set(x, 0, z); b.kind = kind; b.quaternion.setFromAxisAngle(new CANNON.Vec3(...axis), ang); world.addBody(b); };
  wall("floor", 0, 0, [1, 0, 0], -Math.PI / 2); const box = o.box;
  if (o.rand) { wall("wall", 0, box.z0, [0, 1, 0], 0); wall("wall", 0, box.z1, [0, 1, 0], Math.PI); wall("wall", -box.x, 0, [0, 1, 0], Math.PI / 2); wall("wall", box.x, 0, [0, 1, 0], -Math.PI / 2); }
  const half = new CANNON.Vec3(0.5, 0.5, 0.5), moving = [], n = items.filter((i) => !i.fixed).length, { dx, dz, v } = o; let step = 0;
  items.forEach((it) => {
    const b = new CANNON.Body({ mass: it.fixed ? 0 : 1, material: mD, linearDamping: 0.06, angularDamping: 0.1 }); b.addShape(new CANNON.Box(half));
    if (it.fixed) { b.position.set(it.p.x, it.p.y, it.p.z); b.quaternion.set(it.q.x, it.q.y, it.q.z, it.q.w); }
    else {
      const k = moving.length, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28))), breit = Math.min(n, o.rand ? 5 : 4), quer = ((k % breit) - (breit - 1) / 2) * 1.5 + rnd(-0.12, 0.12), hinten = Math.floor(k / breit) * 1.45 + rnd(0, 0.3), s = v * rnd(0.88, 1.12);
      b.position.set(o.sx - dz * quer - dx * hinten, 2 + rnd(0, 1.1) + Math.floor(k / breit) * 0.4, o.sz + dx * quer - dz * hinten);
      b.velocity.set(dx * s - dz * rnd(-0.1, 0.1) * v, -rnd(0.05, 0.3) * v, dz * s + dx * rnd(-0.1, 0.1) * v);
      const roll = s * rnd(0.7, 1.5); b.angularVelocity.set(dz * roll + rnd(-0.6, 0.6) * v, rnd(-0.5, 0.5) * v, -dx * roll + rnd(-0.6, 0.6) * v); b.quaternion.set(q.x, q.y, q.z, q.w);
      b.schlag = {}; b.addEventListener("collide", (e) => { b.schlag[e.body.kind || "die"] = e.body.id; }); moving.push(b);
    }
    world.addBody(b);
  });
  const frames = moving.map(() => []), events = moving.map(() => []), letzter = moving.map(() => -1), alt = moving.map((b) => ({ v: b.velocity.clone(), w: b.angularVelocity.clone() })); let calm = 0;
  for (step = 1; step <= MAX_STEPS * SUB; step++) {
    world.step(H); let still = true;
    moving.forEach((b, i) => {
      // Jeder Ruck ist ein Aufschlag. So klackert auch das Kippen von Kante zu Kante, nicht nur die erste Berührung
      const a = alt[i], kv = Math.hypot(b.velocity.x - a.v.x, b.velocity.y - a.v.y + o.g * H, b.velocity.z - a.v.z), kw = Math.hypot(b.angularVelocity.x - a.w.x, b.angularVelocity.y - a.w.y, b.angularVelocity.z - a.w.z), stoss = Math.max(0, kv - o.g * H * 1.4) + kw * 0.22, t = step * H;
      if (stoss > 1.5 && t - letzter[i] > 0.022) { const die = b.schlag.die; let art = b.schlag.wall !== undefined ? "wall" : die !== undefined ? "die" : "floor"; if (!(art === "die" && b.position.y < 0.95 && die < b.id && moving.some((m) => m.id === die))) events[i].push({ t, v: stoss, kind: art }); letzter[i] = t; }
      b.schlag = {}; b.velocity.copy && (a.v.copy(b.velocity), a.w.copy(b.angularVelocity));
      if (step % SUB === 0) frames[i].push(b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      if (b.velocity.norm() > 0.25 || b.angularVelocity.norm() > 0.4) still = false;
    });
    calm = still ? calm + 1 : 0; if (calm >= 14 && step % SUB === 0) break;
  }
  const tracks = [], finals = []; let bad = 0;
  moving.forEach((b, i) => {
    const fr = frames[i], n = fr.length / 7, oo = (n - 1) * 7, y0 = fr[oo + 1], q = new THREE.Quaternion(fr[oo + 3], fr[oo + 4], fr[oo + 5], fr[oo + 6]), { face, y } = upFace(q);
    if (!(y > 0.985 && y0 > 0.4 && y0 < 0.62)) bad++;
    const ideal = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...NORMALS[face]).applyQuaternion(q), UP).multiply(q), K = Math.min(8, n);
    for (let j = 0; j < K; j++) { const p = (n - K + j) * 7, a = (j + 1) / K, qq = new THREE.Quaternion(fr[p + 3], fr[p + 4], fr[p + 5], fr[p + 6]).slerp(ideal, a); fr[p + 3] = qq.x; fr[p + 4] = qq.y; fr[p + 5] = qq.z; fr[p + 6] = qq.w; if (y0 < 0.62) fr[p + 1] += (0.5 - fr[p + 1]) * a; }
    tracks.push(Float32Array.from(fr)); finals.push({ p: new THREE.Vector3(fr[oo], y0 < 0.62 ? 0.5 : y0, fr[oo + 2]), q: ideal, face });
  });
  return { tracks, events, finals, bad };
}
// Würfel, die zu weit ausreißen, über den ganzen Weg sanft zurücklenken. Die Endlagen dürfen sich nicht berühren
function lenken(r, box, liegen) {
  const z = r.finals.map((f) => ({ x: f.p.x, z: f.p.z })), mz = (box.z0 + box.z1) / 2, hz = (box.z1 - box.z0) / 2, fx = Math.min(1, box.x / Math.max(0.01, ...z.map((p) => Math.abs(p.x)))), fz = Math.min(1, hz / Math.max(0.01, ...z.map((p) => Math.abs(p.z - mz))));
  if (liegen.length) z.forEach((p) => { p.x = Math.max(-box.x, Math.min(box.x, p.x)); p.z = Math.max(box.z0, Math.min(box.z1, p.z)); }); else z.forEach((p) => { p.x *= fx; p.z = mz + (p.z - mz) * fz; });
  for (let n = 0; n < 60; n++) { let ruhig = true; z.forEach((a, i) => { for (let j = i + 1; j < z.length; j++) { const b = z[j], dx = b.x - a.x || 0.01, dz = b.z - a.z || 0.01, d = Math.hypot(dx, dz), m = 1.44; if (d < m) { const s = (m - d) / 2 / d * 1.02; a.x -= dx * s; a.z -= dz * s; b.x += dx * s; b.z += dz * s; ruhig = false; } } liegen.forEach((l) => { const dx = a.x - l.x || 0.01, dz = a.z - l.z || 0.01, d = Math.hypot(dx, dz), m = 1.44; if (d < m) { const s = (m - d) / d * 1.02; a.x += dx * s; a.z += dz * s; ruhig = false; } }); }); if (ruhig) break; }
  let ruck = 0;
  r.finals.forEach((f, i) => {
    const dx = z[i].x - f.p.x, dz = z[i].z - f.p.z; if (Math.hypot(dx, dz) < 0.02 || f.p.y > 0.62) return; const tr = r.tracks[i], n = tr.length / 7, w = [0]; for (let k = 1; k < n; k++) w.push(w[k - 1] + Math.hypot(tr[k * 7] - tr[k * 7 - 7], tr[k * 7 + 2] - tr[k * 7 - 5])); const g = w[n - 1] || 1; ruck = Math.max(ruck, Math.hypot(dx, dz) / g);
    for (let k = 0; k < n; k++) { tr[k * 7] += dx * w[k] / g; tr[k * 7 + 2] += dz * w[k] / g; } f.p.x += dx; f.p.z += dz;
  });
  return ruck; // Anteil der Lenkung am Weg, klein ist unsichtbar
}
const KRAFT = [13, 19, 26, 32, 38]; // Wurfkraft 1 bis 5
function simulate(items, box, power, dir, rand) {
  const t0 = performance.now(); let best = null, wert = 1e9;
  const fest = items.some((i) => i.fixed), o = { box, rand, g: 75, v: KRAFT[power - 1] || 21, dx: dir.x, dz: dir.z, sx: 0, sz: 0 };
  if (rand) { o.g = 60; o.v *= 0.62; o.sx = -dir.x * (box.x - 1.4); o.sz = box.z0 + 1; }
  let weg = null;
  for (let t = 0; t < 24; t++) {
    if (!rand && fest) { // liegende Würfel bleiben, also muss der Anlauf stimmen: erst messen, wie weit so ein Wurf rollt
      if (!weg) { const p = attempt(items.filter((i) => !i.fixed), { ...o, sx: 0, sz: 0 }).finals; weg = { x: p.reduce((s, f) => s + f.p.x, 0) / p.length, z: p.reduce((s, f) => s + f.p.z, 0) / p.length }; }
      o.sx = -weg.x + rnd(-1.6, 1.6); o.sz = -weg.z + rnd(-0.9, 0.9);
    }
    const r = attempt(items, o); let m = { x: 0, z: 0 };
    if (!rand && !fest) { // freie Bahn: die ganze Bewegung so verschieben, dass die Würfel in der Mitte des Platzes liegen bleiben
      const xs = r.finals.map((f) => f.p.x), zs = r.finals.map((f) => f.p.z); m = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
      r.tracks.forEach((tr) => { for (let i = 0; i < tr.length; i += 7) { tr[i] -= m.x; tr[i + 2] -= m.z; } }); r.finals.forEach((f) => { f.p.x -= m.x; f.p.z -= m.z; });
    }
    let ruck = 0; if (!rand && !r.bad) ruck = lenken(r, box, items.filter((i) => i.fixed).map((i) => i.p));
    const raus = r.finals.reduce((s, f) => s + Math.max(0, Math.abs(f.p.x) - box.x) + Math.max(0, box.z0 - f.p.z) + Math.max(0, f.p.z - box.z1), 0), w = r.bad * 100 + Math.max(0, raus - 1) + Math.max(0, ruck - 0.22) * 4;
    if (w < wert) { best = r; wert = w; } if (w < 0.01 || (performance.now() - t0 > (wert < 3 ? 60 : 160) && wert < 100)) break;
  }
  best.raus = wert % 100; return best;
}

export class Stage {
  constructor(canvas, art, cfg) {
    this.canvas = canvas; this.art = art; this.cfg = cfg; this.groups = new Map(); this.raf = 0;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); this.renderer.setClearColor(0, 0);
    this.scene = new THREE.Scene(); this.scene.add(new THREE.AmbientLight(0xffffff, art === "tisch" ? 0.62 : 0.66));
    const sun = new THREE.DirectionalLight(0xffffff, art === "tisch" ? 0.55 : 0.6); sun.position.set(art === "tisch" ? 5 : 3, 8, art === "tisch" ? 6 : 4); this.scene.add(sun);
    this.camera = new THREE.PerspectiveCamera(art === "tisch" ? 24 : 45, 1, 0.1, 400); this.fit();
  }
  fit() {
    const w = this.canvas.clientWidth || 300, h = this.canvas.clientHeight || 160; this.w = w; this.h = h;
    this.renderer.setPixelRatio(Math.min(this.art === "tisch" ? 1.5 : 2, window.devicePixelRatio || 1)); this.renderer.setSize(w, h, false); this.camera.aspect = w / h;
    if (this.art === "tisch") { this.px = [46, 58, 74][this.cfg().size - 1] || 58; const L = h / this.px / (2 * Math.tan(this.camera.fov * Math.PI / 360)), t = 0.2; this.camera.position.set(0, L * Math.cos(t), L * Math.sin(t)); this.camera.far = L * 2; }
    else { this.px = 0; const k = Math.max(1, 1.55 / (w / h)); this.camera.position.set(0, 7.8 * k, 3.1 * k); }
    this.camera.lookAt(0, 0, 0); this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld(true); this.kick();
  }
  // Bildschirmpunkt einer Stelle auf dem Tisch
  toScreen(x, z) { const v = new THREE.Vector3(x, 0, z).project(this.camera); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h }; }
  toTable(sx, sy) { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(sx / this.w * 2 - 1, 1 - sy / this.h * 2), this.camera); const p = new THREE.Vector3(); r.ray.intersectPlane(new THREE.Plane(UP, 0), p); return p; }
  boxFor(n) { return this.art === "brett" ? { x: 3.9, z0: -2.9, z1: 2.15 } : { x: Math.min(6.6, 3.1 + n * 0.22), z0: -Math.min(3, 1.7 + n * 0.09), z1: Math.min(3, 1.7 + n * 0.09) }; }
  add(id, dice, { at = { x: 0, z: 0 }, animate = true, mask = false, scale = 1, seite = Math.PI + 0.35 } = {}) {
    this.remove(id);
    const g = { id, at, root: new THREE.Group(), meshes: [], mask, box: this.boxFor(dice.length), seite, scale, out: 0 }; g.root.position.set(at.x, 0, at.z); g.root.scale.setScalar(scale); this.scene.add(g.root); this.groups.set(id, g);
    return this.more(id, dice, animate);
  }
  // Würfel dazulegen (Glück) und werfen; liefert die Dauer in Sekunden
  more(id, dice, animate = true) {
    const g = this.groups.get(id); if (!g) return 0; const first = g.meshes.length, c = this.cfg();
    if (first) g.box = this.boxFor(first + dice.length);
    dice.forEach((d) => {
      const m = new THREE.Mesh(geo, materials(d.hex, d.pip, g.mask ? "q" : c.style, c.surf, d.pat)); const gl = [[1.1, 1], [1.2, 0.75], [1.36, 0.34], [1.56, 0.15]];
      const u = m.userData = { d: { ...d }, gl, gm: gl.map(() => new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false })) };
      u.gs = u.gm.map((mat, i) => { const s = new THREE.Mesh(geo, mat); s.scale.setScalar(gl[i][0]); s.visible = false; m.add(s); return s; });
      u.sh = new THREE.Mesh(shGeo, new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: 0 })); u.sh.rotation.x = -Math.PI / 2; g.root.add(m, u.sh); g.meshes.push(m);
    });
    const idx = dice.map((_, i) => first + i);
    if (!animate) { this.lay(g, idx); this.kick(); return 0; }
    return this.toss(id, idx.map((i, j) => [i, dice[j].v]), false);
  }
  // Wie viele Bilder lang ist noch kein Würfel im Bild? Dieser Anlauf wird weggeschnitten, der Wurf ist sofort zu sehen
  vorlauf(g, tracks) {
    if (this.art === "brett") return 0; const v = new THREE.Vector3(); let min = 1e9;
    tracks.forEach((t) => { const n = t.length / 7; for (let i = 0; i < Math.min(n - 1, min); i++) { v.set(g.at.x + t[i * 7] * g.scale, t[i * 7 + 1] * g.scale, g.at.z + t[i * 7 + 2] * g.scale).project(this.camera); if (Math.abs(v.x) < 1 && Math.abs(v.y) < 1) { min = i; break; } } });
    return min === 1e9 ? 0 : min;
  }
  lay(g, idx) { // ohne Wurf hinlegen
    const n = idx.length, cols = Math.min(n, 6), rows = Math.ceil(n / cols);
    idx.forEach((i, j) => {
      const u = g.meshes[i].userData, x = ((j % cols) - (cols - 1) / 2) * 1.35, z = (Math.floor(j / cols) - (rows - 1) / 2) * 1.35;
      const q = new THREE.Quaternion().setFromAxisAngle(UP, rnd(-0.4, 0.4)).multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...NORMALS[u.d.v]), UP));
      Object.assign(u, { fp: new THREE.Vector3(x, 0.5, z), fq: q, off: new THREE.Quaternion(), track: Float32Array.of(x, 0.5, z, q.x, q.y, q.z, q.w), t0: -1e9 }); this.glow(g, g.meshes[i]);
    });
  }
  // Würfel changes = [[Index, Augenzahl]] werfen, alle anderen bleiben liegen und stehen im Weg
  toss(id, changes, pushed) {
    const g = this.groups.get(id); if (!g) return 0; const mv = new Map(changes), c = this.cfg();
    const brett = this.art === "brett", w0 = brett ? rnd(0.5, 1.1) * (Math.random() < 0.5 ? 1 : -1) : g.seite + rnd(-0.22, 0.22), dir = brett ? { x: Math.sin(w0), z: Math.cos(w0) } : { x: Math.cos(w0), z: Math.sin(w0) };
    const res = simulate(g.meshes.map((m, i) => (mv.has(i) ? { fixed: false } : { fixed: true, p: m.userData.fp, q: m.userData.fq })), g.box, c.power, dir, brett), t0 = performance.now(); let k = 0, dur = 0;
    const weg = this.vorlauf(g, res.tracks), plan = res.events.flat().map((e) => ({ ...e, t: e.t - weg * DT })).filter((e) => e.t >= 0).sort((a, b) => a.t - b.t); if (weg) res.tracks = res.tracks.map((t) => t.slice(weg * 7));
    if (!laeuft() && this.fern && c.sound) { this.fern(plan.slice(0, 160).map((e) => [+e.t.toFixed(3), +e.v.toFixed(1), e.kind[0]])); } else klangPlan(plan); // Browser erlaubt hier keinen Ton: das Würfelfenster spielt ihn
    g.meshes.forEach((m, i) => {
      if (!mv.has(i)) return; const u = m.userData, f = res.finals[k]; u.d.v = mv.get(i); if (pushed) u.d.p = true;
      Object.assign(u, { track: res.tracks[k], t0, fp: f.p, fq: f.q, off: offsetFor(u.d.v, f.face) }); dur = Math.max(dur, res.tracks[k].length / 7 * DT); k++;
    });
    const pan = panicked(g.meshes.map((m) => m.userData.d)); g.pan = pan; g.meshes.forEach((m) => this.glow(g, m)); g.busy = t0 + dur * 1000; this.kick(); return dur;
  }
  glow(g, m) { // hell bei Erfolg, rot bei Verlust
    const u = m.userData, h = hit(u.d), c = this.cfg(); u.on = !g.mask && c.glow !== "off" && (g.pan ? u.d.k === "f" : h > 0 || (h < 0 && c.glow === "all"));
    const col = g.pan ? [0xe6c4ff, 0xa040ff] : h > 0 ? [0xfffbe6, 0xffb300] : [0xffb0a0, 0xe01208]; u.gm.forEach((x, i) => { x.color.set(col[i ? 1 : 0]); x.opacity = 0; }); u.gs.forEach((s) => { s.visible = u.on; });
  }
  dispose(g) { this.scene.remove(g.root); g.meshes.forEach((m) => { m.userData.gm.forEach((x) => x.dispose()); m.userData.sh.material.dispose(); }); }
  remove(id) { const g = this.groups.get(id); if (g) { this.dispose(g); this.groups.delete(id); this.kick(); } }
  fadeOut(id) { const g = this.groups.get(id); if (g && !g.out) { g.out = performance.now(); this.kick(); } }
  has(id) { const g = this.groups.get(id); return !!g && !g.out; }
  values(id) { const g = this.groups.get(id); return g ? g.meshes.map((m) => { const q = m.userData.fq.clone().multiply(m.userData.off); return upFace(q).face; }) : []; } // zur Prüfung: oben liegende Augen
  restyle() { const c = this.cfg(); this.groups.forEach((g) => g.meshes.forEach((m) => { m.material = materials(m.userData.d.hex, m.userData.d.pip, g.mask ? "q" : c.style, c.surf, m.userData.d.pat); this.glow(g, m); })); this.kick(); }
  kick() { if (!this.raf) this.raf = requestAnimationFrame((t) => { this.raf = 0; this.frame(t); }); }
  frame(now) {
    let busy = false; const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
    this.groups.forEach((g, id) => {
      let s = 1; if (g.out) { s = 1 - Math.min(1, (now - g.out) / 350); busy = true; if (s <= 0) { this.dispose(g); this.groups.delete(id); return; } }
      g.meshes.forEach((m) => {
        const d = m.userData, tr = d.track, n = tr.length / 7, el = Math.max(0, (now - d.t0) / 1000), f = el / DT; let i = Math.floor(f), a = f - i;
        if (i >= n - 1) { i = n - 1; a = 0; } else busy = true;
        const o = i * 7, o2 = Math.min(i + 1, n - 1) * 7; m.position.set(tr[o] + (tr[o2] - tr[o]) * a, tr[o + 1] + (tr[o2 + 1] - tr[o + 1]) * a, tr[o + 2] + (tr[o2 + 2] - tr[o + 2]) * a);
        qa.set(tr[o + 3], tr[o + 4], tr[o + 5], tr[o + 6]).slerp(qb.set(tr[o2 + 3], tr[o2 + 4], tr[o2 + 5], tr[o2 + 6]), a); m.quaternion.copy(qa).multiply(d.off); m.scale.setScalar(Math.max(0.001, s));
        const h = Math.max(0, m.position.y - 0.5); d.sh.position.set(m.position.x - 0.12 - h * 0.12, 0.02, m.position.z + 0.06 + h * 0.05); d.sh.scale.setScalar((1 + h * 0.18) * Math.max(0.001, s)); d.sh.material.opacity = 0.6 * Math.max(0.12, 1 - h / 3.4) * s;
        if (d.on) { const k = Math.min(1, Math.max(0, (now - (g.busy || 0)) / 400)); d.gm.forEach((x, j) => { x.opacity = d.gl[j][1] * k * s; }); if (k < 1) busy = true; }
      });
    });
    this.renderer.render(this.scene, this.camera); if (busy) this.kick();
  }
}
