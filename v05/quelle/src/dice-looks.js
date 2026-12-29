// Würfel-Aussehen: Farben, Muster, Material (aus der bisherigen Extension übernommen)
import * as THREE from "three";
import { PRESETS } from "./presets.js";
export const FACES = [3, 4, 1, 6, 2, 5]; // Materialreihenfolge der BoxGeometry: +x, -x, +y, -y, +z, -z
export const NORMALS = { 3: [1,0,0], 4: [-1,0,0], 1: [0,1,0], 6: [0,-1,0], 2: [0,0,1], 5: [0,0,-1] };
const PIPS = { 1: [[1,1]], 2: [[0,0],[2,2]], 3: [[0,0],[1,1],[2,2]],
  4: [[0,0],[2,0],[0,2],[2,2]], 5: [[0,0],[2,0],[1,1],[0,2],[2,2]],
  6: [[0,0],[2,0],[0,1],[2,1],[0,2],[2,2]] };

// Würfel mit abgerundeten Kanten: unterteilter Würfel, dessen Randpunkte auf eine Rundung gezogen werden
export function roundedCube(n, r) {
  const g = new THREE.BoxGeometry(1, 1, 1, n, n, n);
  const pos = g.attributes.position, nor = g.attributes.normal, lim = 0.5 - r;
  const p = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3();
  const cl = (x) => Math.max(-lim, Math.min(lim, x));
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    c.set(cl(p.x), cl(p.y), cl(p.z));
    d.subVectors(p, c);
    if (d.lengthSq() > 1e-12) {
      d.normalize();
      p.copy(c).addScaledVector(d, r);
      nor.setXYZ(i, d.x, d.y, d.z);
    }
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  pos.needsUpdate = true; nor.needsUpdate = true;
  return g;
}

