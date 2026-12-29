// Fading Age v0.5: Regeln der Probe. Keine Oberfläche, nur Rechnen. Seitenzahlen beziehen sich auf das v0.5-Buch.
export const ATTRS = ["Kraft", "Geschick", "Präsenz", "Intellekt", "Wille", "Sinne"];
export const ROM = ["", "I", "II", "III"];
export const ART = { w: "Weltlich", v: "Werling", a: "Abtrünnig" };
export const NATUREN = { l: "Leidenschaft", e: "Eid", r: "Vernunft" };
export const MAX = { f: 7, m: 5, x: 3, glueck: 6, feld: 4 };
export const PANIK = [[2, 2, "Zusammenbruch", "Die SL wählt eine Panikhandlung in ihrer schlimmsten Form."], [3, 4, "Davonstürzen", "Ihr flieht, so weit Ihr könnt."],
  [5, 6, "Erstarren", "Ihr könnt weder handeln noch Euch bewegen."], [7, 8, "Deckung suchen", "Ihr rennt zur nächsten Deckung."],
  [9, 10, "Sich sammeln", "Ihr handelt vorsichtig oder abwehrend."], [11, 12, "Kontrolle zurück", "Ihr handelt ganz normal."]];
export const panik = (s) => PANIK.find((p) => s >= p[0] && s <= p[1]);

const cl = (x, lo, hi) => Math.min(hi, Math.max(lo, parseInt(x) || 0));
const txt = (x, n = 28) => String(x == null ? "" : x).replace(/[\u0000-\u001f<>]/g, "").slice(0, n);
const arr = (x, n) => (Array.isArray(x) ? x.slice(0, n) : []);
export const uid = () => (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now() + "-" + Math.random().toString(16).slice(2));

export function cleanChar(c) {
  c = c && typeof c === "object" ? c : {};
  return { id: txt(c.id, 40) || uid(), n: txt(c.n, 32), t: ART[c.t] ? c.t : "w", nat: NATUREN[c.nat] ? c.nat : "",
    fac: [0, 1].map((i) => txt(arr(c.fac, 2)[i], 20)),
    a: ATTRS.map((_, i) => cl(arr(c.a, 6)[i] ?? 3, 1, 7)), wf: ATTRS.map((_, i) => cl(arr(c.wf, 6)[i], 0, 6)),
    f: arr(c.f, MAX.f).map((e) => ({ n: txt(e && e.n), r: cl(e && e.r, 1, 3) })), m: arr(c.m, MAX.m).map((e) => ({ n: txt(e && e.n), r: cl(e && e.r, 1, 3) })),
    x: arr(c.x, MAX.x).map((e) => txt(e)), glueck: cl(c.glueck, 0, MAX.glueck), ersch: cl(c.ersch, 0, 4), furcht: cl(c.furcht, 0, 4), last: !!c.last };
}
export const eff = (c, i) => Math.max(0, c.a[i] - c.wf[i]); // S. 96: Wundfolgen senken das Attribut
export const stufe = (n) => Math.max(0, n - 1); // Erschöpfung und Furcht: erster Punkt folgenlos

// Würfelpool eines Charakters. sel: { a, f, m, x (Indizes oder -1), um (-2..2), gr (Gruppenprobe), gw, gm, gf (Beiträge der anderen) }
export function pool(c, sel) {
  const g = !!sel.gr, a = sel.a >= 0 ? sel.a : -1, F = g ? 0 : stufe(c.furcht), ex = stufe(c.ersch);
  const attr = a >= 0 ? eff(c, a) : 0, hilfe = g ? cl(sel.gw, 0, 24) : 0;
  const w = Math.max(0, attr + hilfe + cl(sel.um, -2, 2) - ex);
  const mr = (sel.m >= 0 && c.m[sel.m] ? c.m[sel.m].r : 0) + (g ? cl(sel.gm, 0, 9) : 0);
  const fest = (sel.f >= 0 && c.f[sel.f] ? c.f[sel.f].r : 0) + (g ? cl(sel.gf, 0, 9) : 0);
  const minus = (sel.x >= 0 && c.x[sel.x] ? 1 : 0) + (c.last ? 1 : 0);
  return { w, m: F ? 0 : mr, f: F, fest, minus, ex, furcht: F, merkmalWeg: F > 0 && mr > 0 };
}
export const ready = (sel) => !!sel.gr ? (sel.a >= 0 || sel.f >= 0 || sel.m >= 0) : sel.a >= 0; // ohne Attribut keine Probe, in der Gruppe genau ein Wert

