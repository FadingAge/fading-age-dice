// Würfelklang aus echten Aufnahmen: einzelne Schläge von Würfeln auf Holz (Kenney, Casino Audio, CC0), dazu Filz, Holz und Metall aus 3d-dice/dice-box-threejs (MIT)
let cfg = () => ({ sound: true, vol: 80, surf: "acryl" }), quelle = null, brett = "wood", ac = null, master = null, bank = null, laden = null, stimmen = 0;
const rnd = (a, b) => a + Math.random() * (b - a), laut = () => 1.25 * Math.pow(cfg().vol / 100, 1.7);
export function setupSound(getCfg, source) { cfg = getCfg; quelle = source; }
export const setSurface = (s) => { brett = s; };
export const setVolume = () => { if (master) master.gain.value = laut(); };
export function audio() {
  if (!ac) {
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    const k = ac.createDynamicsCompressor(); k.threshold.value = -14; k.knee.value = 10; k.ratio.value = 4; k.attack.value = 0.002; k.release.value = 0.08; // viele Würfel zugleich übersteuern nicht
    master = ac.createGain(); master.gain.value = laut(); const f = ac.createBiquadFilter(); f.type = "lowshelf"; f.frequency.value = 330; f.gain.value = -10; master.connect(f); f.connect(k); k.connect(ac.destination); laden = lade();
  }
  if (ac.state === "suspended") ac.resume().catch(() => {});
  return ac;
}
async function lade() {
  try {
    const j = await quelle(), out = {}; const dec = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Promise((ok) => { try { const p = ac.decodeAudioData(u.buffer, ok, () => ok(null)); if (p && p.catch) p.catch(() => ok(null)); } catch { ok(null); } }); };
    for (const k in j) out[k] = (await Promise.all(j[k].map(dec))).filter(Boolean); bank = out;
  } catch { bank = null; }
}
export const bereit = () => Promise.race([Promise.resolve(audio() && laden), new Promise((r) => setTimeout(r, 1200))]);
export const laeuft = () => !!cfg().sound && !!audio() && ac.state === "running";
const zuletzt = {};
function nimm(k) { const l = bank[k]; if (!l || !l.length) return null; let i = Math.floor(Math.random() * l.length); if (l.length > 2 && i === zuletzt[k]) i = (i + 1 + Math.floor(Math.random() * (l.length - 1))) % l.length; zuletzt[k] = i; return l[i]; }
function ton(k, t, gain, tempo, filter, pan) {
  const b = nimm(k); if (!b || gain < 0.004) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = tempo; g.gain.value = gain; let n = s;
  if (filter) { const f = ac.createBiquadFilter(); f.type = filter[0]; f.frequency.value = filter[1]; n.connect(f); n = f; } n.connect(g);
  if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(master); } else g.connect(master);
  stimmen++; s.onended = () => { stimmen--; }; s.start(t);
}
// Unterlage: Körper (Holzschlag), Klick (Würfelkante), Filter des Körpers, zusätzliche Aufnahme
const BRETT = { wood: { k: 1.15, c: 0.36 }, felt: { k: 0.4, c: 0.03, f: ["lowpass", 520], z: ["filz", 0.55] }, stone: { k: 0.6, c: 0.5, f: ["highpass", 240], r: 1.25 }, leather: { k: 0.65, c: 0.06, f: ["lowpass", 900], z: ["filz", 0.3], r: 0.9 }, paper: { k: 0.8, c: 0.14, f: ["lowpass", 2600] } };
const WUERFEL = { acryl: ["klick", 1, 1], holz: ["holzklick", 1.6, 0.9], metall: ["metall", 1.3, 1] };
// Nicht jeder Aufschlag soll klingen: die kräftigsten bleiben, leise und dicht gedrängte fallen weg
const DICHTE = 0.52;
function ausduennen(liste, anteil) {
  const ziel = Math.max(3, Math.round(Math.min(liste.length, 17 + liste.length * 0.36) * anteil)), // viele Würfel: nur wenig mehr Schläge
    rest = [...liste].sort((a, b) => b.v - a.v); if (rest.length <= ziel) return liste;
  let gut = []; for (let luecke = 0.09; gut.length < ziel && luecke > 0.004; luecke *= 0.8) { gut = []; for (const e of rest) { if (gut.length >= ziel) break; if (gut.every((g) => Math.abs(g.t - e.t) >= luecke)) gut.push(e); } }
  return gut;
}
// Alle Schläge eines Wurfs auf einmal einplanen, damit sie auf die Millisekunde sitzen
export function klangPlan(liste) {
  if (!cfg().sound || !audio() || ac.state !== "running" || !liste.length) return; const start = ac.currentTime;
  const los = () => {
    if (!bank) return; const B = BRETT[brett] || BRETT.wood, [wk, wg, wr] = WUERFEL[cfg().surf] || WUERFEL.acryl, vor = ac.currentTime - start; let l = ausduennen(liste, DICHTE);
    for (const { t, v, kind } of l) {
      if (t < vor - 0.01 || stimmen > 260) continue; const k = Math.min(1, v / 26), g = 0.03 + 0.97 * Math.pow(k, 1.15), zeit = start + Math.max(t, vor) + 0.012, pan = rnd(-0.3, 0.3), art = kind[0];
      if (art === "d") { ton(wk, zeit, g * 0.75 * wg, wr * rnd(0.88, 1.08), null, pan); ton("leicht", zeit, g * 0.2, rnd(1.1, 1.4), null, pan); continue; }
      const r = (B.r || 1) * rnd(0.9, 1.12) * (1.1 - 0.14 * k) * (art === "w" ? 0.82 : 1);
      ton(k > 0.3 ? "stark" : "leicht", zeit, g * B.k, r, B.f, pan); ton(wk, zeit, g * B.c * wg, wr * rnd(0.85, 1.05), null, pan); if (B.z) ton(B.z[0], zeit, g * B.z[1], rnd(0.85, 1.05), null, pan);
    }
  };
  if (bank) los(); else if (laden) laden.then(los);
}
