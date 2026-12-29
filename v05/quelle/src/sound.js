// Würfelklang (aus der bisherigen Extension übernommen). Aufnahmen: MIT, 3d-dice/dice-box-threejs
let cfg = () => ({ sound: true, vol: 80, surf: "acryl" }), soundSource = async () => { throw new Error("kein Ton"); }, curSurf = "wood";
const rnd = (a, b) => a + Math.random() * (b - a);
export function setupSound(getCfg, source) { cfg = getCfg; soundSource = source; }
export const setSurface = (s) => { curSurf = s; };
export const setVolume = () => { if (master) master.gain.value = volGain(); };
// ---------- Ton: kurzer Anschlag plus abklingende Resonanzen, im Browser erzeugt ----------
let ac = null, noise = null, master = null;
const volGain = () => 1.5 * Math.pow(cfg().vol / 100, 2);
export function audio() {
  if (!ac) {
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    master = ac.createGain(); master.gain.value = volGain(); master.connect(ac.destination);
    loadBank();
    noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.05), ac.sampleRate);
    const ch = noise.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }
  if (ac.state === "suspended") ac.resume().catch(() => {});
  return ac;
}

// Echte Aufnahmen (MIT, 3d-dice/dice-box-threejs) aus sounds.json; fehlt die Datei, klingt weiter der synthetische Ton
let bank = null;
async function loadBank() {
  if (bank !== null) return;
  bank = false;
  try {
    const j = await soundSource();
    const dec = (b64) => {
      const bin = atob(b64), u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return new Promise((res) => { try { const p = ac.decodeAudioData(u.buffer, res, () => res(null)); if (p && p.catch) p.catch(() => res(null)); } catch { res(null); } });
    };
    const out = { h: {}, s: {} };
    for (const k of ["h", "s"]) for (const n in j[k]) out[k][n] = (await Promise.all(j[k][n].map(dec))).filter(Boolean);
    if (out.h.plastic && out.h.plastic.length && out.s.table && out.s.table.length) bank = out;
  } catch { bank = false; }
}
const lastPick = {};
function pick(list, key) {
  if (!list || !list.length) return null;
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && i === lastPick[key]) i = (i + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
  lastPick[key] = i; return list[i];
}
let voices = 0;
function play(buf, gain, rate, lp) {
  if (!buf) return;
  const a = ac, src = a.createBufferSource(), g = a.createGain();
  src.buffer = buf; src.playbackRate.value = rate; g.gain.value = gain;
  if (lp) { const f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = lp; src.connect(f); f.connect(g); } else src.connect(g);
  g.connect(master);
  voices++; src.onended = () => { voices--; }; src.start();
}
// Klang je Würfel-Oberfläche: Treffer-Sample, Tonhöhe, Dämpfung und wie stark die Unterlage mitklingt
const MAT = {
  acryl:  { h: "plastic", hr: 1.0,  hg: 0.55, sg: 0.9,  sLp: 0,    sr: 1.0 },
  holz:   { h: "wood",    hr: 0.88, hg: 1.0,  sg: 0.28, sLp: 2000, sr: 0.82 },
  metall: { h: "metal",   hr: 1.0,  hg: 0.9,  sg: 0.4,  sLp: 0,    sr: 1.05, ring: true },
};
// Klang je Ablage: Lautstärke, Dämpfung und wie hart der Würfel aufschlägt
const SURF = {
  plain:   { s: "table", g: 1.0,  lp: 0,    hit: 1.0 },
  felt:    { s: "felt",  g: 0.5,  lp: 1800, hit: 0.15, r: 0.96 },
  wood:    { s: "tray",  g: 1.15, lp: 0,    hit: 1.25, boom: [150, 0.5, 0.1] },
  stone:   { s: "table", g: 1.0,  lp: 0,    hit: 1.5,  r: 1.15 },
  leather: { s: "felt",  g: 0.7,  lp: 1200, hit: 0.25, r: 0.78 },
  paper:   { s: "table", g: 0.55, lp: 3800, hit: 0.45, r: 1.05 },
};
function boom(f, g, dur) { // kurzes tiefes Mitschwingen (hohle Holzablage)
  const a = ac, t = a.currentTime, o = a.createOscillator(), e = a.createGain();
  o.frequency.setValueAtTime(f * rnd(0.95, 1.05), t); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + dur);
  e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(e); e.connect(master); o.start(t); o.stop(t + dur + 0.02);
}

function sampled({ v, kind }, k) {
  if (k < 0.04 || (voices > 14 && k < 0.4)) return true;
  const g = 0.04 + 0.9 * Math.pow(k, 1.3), r = rnd(0.94, 1.06) * (0.96 + 0.08 * k);
  const m = MAT[cfg().surf] || MAT.acryl, t = SURF[curSurf] || SURF.plain;
  if (kind === "die") play(pick(bank.h[m.h], "h" + m.h), g, r * m.hr);
  else if (kind === "wall") play(pick(bank.h[m.h === "plastic" ? "wood" : m.h], "hw"), g * 0.8, r * 0.85 * m.hr, 3000);
  else {
    // Aufprall: Würfelmaterial gibt den Charakter, die Ablage dämpft oder verstärkt
    play(pick(bank.h[m.h], "h" + m.h), g * m.hg * t.hit, r * m.hr * (t.r || 1), t.lp || 0);
    play(pick(bank.s[t.s], "s" + t.s), g * m.sg * t.g, r * m.sr, Math.min(m.sLp || 99999, t.lp || 99999) < 99999 ? Math.min(m.sLp || 99999, t.lp || 99999) : 0);
    if (t.boom) boom(t.boom[0], t.boom[1] * g, t.boom[2]);
    if (m.ring && bank.s.metal && k > 0.25) play(pick(bank.s.metal, "sm"), g * 0.3, r * 1.1);
  }
  return true;
}
const PARTIALS = { die: [2300, 3600, 5200], floor: [1350, 2100, 3100], wall: [750, 1200, 1800] };
export function thud({ v, kind }) {
  if (!cfg().sound) return;
  const a = audio(); if (!a || a.state !== "running") return;
  const k = Math.min(1, v / 9), t = a.currentTime;
  if (bank && sampled({ v, kind }, k)) return;
  const out = a.createGain(); out.gain.value = 0.06 + 0.5 * k * k; out.connect(master);
  // Anschlag: ganz kurzes helles Knacken
  const src = a.createBufferSource(); src.buffer = noise; src.playbackRate.value = rnd(0.9, 1.3);
  const hp = a.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = kind === "wall" ? 1000 : 2500;
  const cg = a.createGain(); cg.gain.setValueAtTime(0.8, t); cg.gain.exponentialRampToValueAtTime(0.001, t + 0.014);
  src.connect(hp); hp.connect(cg); cg.connect(out); src.start(t, 0, 0.03);
  // Resonanzen: harter Aufprall klingt höher, jeder Würfel etwas anders
  const base = rnd(0.9, 1.1) * (0.85 + 0.3 * k);
  PARTIALS[kind].forEach((fr, i) => {
    const o = a.createOscillator(), g = a.createGain(), dur = (kind === "wall" ? 0.09 : 0.06) - i * 0.015;
    o.frequency.value = fr * base;
    g.gain.setValueAtTime(0.55 / (i + 1), t); g.gain.exponentialRampToValueAtTime(0.0005, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  });
  // Tisch: kurzes dumpfes Mitschwingen
  if (kind !== "die") {
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.value = (kind === "wall" ? 110 : 170) * rnd(0.9, 1.1);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.06);
  }
}

export const laeuft = () => !!cfg().sound && !!audio() && ac.state === "running";