// Erfolge eines liegenden Würfels. p = gepusht: der Neuwurf kostet bei 1-2 einen Erfolg (S. 10)
export function hit(d) {
  if (d.k === "f") return d.v >= 5 ? 2 : d.v <= 2 ? -2 : 0; // S. 97
  if (d.k === "p") return 0;
  if (d.v >= 5) return d.k === "m" ? 2 : 1;
  return d.p && d.v <= 2 ? -1 : 0;
}
export const total = (dice, fest, minus) => dice.reduce((s, d) => s + hit(d), 0) + fest - minus;
export function panicked(dice) { // S. 98: zwei Furchtwürfel mit derselben Augenzahl
  const s = new Set(); for (const d of dice) if (d.k === "f") { if (s.has(d.v)) return true; s.add(d.v); } return false;
}
export const pushable = (d) => (d.k === "w" || d.k === "m") && d.v < 5;
export function grade(n, sg) { // S. 7
  return n < 0 ? 4 : sg == null ? -1 : n >= sg + 2 ? 0 : n >= sg ? 1 : n === sg - 1 ? 2 : 3;
}
export const GRAD = ["Kritischer Erfolg", "Voller Erfolg", "Erfolg mit Konsequenz", "Fehlschlag mit Konsequenz", "Katastrophaler Fehlschlag"];
// r: { dice, fest, minus, sg, gr, pushed, lucked, sl }
export function canPush(r) {
  if (!r || r.sl || r.gr || r.pushed || r.lucked || panicked(r.dice) || !r.dice.some(pushable)) return false;
  const g = grade(total(r.dice, r.fest, r.minus), r.sg); return g === -1 || g === 2 || g === 3; // nur mit Konsequenz
}
export const canLuck = (r, glueck) => !!r && !r.sl && !r.pushed && !r.lucked && glueck > 0 && !panicked(r.dice);
export const luckAfter = (g) => Math.max(0, g - 2);
export const erfolge = (n) => `${n} ${Math.abs(n) === 1 ? "Erfolg" : "Erfolge"}`;
export function randInt(max) {
  const lim = Math.floor(0x100000000 / max) * max, b = new Uint32Array(1);
  do { crypto.getRandomValues(b); } while (b[0] >= lim);
  return (b[0] % max) + 1;
}
// Nachrichten anderer Spieler nie ungeprüft übernehmen
const HEX = /^#[0-9a-f]{6}$/i;
export function cleanDie(d) {
  d = d && typeof d === "object" ? d : {};
  return { k: "wmfgp".includes(d.k) && String(d.k).length === 1 ? d.k : "w", v: cl(d.v, 1, 6), p: !!d.p, hex: HEX.test(d.hex) ? d.hex : "#888888", pip: HEX.test(d.pip) ? d.pip : "#111111", pat: txt(d.pat, 12) || "none" };
}
export function cleanRoll(r) {
  r = r && typeof r === "object" ? r : {};
  return { id: txt(r.id, 64), pid: txt(r.pid, 64), name: txt(r.name, 32) || "?", label: txt(r.label, 90), dice: arr(r.dice, 40).map(cleanDie), fest: cl(r.fest, 0, 20), minus: cl(r.minus, 0, 4),
    sg: r.sg == null ? null : cl(r.sg, 0, 12), gr: !!r.gr, sl: !!r.sl, mask: !!r.mask, hidden: !!r.hidden, pushed: !!r.pushed, lucked: !!r.lucked, pan: !!r.pan && arr(r.dice, 40).length === 2 };
}
