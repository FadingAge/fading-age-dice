// Würfe auf dem Tisch (bildschirmfüllend, klickt durch) und kleine Fenster unten rechts
import { Stage } from "./stage.js";
import * as R from "./rules.js";
const el = (c, h = "") => { const d = document.createElement("div"); d.className = c; d.innerHTML = h; return d; };
function text(r) {
  if (r.mask) return ["?", ""]; if (r.pan) { const s = r.dice[0].v + r.dice[1].v; return [String(s), R.panik(s)[2]]; }
  if (R.panicked(r.dice)) return ["Panik!", ""]; const n = R.total(r.dice, r.fest, r.minus), g = R.grade(n, r.sg); return [n < 0 ? String(n) : R.erfolge(n), g >= 0 ? R.GRAD[g] : ""];
}
export class Tisch {
  constructor(root, cfg) { this.root = root; this.cfg = cfg; root.classList.add("tisch"); this.c = document.createElement("canvas"); root.append(this.c); this.stage = new Stage(this.c, "tisch", cfg); this.items = new Map(); window.addEventListener("resize", () => this.stage.fit()); }
  // Platz suchen: eigener Wurf in der Mitte, andere drumherum
  spot(own) {
    const w = this.root.clientWidth, h = this.root.clientHeight, li = Math.min(440, w * 0.36), m = (li + w) / 2; // links liegt meist das offene Fenster
    const p = own ? [[m, h * 0.46]] : [[m + (w - li) * 0.24, h * 0.2], [m - (w - li) * 0.27, h * 0.76], [m + (w - li) * 0.27, h * 0.76], [m - (w - li) * 0.24, h * 0.2]];
    const used = [...this.items.values()].filter((i) => !i.weg).map((i) => i.key); let k = 0; if (!own) { k = p.findIndex((_, i) => !used.includes(i)); if (k < 0) k = Math.floor(Math.random() * p.length); }
    const t = this.stage.toTable(...p[k]); return { x: t.x, z: t.z, key: own ? "own" : k, seite: own ? Math.PI + 0.38 : [Math.PI - 0.5, -0.95, Math.PI + 0.45, 1][k] }; // Richtung, in die der Wurf rollt
  }
  show(r, own, animate = true) {
    const at = this.spot(own), sec = this.stage.add(r.id, r.dice, { at, mask: r.mask && !own, animate, scale: own ? 1 : 0.72, seite: at.seite }), it = { r, own, key: at.key, el: el("fa schild" + (own ? "" : " klein3")) }; it.el.dataset.theme = this.cfg().theme; this.items.set(r.id, it); this.root.append(it.el);
    const g = this.stage.groups.get(r.id), p = this.stage.toScreen(at.x, at.z + (g.box.z1 + 0.35) * g.scale); it.el.style.left = p.x + "px"; it.el.style.top = Math.min(p.y, this.root.clientHeight - 84) + "px"; this.say(it, sec); return sec;
  }
  say(it, sec) {
    const r = it.r, esc = (s) => s.replace(/&/g, "&amp;"); it.el.innerHTML = `<span>${esc(r.name)}${r.label ? ` <em>${esc(r.label)}</em>` : ""}</span><b></b>`; clearTimeout(it.t); clearTimeout(it.t2);
    it.t = setTimeout(() => { const [a, b] = text({ ...r, mask: r.mask && !it.own }), n = R.total(r.dice, r.fest, r.minus); it.el.querySelector("b").innerHTML = a + (b ? `<small>${b}</small>` : ""); it.el.classList.add("da"); it.el.classList.toggle("schl", !r.mask && !r.pan && (n < 0 || R.panicked(r.dice))); const s = this.cfg().stay; if (s) it.t2 = setTimeout(() => this.clear(r.id), s * 1000); else if (!it.own) it.t2 = setTimeout(() => this.clear(r.id), 30000); }, sec * 1000 + 200);
  }
  back(r, own, vorher) { if (!this.items.has(r.id) || !this.stage.has(r.id)) { this.clear(r.id, true); this.show({ ...r, dice: vorher }, own, false); } const it = this.items.get(r.id); it.r = r; return it; }
  push(r, own, ch) { const it = this.back(r, own, r.dice), sec = this.stage.toss(r.id, ch, true); this.say(it, sec); return sec; }
  luck(r, own, neu) { const alt = r.dice.slice(0, r.dice.length - neu.length); let it, sec; if (!alt.length && !this.stage.has(r.id)) { sec = this.show(r, own); it = this.items.get(r.id); } else { it = this.back(r, own, alt); sec = this.stage.more(r.id, neu); } this.say(it, sec); return sec; }
  clear(id, now) { const it = this.items.get(id); if (!it) return; clearTimeout(it.t); clearTimeout(it.t2); it.weg = true; this.items.delete(id); it.el.classList.add("fort"); setTimeout(() => it.el.remove(), now ? 0 : 350); if (now) this.stage.remove(id); else this.stage.fadeOut(id); }
}
export class Fenster {
  constructor(root, cfg) { this.root = root; this.cfg = cfg; root.classList.add("minis"); this.items = new Map(); }
  show(r) {
    while (this.items.size >= 3) this.clear(this.items.keys().next().value); const e = el("fa mini", `<div class="brett"><canvas></canvas></div><p><span>${r.name}${r.label ? ` <em>${r.label}</em>` : ""}</span><b>...</b></p>`); e.dataset.theme = this.cfg().theme; e.querySelector(".brett").dataset.tray = this.cfg().tray; this.root.append(e);
    const it = { r, el: e, stage: new Stage(e.querySelector("canvas"), "brett", this.cfg) }; it.stage.fern = this.fern; this.items.set(r.id, it); return this.say(it, it.stage.add(r.id, r.dice, { mask: r.mask }));
  }
  say(it, sec) { const b = it.el.querySelector("b"); b.textContent = "..."; clearTimeout(it.t); it.t = setTimeout(() => { const [a, g] = text(it.r); b.textContent = g || a; b.title = a; it.t = setTimeout(() => this.clear(it.r.id), (this.cfg().stay || 12) * 1000); }, sec * 1000 + 200); return sec; }
  push(r, ch) { const it = this.items.get(r.id); if (!it) return this.show(r); it.r = r; return this.say(it, it.stage.toss(r.id, ch, true)); }
  luck(r, neu) { const it = this.items.get(r.id); if (!it) return this.show(r); it.r = r; return this.say(it, it.stage.more(r.id, neu)); }
  clear(id) { const it = this.items.get(id); if (!it) return; clearTimeout(it.t); this.items.delete(id); it.el.classList.add("fort"); setTimeout(() => { it.stage.renderer.dispose(); it.stage.renderer.forceContextLoss(); it.el.remove(); }, 350); }
}
