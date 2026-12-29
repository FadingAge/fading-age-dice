// Verbindung zu Owlbear. Zwei Kanäle: NETZ geht an die anderen am Tisch, HIER bleibt im eigenen Browserfenster (Würfelfenster, Hintergrund, Tisch)
import OBR from "@owlbear-rodeo/sdk"; import * as R from "./rules.js";
export const NETZ = "de.fadingage.v05.netz", HIER = "de.fadingage.v05.hier"; export { OBR };
let ich = ""; export const start = async () => { ich = await OBR.player.getConnectionId(); return ich; };
export const hier = (m) => OBR.broadcast.sendMessage(HIER, m, { destination: "LOCAL" }).catch(() => {});
export const netz = (m) => OBR.broadcast.sendMessage(NETZ, m, { destination: "REMOTE" }).catch(() => {});
export const hoerHier = (fn) => OBR.broadcast.onMessage(HIER, (e) => { if ((!ich || e.connectionId === ich) && e.data && typeof e.data === "object") fn(e.data); });
// Würfe der anderen: prüfen, mitschreiben und fertig aufbereitet weitergeben. fn(art, wurf, änderung)
export function hoerNetz(fn) {
  const offen = new Map();
  OBR.broadcast.onMessage(NETZ, (e) => {
    const m = e.data, von = e.connectionId; if (!m || typeof m !== "object" || von === ich) return; const key = (id) => von + ":" + String(id).slice(0, 64);
    if (m.t === "wurf") { const r = R.cleanRoll(m.r); r.id = key(r.id); r.hidden = false; offen.set(r.id, r); if (offen.size > 40) offen.delete(offen.keys().next().value); fn("wurf", r); return; }
    const r = offen.get(key(m.id)); if (!r) return;
    if (m.t === "push" && !r.pushed && !r.lucked) { const ch = (Array.isArray(m.ch) ? m.ch : []).slice(0, 40).map((x) => [parseInt(x && x[0]), Math.min(6, Math.max(1, parseInt(x && x[1]) || 1))]).filter(([i]) => r.dice[i] && R.pushable(r.dice[i])); if (!ch.length) return; ch.forEach(([i, v]) => { r.dice[i].v = v; r.dice[i].p = true; }); r.pushed = true; fn("push", r, ch); }
    else if (m.t === "glueck" && !r.pushed && !r.lucked) { const neu = (Array.isArray(m.d) ? m.d : []).slice(0, 6).map(R.cleanDie); neu.forEach((d) => { d.k = "g"; d.p = false; }); r.dice.push(...neu); r.lucked = true; fn("glueck", r, neu); }
    else if (m.t === "weg") { offen.delete(r.id); fn("weg", r); }
  });
}
// Verdeckter Wurf der SL: die echten Augen verlassen den Browser der SL nicht
export const verdeckt = (r) => (r.mask ? { ...r, fest: 0, minus: 0, sg: null, dice: r.dice.map((d) => ({ ...d, k: "w", v: 1 })) } : r);
