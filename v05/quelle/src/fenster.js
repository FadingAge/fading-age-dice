// Würfelfenster in Owlbear
import * as R from "./rules.js"; import * as St from "./store.js"; import { mountPanel } from "./panel.js"; import { setupSound, audio, thud } from "./sound.js"; import { OBR, start, hier, netz, hoerHier, hoerNetz, verdeckt } from "./netz.js";
const root = document.getElementById("panel"), MERK = "fa05-wurf";
async function los() {
  St.setKey("fa05"); const neu = St.leer(), st = St.load(null); await start(); if (neu && (await OBR.player.getRole().catch(() => "")) === "GM") st.S.role = "sl"; if (neu) St.save(st);
  setupSound(() => st.S, async () => (await fetch("sounds.json")).json()); const warte = new Map();
  const dauer = (id) => (st.S.own !== "tisch" ? 0 : new Promise((ok) => { const t = setTimeout(() => { warte.delete(id); ok(0); }, 6000); warte.set(id, (s) => { clearTimeout(t); warte.delete(id); ok(s); }); }));
  const host = {
    save: () => St.save(st), settings: () => hier({ t: "einst" }),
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
    else if (m.t === "klang" && Array.isArray(m.e) && audio()) m.e.forEach(([t, v, kind]) => setTimeout(() => thud({ v, kind }), t * 1000));
  });
  hoerNetz((art, r) => { if (art !== "weg") { const z = { ...r, dice: r.dice.map((d) => ({ ...d })), label: art === "push" ? "Push" : art === "glueck" ? "Glück" : r.label }; setTimeout(() => panel.remote(z), 3200); } });
  window.addEventListener("resize", () => panel.fit()); document.fonts && document.fonts.ready.then(() => panel.neu());
}
if (OBR.isAvailable) OBR.onReady(los); else { root.className = "fa panel"; root.innerHTML = '<div class="leerbild"><i class="gr"></i><p>Diese Seite gehört in Owlbear Rodeo. Fügt dort als Erweiterung den Link zur manifest.json ein.</p></div>'; }
