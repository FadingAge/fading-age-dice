// Bühne für 3D-Würfel. Zwei Arten: "tisch" (durchsichtig, bildschirmfüllend, mehrere Würfe zugleich) und "brett" (kleine Ablage im Fenster)
import * as THREE from "three";
import * as CANNON from "cannon";
import { FACES, NORMALS, roundedCube, materials } from "./dice-looks.js";
import { thud, laeuft } from "./sound.js";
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

// Ein Wurf, vorab berechnet und danach abgespielt. from: Seite, von der die Würfel kommen (-1 links, 1 rechts, 0 hinten)
function attempt(items, box, power, from) {
  const world = new CANNON.World(); world.gravity.set(0, -35, 0); world.solver.iterations = 14;
  const mD = new CANNON.Material("d"), mB = new CANNON.Material("b");
  world.addContactMaterial(new CANNON.ContactMaterial(mD, mB, { friction: 0.4, restitution: 0.32 })); world.addContactMaterial(new CANNON.ContactMaterial(mD, mD, { friction: 0.3, restitution: 0.28 }));
  const wall = (kind, x, z, axis, ang) => { const b = new CANNON.Body({ mass: 0, material: mB }); b.addShape(new CANNON.Plane()); b.position.set(x, 0, z); b.kind = kind; b.quaternion.setFromAxisAngle(new CANNON.Vec3(...axis), ang); world.addBody(b); };
  wall("floor", 0, 0, [1, 0, 0], -Math.PI / 2); wall("wall", 0, box.z0, [0, 1, 0], 0); wall("wall", 0, box.z1, [0, 1, 0], Math.PI); wall("wall", -box.x, 0, [0, 1, 0], Math.PI / 2); wall("wall", box.x, 0, [0, 1, 0], -Math.PI / 2);
  const half = new CANNON.Vec3(0.5, 0.5, 0.5), moving = [], events = [], pw = [0.2, 0.55, 1, 1.6, 2.3][power - 1] || 1, nMove = items.filter((i) => !i.fixed).length; let step = 0;
  items.forEach((it) => {
    const b = new CANNON.Body({ mass: it.fixed ? 0 : 1, material: mD, linearDamping: 0.15, angularDamping: 0.2 }); b.addShape(new CANNON.Box(half));
    if (it.fixed) { b.position.set(it.p.x, it.p.y, it.p.z); b.quaternion.set(it.q.x, it.q.y, it.q.z, it.q.w); }
    else {
      const k = moving.length, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28)));
      if (from) { // vom Rand über den Tisch rollen
        const depth = box.z1 - box.z0, rows = Math.max(1, Math.min(4, Math.floor((depth - 1.2) / 1.25))), row = k % rows, col = Math.floor(k / rows);
        b.position.set(from * (box.x - 0.8 - col * 1.25) + rnd(-0.1, 0.1), 2.4 + col * 0.5 + rnd(0, 0.6), (box.z0 + box.z1) / 2 + (row - (Math.min(rows, nMove) - 1) / 2) * 1.3 + rnd(-0.1, 0.1));
        b.velocity.set(-from * rnd(5, 9) * pw, rnd(-1, 1.5) * Math.min(1, pw), rnd(-2, 2) * pw);
      } else {
        const c = Math.min(nMove, Math.max(1, Math.floor((box.x * 2 - 1) / 1.35))), row = Math.floor(k / c), col = k % c;
        b.position.set((col - (c - 1) / 2) * 1.35 + (row % 2 ? 0.5 : 0) + rnd(-0.1, 0.1), 2.6 + row * 0.9 + rnd(0, 0.3), box.z0 + 0.9 + Math.max(0, 1 - pw) * 1.2 + Math.min(row, 2) * 1.4 + rnd(0, 0.3));
        b.velocity.set(rnd(-1.5, 1.5) * pw, rnd(0, 1.5) * Math.min(1, pw), rnd(3.5, 6.5) * pw);
      }
      b.quaternion.set(q.x, q.y, q.z, q.w); b.angularVelocity.set(rnd(-13, 13) * pw, rnd(-13, 13) * pw, rnd(-13, 13) * pw);
      const ev = []; events.push(ev); let last = -1;
      b.addEventListener("collide", (e) => {
        const t = step * DT, v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (!e.body.kind && e.body.id < b.id) return;
        const kind = e.body.kind || "die"; if (v > (kind === "die" ? 1.2 : 1.6) && t - last > 0.04) { last = t; ev.push({ t, v, kind }); }
      });
      moving.push(b);
    }
    world.addBody(b);
  });
  const frames = moving.map(() => []); let calm = 0;
  for (step = 1; step <= MAX_STEPS; step++) {
    world.step(DT); let still = true;
    moving.forEach((b, i) => { frames[i].push(b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); if (b.velocity.norm() > 0.2 || b.angularVelocity.norm() > 0.35) still = false; });
    calm = still ? calm + 1 : 0; if (calm >= 12) break;
  }
  const tracks = [], finals = []; let bad = 0;
  moving.forEach((b, i) => {
    const fr = frames[i], n = fr.length / 7, o = (n - 1) * 7, y0 = fr[o + 1], q = new THREE.Quaternion(fr[o + 3], fr[o + 4], fr[o + 5], fr[o + 6]), { face, y } = upFace(q);
    const flat = y > 0.985 && y0 > 0.4 && y0 < 0.62, inside = Math.abs(fr[o]) < box.x + 0.2 && fr[o + 2] > box.z0 - 0.2 && fr[o + 2] < box.z1 + 0.2; if (!flat || !inside) bad++;
    const ideal = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...NORMALS[face]).applyQuaternion(q), UP).multiply(q), K = Math.min(12, n);
    for (let j = 0; j < K; j++) { const oo = (n - K + j) * 7, a = (j + 1) / K, qq = new THREE.Quaternion(fr[oo + 3], fr[oo + 4], fr[oo + 5], fr[oo + 6]).slerp(ideal, a); fr[oo + 3] = qq.x; fr[oo + 4] = qq.y; fr[oo + 5] = qq.z; fr[oo + 6] = qq.w; if (y0 < 0.62) fr[oo + 1] += (0.5 - fr[oo + 1]) * a; }
    tracks.push(Float32Array.from(fr)); finals.push({ p: new THREE.Vector3(fr[o], y0 < 0.62 ? 0.5 : y0, fr[o + 2]), q: ideal, face });
  });
  return { tracks, events, finals, bad };
}
function simulate(items, box, power, from) {
  let best = null;
  for (let t = 0; t < 12; t++) { const r = attempt(items, box, power, from); if (!best || r.bad < best.bad) best = r; if (!r.bad) break; }
  return best;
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
    this.camera.lookAt(0, 0, 0); this.camera.updateProjectionMatrix(); this.kick();
  }
  // Bildschirmpunkt einer Stelle auf dem Tisch
  toScreen(x, z) { const v = new THREE.Vector3(x, 0, z).project(this.camera); return { x: (v.x + 1) / 2 * this.w, y: (1 - v.y) / 2 * this.h }; }
  toTable(sx, sy) { const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(sx / this.w * 2 - 1, 1 - sy / this.h * 2), this.camera); const p = new THREE.Vector3(); r.ray.intersectPlane(new THREE.Plane(UP, 0), p); return p; }
  boxFor(n) { return this.art === "brett" ? { x: 3.9, z0: -2.9, z1: 2.15 } : { x: Math.min(6.6, 3.1 + n * 0.22), z0: -Math.min(3, 1.7 + n * 0.09), z1: Math.min(3, 1.7 + n * 0.09) }; }
  add(id, dice, { at = { x: 0, z: 0 }, animate = true, mask = false, scale = 1 } = {}) {
    this.remove(id);
    const g = { id, at, root: new THREE.Group(), meshes: [], mask, box: this.boxFor(dice.length), scale, out: 0 }; g.root.position.set(at.x, 0, at.z); g.root.scale.setScalar(scale); this.scene.add(g.root); this.groups.set(id, g);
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
  lay(g, idx) { // ohne Wurf hinlegen
    const n = idx.length, cols = Math.min(n, 6), rows = Math.ceil(n / cols);
    idx.forEach((i, j) => {
      const u = g.meshes[i].userData, x = ((j % cols) - (cols - 1) / 2) * 1.35, z = (Math.floor(j / cols) - (rows - 1) / 2) * 1.35;
      const q = new THREE.Quaternion().setFromAxisAngle(UP, rnd(-0.4, 0.4)).multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...NORMALS[u.d.v]), UP));
      Object.assign(u, { fp: new THREE.Vector3(x, 0.5, z), fq: q, off: new THREE.Quaternion(), track: Float32Array.of(x, 0.5, z, q.x, q.y, q.z, q.w), ev: null, evi: 0, t0: -1e9 }); this.glow(g, g.meshes[i]);
    });
  }
  // Würfel changes = [[Index, Augenzahl]] werfen, alle anderen bleiben liegen und stehen im Weg
  toss(id, changes, pushed) {
    const g = this.groups.get(id); if (!g) return 0; const mv = new Map(changes), c = this.cfg();
    const from = this.art === "brett" ? 0 : g.from || (g.from = Math.random() < 0.5 ? -1 : 1);
    const res = simulate(g.meshes.map((m, i) => (mv.has(i) ? { fixed: false } : { fixed: true, p: m.userData.fp, q: m.userData.fq })), g.box, c.power, from), t0 = performance.now(); let k = 0, dur = 0;
    if (this.fern && c.sound && !laeuft()) { this.fern(res.events.flat().sort((a, b) => a.t - b.t).slice(0, 70).map((e) => [+e.t.toFixed(3), +e.v.toFixed(1), e.kind])); res.events = res.events.map(() => []); } // Browser erlaubt hier keinen Ton: das Würfelfenster spielt ihn
    g.meshes.forEach((m, i) => {
      if (!mv.has(i)) return; const u = m.userData, f = res.finals[k]; u.d.v = mv.get(i); if (pushed) u.d.p = true;
      Object.assign(u, { track: res.tracks[k], ev: res.events[k], evi: 0, t0, fp: f.p, fq: f.q, off: offsetFor(u.d.v, f.face) }); dur = Math.max(dur, res.tracks[k].length / 7 * DT); k++;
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
        while (d.ev && d.evi < d.ev.length && d.ev[d.evi].t <= el) thud(d.ev[d.evi++]);
        if (d.on) { const k = Math.min(1, Math.max(0, (now - (g.busy || 0)) / 400)); d.gm.forEach((x, j) => { x.opacity = d.gl[j][1] * k * s; }); if (k < 1) busy = true; }
      });
    });
    this.renderer.render(this.scene, this.camera); if (busy) this.kick();
  }
}
