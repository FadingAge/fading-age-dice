// Durchsichtige Ebene über dem ganzen Tisch. Sie nimmt keine Klicks an und schließt sich, sobald keine Würfel mehr liegen
import * as St from "./store.js"; import { Tisch, Fenster } from "./tisch.js"; import { setupSound, audio, bereit } from "./sound.js"; import { OBR, start, hier, hoerHier } from "./netz.js";
OBR.onReady(async () => {
  St.setKey("fa05"); let st = St.load(null); const cfg = () => st.S; setupSound(cfg, async () => (await fetch("klang.json")).json()); audio(); await start(); await bereit();
  const tisch = new Tisch(document.getElementById("tisch"), cfg), minis = new Fenster(document.getElementById("minis"), cfg), fern = (e) => hier({ t: "klang", e }); tisch.stage.fern = fern; minis.fern = fern;
  const neuLaden = () => { st = St.load(null); tisch.stage.fit(); tisch.stage.restyle(); }; window.addEventListener("storage", (e) => { if (e.key === "fa05") neuLaden(); });
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 800))]);
  let zuletzt = Date.now(), gesagt = 0, ruhig = false; // ruhig: jemand tippt gerade im Charakter, die Ebene schließt sich dann sofort nach dem letzten Würfel
  hoerHier((m) => {
    if (m.t === "ping") return hier({ t: "da" }); if (m.t === "vor") { ruhig = false; zuletzt = Date.now(); return; } if (m.t === "ruhe") { ruhig = true; return; } if (m.t !== "tisch") return; zuletzt = Date.now(); const { art, r, x, own, wo } = m;
    if (art === "weg") { tisch.clear(r.id); minis.clear(r.id); return; }
    if (own) for (const i of [...tisch.items.values()]) if (i.own && i.r.id !== r.id) tisch.clear(i.r.id);
    if (!own && tisch.items.size > 6) { const a = [...tisch.items.values()].find((i) => !i.own); if (a) tisch.clear(a.r.id); }
    const z = wo === "fenster" ? minis : null, s = art === "wurf" ? (z ? z.show(r) : tisch.show(r, own)) : art === "push" ? (z ? z.push(r, x) : tisch.push(r, own, x)) : z ? z.luck(r, x) : tisch.luck(r, own, x);
    if (own) hier({ t: "dauer", id: r.id, s });
  });
  setInterval(() => { if (tisch.items.size || minis.items.size || tisch.stage.groups.size) { zuletzt = Date.now(); return; } if (Date.now() - zuletzt > (ruhig ? 400 : 20000) && Date.now() - gesagt > 2000) { gesagt = Date.now(); hier({ t: "leer" }); } }, 500);
  // Würfel schon einmal unsichtbar zeichnen, damit Farben und Grafik beim ersten Wurf fertig sind
  tisch.stage.add("warm", ["w", "m", "f", "g"].map((k) => ({ k, v: 1, ...St.look(st.S, k) })), { at: { x: 900, z: 900 }, animate: false }); tisch.stage.groups.get("warm").root.traverse((o) => { o.frustumCulled = false; }); tisch.stage.frame(performance.now()); tisch.stage.remove("warm");
  hier({ t: "bereit" });
});