// Oberflächen: Acryl (glänzend), Holz (Maserung), Metall (gebürstet, spiegelt eine kleine Umgebung)
function grain(g) {
  for (let i = 0; i < 38; i++) {
    const y = Math.random() * 128, amp = 2 + Math.random() * 4, f = 0.02 + Math.random() * 0.04, ph = Math.random() * 6.28;
    g.strokeStyle = Math.random() < 0.7 ? `rgba(40,22,8,${0.1 + Math.random() * 0.18})` : `rgba(255,225,180,${0.06 + Math.random() * 0.08})`;
    g.lineWidth = 0.6 + Math.random() * 1.6; g.beginPath();
    for (let x = 0; x <= 128; x += 4) { const yy = y + Math.sin(x * f + ph) * amp; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); }
    g.stroke();
  }
  g.globalCompositeOperation = "multiply"; g.fillStyle = "#cfa77a"; g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = "source-over";
}
function brushed(g) {
  for (let i = 0; i < 150; i++) {
    g.strokeStyle = Math.random() < 0.5 ? `rgba(255,255,255,${0.04 + Math.random() * 0.08})` : `rgba(0,0,0,${0.04 + Math.random() * 0.1})`;
    g.lineWidth = 0.5 + Math.random(); const y = Math.random() * 128;
    g.beginPath(); g.moveTo(0, y); g.lineTo(128, y + (Math.random() - 0.5) * 3); g.stroke();
  }
}
// ----- Sets: Rauschen, Muster je Fläche und Material -----
const hash2 = (x, y, sd) => { let h = (x * 374761393 + y * 668265263 + sd * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vnoise = (x, y, sd) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return hash2(xi, yi, sd) * (1 - u) * (1 - v) + hash2(xi + 1, yi, sd) * u * (1 - v) + hash2(xi, yi + 1, sd) * (1 - u) * v + hash2(xi + 1, yi + 1, sd) * u * v; };
const fbm = (x, y, sd) => { let a = 0, w = 0.5; for (let i = 0; i < 4; i++) { a += w * vnoise(x, y, sd + i); x *= 2; y *= 2; w /= 2; } return a; };
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css3 = (c) => `rgb(${c.map((x) => Math.max(0, Math.min(255, Math.round(x)))).join(",")})`;
function pixels(g, fn) {
  const im = g.createImageData(128, 128), d = im.data;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const c = fn(x, y), i = (y * 128 + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; }
  g.putImageData(im, 0, 0);
}
const RAINBOW = ["#d8262e", "#f08a1c", "#f2d81f", "#2fae4a", "#2a7fd4", "#7b3fb0"].map(rgb);
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// Zeichnet die Fläche eines Sets und gibt Stil für Augen und Zahlen zurück
function presetFace(g, P, v) {
  const sd = v * 13 + 5;
  if (P.kind === "swirl") {
    const A = rgb(P.a), B = rgb(P.b), C = P.c ? rgb(P.c) : null;
    pixels(g, (x, y) => {
      const u = x / 128 * 1.8, w = y / 128 * 1.8, qx = fbm(u, w, sd), qy = fbm(u + 5.2, w + 1.3, sd + 11), r = fbm(u + 2.2 * qx, w + 2.2 * qy, sd + 23);
      let col = mixc(A, B, sstep(0.3 + (P.bias || 0), 0.7 + (P.bias || 0), r));
      if (C) col = mixc(col, C, sstep(0.55, 0.8, fbm(u * 1.3 + qy * 2, w * 1.3 + qx * 2, sd + 37)) * 0.85);
      const lift = Math.max(0, 1 - Math.abs(r - 0.5) * 7) * 22 + (qx - 0.5) * 26 - 8;
      return [col[0] * 0.9 + lift, col[1] * 0.9 + lift, col[2] * 0.9 + lift];
    });
    return { halo: "rgba(0,0,0,.4)" };
  }
  if (P.kind === "rainbow") {
    const th = (v % 7) * 0.45;
    pixels(g, (x, y) => {
      const u = ((x - 64) * Math.cos(th) + (y - 64) * Math.sin(th)) / 128 + 0.5 + 0.06 * Math.sin(y / 128 * 9 + v), pos = Math.min(0.999, Math.max(0, u)) * 5, i = Math.floor(pos);
      const c = mixc(RAINBOW[i], RAINBOW[i + 1], sstep(0.2, 0.8, pos - i)), n = (fbm(x / 14, y / 14, sd) - 0.5) * 40 + (1 - (x + y) / 256) * 18;
      return [c[0] + n, c[1] + n, c[2] + n];
    });
    return { halo: "rgba(0,0,0,.35)" };
  }
  if (P.kind === "bone") {
    pixels(g, (x, y) => {
      const ed = Math.min(x, y, 127 - x, 127 - y) / 64, st = Math.pow(Math.min(1, Math.max(0, (1 - ed) * 1.05 + (fbm(x / 20, y / 20, sd) - 0.5) * 1.0 - 0.42)), 1.4);
      const c = mixc([240, 229, 196], [168, 106, 50], st * 0.85), sp = (fbm(x / 2, y / 2, sd + 9) - 0.5) * 16;
      return [c[0] + sp, c[1] + sp, c[2] + sp];
    });
    return { halo: null };
  }
  if (P.kind === "iron") {
    pixels(g, (x, y) => {
      const ed = Math.min(x, y, 127 - x, 127 - y) / 40, dk = 1 - 0.3 * Math.max(0, 1 - ed);
      let k = (1.0 + 0.55 * (fbm(x / 10, y / 10, sd) - 0.5) + 0.3 * (fbm(x / 3, y / 3, sd + 7) - 0.5)) * dk;
      if (hash2(x, y, sd) > 0.985) k *= 0.6;
      return [128 * k, 131 * k, 136 * k];
    });
    roundRect(g, 17, 17, 94, 94, 9); g.fillStyle = "rgba(0,0,0,.32)"; g.fill();
    g.lineWidth = 2.2; g.strokeStyle = "rgba(0,0,0,.55)"; g.stroke();
    roundRect(g, 14.5, 14.5, 99, 99, 11); g.lineWidth = 1.6; g.strokeStyle = "rgba(255,255,255,.35)"; g.stroke();
    return { halo: null, engrave: true };
  }
  if (P.kind === "stone") {
    pixels(g, (x, y) => { const k = 1 + (fbm(x / 30, y / 30, sd) - 0.5) * 0.5 + Math.max(0, 1 - Math.hypot(x - 40, y - 36) / 70) * 0.55;
      return [15 * k, 15 * k, 18 * k]; });
    return { halo: null };
  }
  // frame: Metallrahmen mit Emaille-Füllung
  const F = rgb(P.frame), L = rgb(P.fill);
  let gr = g.createLinearGradient(0, 0, 128, 128);
  gr.addColorStop(0, css3(mixc(F, [255, 255, 255], 0.28))); gr.addColorStop(0.5, css3(mixc(F, [0, 0, 0], 0.08))); gr.addColorStop(1, css3(mixc(F, [0, 0, 0], 0.42)));
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  roundRect(g, 13, 13, 102, 102, 10);
  if (P.fill2) {
    gr = g.createLinearGradient(20, 20, 108, 108); const L2 = rgb(P.fill2);
    gr.addColorStop(0, css3(L)); gr.addColorStop(0.38, css3(mixc(L, [255, 255, 255], 0.05))); gr.addColorStop(0.62, css3(L2)); gr.addColorStop(1, css3(L2));
  } else if (P.flat) {
    gr = g.createLinearGradient(20, 20, 108, 108);
    gr.addColorStop(0, css3(mixc(L, [255, 255, 255], 0.2))); gr.addColorStop(1, css3(mixc(L, [0, 0, 0], 0.12)));
  } else {
    gr = g.createRadialGradient(50, 46, 6, 64, 64, 80);
    gr.addColorStop(0, css3(mixc(L, [255, 255, 255], 0.22))); gr.addColorStop(1, css3(mixc(L, [0, 0, 0], P.edge || 0.4)));
  }
  g.fillStyle = gr; g.fill();
  if (P.glitter) { // Glitzer: kleine helle Punkte in der Füllung
    g.save(); roundRect(g, 13, 13, 102, 102, 10); g.clip();
    const rn = (i, k) => { const t = Math.sin(i * 12.9898 + v * 78.233 + k * 37.719) * 43758.5453; return t - Math.floor(t); };
    for (let i = 0; i < 220; i++) { g.globalAlpha = 0.35 + rn(i, 4) * 0.65; g.fillStyle = rn(i, 8) < 0.7 ? "#ffffff" : "#ffd9e8";
      g.beginPath(); g.arc(13 + rn(i, 1) * 102, 13 + rn(i, 2) * 102, 0.5 + rn(i, 5) * 1.5, 0, 7); g.fill(); }
    g.restore(); g.globalAlpha = 1;
  }
  g.lineWidth = 2.5; g.strokeStyle = "rgba(0,0,0,.55)"; g.stroke();
  roundRect(g, 10.5, 10.5, 107, 107, 12); g.lineWidth = 1.6; g.strokeStyle = css3(mixc(F, [255, 255, 255], 0.55)); g.stroke();
  return { halo: P.noHalo ? null : "rgba(0,0,0,.55)" };
}
const PMAT = {
  gloss: () => new THREE.MeshPhysicalMaterial({ roughness: 0.22, metalness: 0.02, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
  pearl: () => new THREE.MeshPhysicalMaterial({ roughness: 0.28, metalness: 0.12, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
  polish: () => new THREE.MeshPhysicalMaterial({ roughness: 0.12, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05 }),
  matte: () => new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0 }),
  iron:  () => new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.6, envMap: envCube(), envMapIntensity: 1.0 }),
  metal: () => new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.7, envMap: envCube(), envMapIntensity: 1.4 }),
};
let envTex = null;
function envCube() {
  if (envTex) return envTex;
  const face = (draw) => { const c = document.createElement("canvas"); c.width = c.height = 32; draw(c.getContext("2d")); return c; };
  const side = face((g) => {
    const gr = g.createLinearGradient(0, 0, 0, 32);
    gr.addColorStop(0, "#e4ebf8"); gr.addColorStop(0.45, "#8b94aa"); gr.addColorStop(0.5, "#454a5c"); gr.addColorStop(1, "#1a1c26");
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32); g.fillStyle = "rgba(255,255,255,.85)"; g.fillRect(10, 0, 6, 32);
  });
  const top = face((g) => { g.fillStyle = "#f4f7ff"; g.fillRect(0, 0, 32, 32); g.fillStyle = "#98a1b6"; g.fillRect(0, 0, 32, 10); });
  const bottom = face((g) => { g.fillStyle = "#0a0a10"; g.fillRect(0, 0, 32, 32); });
  envTex = new THREE.CubeTexture([side, side, top, bottom, side, side]); envTex.needsUpdate = true;
  return envTex;
}
function surfaceMat(surf, map) {
  if (surf === "holz") return new THREE.MeshStandardMaterial({ map, roughness: 0.78, metalness: 0 });
  if (surf === "metall") return new THREE.MeshStandardMaterial({ map, roughness: 0.3, metalness: 0.9, envMap: envCube(), envMapIntensity: 1.6 });
  return new THREE.MeshPhysicalMaterial({ map, roughness: 0.35, metalness: 0.05, clearcoat: 0.4, clearcoatRoughness: 0.25 });
}

