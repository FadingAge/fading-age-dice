// Entwurf: stellt den Owlbear-Tisch nach, damit man die Oberfläche ohne Installation ausprobieren kann
import * as R from "./rules.js"; import * as St from "./store.js"; import { mountPanel } from "./panel.js"; import { Tisch, Fenster } from "./tisch.js"; import { setupSound, audio } from "./sound.js"; import sounds from "./sounds.json"; import * as THREE from "three";
const $ = (i) => document.getElementById(i);
const start = { chars: [{ n: "Rüben-Gerlinde", t: "w", fac: ["Pflicht", "Zweifel"], a: [5, 3, 3, 4, 3, 4], f: [{ n: "Tierkunde", r: 1 }, { n: "Fährtenlesen", r: 1 }, { n: "Handwerk", r: 1 }, { n: "Seilkunde", r: 1 }], m: [{ n: "Starker Rücken", r: 1 }, { n: "Trotzkopf", r: 1 }], x: ["Tiefes Misstrauen"], glueck: 4 }] };
const st = St.load(start), cfg = () => st.S; setupSound(cfg, async () => sounds);
const tisch = new Tisch($("tisch"), cfg), minis = new Fenster($("minis"), cfg);
const host = {
  save: () => St.save(st), settings: () => { tisch.stage.fit(); tisch.stage.restyle(); if (st.S.others !== "tisch") [...tisch.items.values()].filter((i) => !i.own).forEach((i) => tisch.clear(i.r.id)); if (st.S.own !== "tisch") [...tisch.items.values()].filter((i) => i.own).forEach((i) => tisch.clear(i.r.id)); if (st.S.others !== "fenster") [...minis.items.keys()].forEach((k) => minis.clear(k)); },
  roll: (r) => { [...tisch.items.values()].filter((i) => i.own).forEach((i) => tisch.clear(i.r.id)); return st.S.own === "tisch" ? tisch.show(r, true) : 0; }, push: (r, ch) => (st.S.own === "tisch" ? tisch.push(r, true, ch) : 0), luck: (r, neu) => (st.S.own === "tisch" ? tisch.luck(r, true, neu) : 0), clear: (id) => tisch.clear(id),
};
const panel = mountPanel($("panel"), st, host);
// Mitspieler
const L = [["Tilda", "Geschick, Schleichen", "#2a6fb0", "#ffffff", 4, 1, 1], ["Bogomir", "Kraft", "#e8dcb8", "#1b1510", 5, 1, 0], ["Oren", "Intellekt, Handwerk", "#3c8f5a", "#f5efe0", 4, 0, 2]]; let li = 0;
$("mit").onclick = () => {
  audio(); const [n, l, hex, pip, w, m, f] = L[li++ % L.length], dice = [...Array(w)].map(() => ({ k: "w", v: R.randInt(6), hex, pip, pat: "none" })).concat([...Array(m)].map(() => ({ k: "m", v: R.randInt(6), hex: "#8a1820", pip: "#f6f2e6", pat: "none" })));
  const r = R.cleanRoll({ id: R.uid(), name: n, label: l, dice, fest: f }); if (st.S.others === "aus") return panel.remote(r); const s = st.S.others === "tisch" ? tisch.show(r, false) : minis.show(r); setTimeout(() => panel.remote(r), s * 1000 + 300);
};
$("karte").onclick = () => document.body.classList.toggle("dunkel");
$("auf").onclick = () => { $("panel").hidden = !$("panel").hidden; $("auf").classList.toggle("an", !$("panel").hidden); };
window.addEventListener("resize", () => panel.fit()); document.fonts && document.fonts.ready.then(() => panel.draw());
window.FA = { R, st, tisch, minis, panel, host };
