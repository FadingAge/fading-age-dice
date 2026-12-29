// Läuft bei allen im Hintergrund: öffnet die Würfelebene, sobald jemand würfelt, und reicht die Würfe weiter
import * as St from "./store.js"; import { OBR, start, hier, hoerHier, hoerNetz } from "./netz.js";
const ID = "de.fadingage.v05.tisch", URL_ = new URL("tisch.html", location.href).href;
OBR.onReady(async () => {
  St.setKey("fa05"); await start(); let offen = false, oeffnet = 0, letzte = 0, pong = null; const warte = [];
  const auf = async () => { if (Date.now() - oeffnet < 9000) return; oeffnet = Date.now(); offen = false; await OBR.modal.close(ID).catch(() => {}); await OBR.modal.open({ id: ID, url: URL_, fullScreen: true, hideBackdrop: true, hidePaper: true, disablePointerEvents: true }).catch(() => { oeffnet = 0; }); };
  const lebt = () => new Promise((ok) => { const t = setTimeout(() => { pong = null; ok(false); }, 350); pong = () => { clearTimeout(t); pong = null; ok(true); }; hier({ t: "ping" }); }); // wurde die Ebene mit Escape geschlossen?
  let kette = Promise.resolve();
  const an = (m) => { letzte = Date.now(); kette = kette.then(async () => { if (offen && (await lebt())) return hier(m); if (m.art === "weg") return; warte.push(m); if (warte.length > 12) warte.shift(); offen = false; await auf(); }).catch(() => {}); };
  hoerHier((m) => {
    if (m.t === "da") pong && pong();
    else if (m.t === "bereit") { offen = true; oeffnet = 0; warte.splice(0).forEach((x) => hier(x)); }
    else if (m.t === "vor") { if (!offen && St.load(null).S.own === "tisch") { letzte = Date.now(); auf(); } } // gleich wird gewürfelt: Ebene schon öffnen
    else if (m.t === "leer") { if (Date.now() - letzte > 1500 && !warte.length) { offen = false; OBR.modal.close(ID).catch(() => {}); } }
    else if (m.t === "zeig" && m.r) { if (m.art === "weg" || St.load(null).S.own === "tisch") an({ t: "tisch", art: m.art, r: m.r, x: m.x, own: true, wo: "tisch" }); }
  });
  hoerNetz((art, r, x) => { const wo = St.load(null).S.others; if (wo !== "aus" || art === "weg") an({ t: "tisch", art, r, x, own: false, wo }); });
});
