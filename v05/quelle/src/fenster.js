// Würfelfenster in Owlbear
import * as R from "./rules.js"; import * as St from "./store.js"; import { mountPanel } from "./panel.js"; import { setupSound, klangPlan } from "./sound.js"; import { OBR, start, hier, netz, hoerHier, hoerNetz, verdeckt } from "./netz.js";
const root = document.getElementById("panel"), MERK = "fa05-wurf";
async function los() {
  St.setKey("fa05"); const neu = St.leer(), st = St.load(null); await start(); const gm = (await OBR.player.getRole().catch(() => "")) === "GM"; if (neu && gm) st.S.role = "sl"; if (!gm) st.S.role = "sp"; if (neu) St.save(st);
  setupSound(() => st.S, async () => (await fetch("klang.json")).json()); const warte = new Map();
  const dauer = (id) => (st.S.own !== "tisch" ? 0 : new Promise((ok) => { const t = setTimeout(() => { warte.delete(id); ok(0); }, 6000); warte.set(id, (s) => { clearTimeout(t); warte.delete(id); ok(s); }); }));
  const host = {
    gm, save: () => St.save(st), settings: () => hier({ t: "einst" }), vor: () => hier({ t: "vor" }), ruhe: () => hier({ t: "ruhe" }),
    roll: (r) => { const w = dauer(r.id); hier({ t: "zeig", art: "wurf", r }); if (!r.hidden) netz({ t: "wurf", r: verdeckt(r) }); return w; },
    push: (r, ch) => { const w = dauer(r.id); hier({ t: "zeig", art: "push", r, x: ch }); if (!r.hidden) netz({ t: "push", id: r.id, ch }); return w; },
    luck: (r, d) => { const w = dauer(r.id); hier({ t: "zeig", art: "glueck", r, x: d }); if (!r.hidden) netz({ t: "glueck", id: r.id, d }); return w; },
    clear: (id) => { hier({ t: "zeig", art: "weg", r: { id } }); netz({ t: "weg", id }); },
    merken: (z) => { try { localStorage.setItem(MERK, JSON.stringify({ ...z, ci: st.ci, role: st.S.role, zeit: Date.now() })); } catch { /* kein Speicher */ } },
    erinnern: () => { try { const z = JSON.parse(localStorage.getItem(MERK) || "null"); return z && Date.now() - z.zeit < 900000 && z.ci === st.ci && z.role === st.S.role && z.sel && z.sl && Array.isArray(z.log) ? { sel: z.sel, roll: z.roll, log: z.log, sl: z.sl } : null; } catch { return null; } },
  };
  const panel = mountPanel(root, st, host);
  hoerHier((m) => {
    if (m.t === "dauer" && warte.has(m.id)) warte.get(m.id)(Math.min(8, Number(m.s) || 0));
    else if (m.t === "klang" && Array.isArray(m.e)) klangPlan(m.e.slice(0, 160).filter(Array.isArray).map(([t, v, k]) => ({ t: Math.min(8, +t || 0), v: Math.min(60, +v || 0), kind: String(k) })));
  });
  hoerNetz((art, r) => { if (art !== "weg") { const z = { ...r, dice: r.dice.map((d) => ({ ...d })), label: art === "push" ? "Push" : art === "glueck" ? "Glück" : r.label }; setTimeout(() => panel.remote(z), 3200); } });
  window.addEventListener("resize", () => panel.fit()); document.fonts && document.fonts.ready.then(() => panel.neu());
}
if (OBR.isAvailable) OBR.onReady(los); else { root.className = "fa panel"; root.innerHTML = '<div class="leerbild"><i class="gr"></i><p>Diese Seite gehört in Owlbear Rodeo. Fügt dort als Erweiterung den Link zur manifest.json ein.</p></div>'; }