const matCache = {};
export function materials(hex, pip, style, surf, pat = "none") {
  const P = PRESETS[pat]; if (!P) pat = "none";
  const key = P ? "set" + pat + style : hex + pip + style + surf;
  if (matCache[key]) return matCache[key];
  if (Object.keys(matCache).length >= 30) {
    for (const k in matCache) { matCache[k].forEach((m) => { m.map.dispose(); m.dispose(); }); delete matCache[k]; }
  }
  return (matCache[key] = FACES.map((v) => {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d");
    let look = null;
    if (P) look = presetFace(g, P, v);
    else { g.fillStyle = hex; g.fillRect(0, 0, 128, 128); }
    if (!P && surf === "holz") grain(g); else if (!P && surf === "metall") brushed(g);
    const col = P ? P.pip : pip;
    const mark = (dx, dy, color) => {
      g.fillStyle = color;
      if (style === "num" || style === "q") { g.font = "bold 80px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(style === "q" ? "?" : String(v), 64 + dx, 70 + dy); }
      else PIPS[v].forEach(([x, y]) => { g.beginPath(); g.arc(32 * (x + 1) + dx, 32 * (y + 1) + dy, 10, 0, 7); g.fill(); });
    };
    if (look && look.halo) { g.shadowColor = look.halo; g.shadowBlur = 7; mark(0, 0, col); g.shadowBlur = 0; }
    if (look && look.engrave) mark(1.5, 1.5, "rgba(255,255,255,.4)"); // eingraviert: Lichtkante unten rechts
    mark(0, 0, col);
    const tex = new THREE.CanvasTexture(c);
    if (P) { const m = PMAT[P.mat](); m.map = tex; return m; }
    return surfaceMat(surf, tex);
  }));
}

