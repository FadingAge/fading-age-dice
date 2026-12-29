import { cleanChar, uid } from "./rules.js";
import { PRESETS } from "./presets.js";
export const THEMES = { bogen: "Bogen", fackel: "Fackelschein", sw: "Schwarz-Weiß", moor: "Hexenmoor" };
export const TRAYS = { wood: "Holz", felt: "Filz", stone: "Stein", leather: "Leder", paper: "Papier" };
const HEX = /^#[0-9a-f]{6}$/i, one = (v, list, d) => (list.includes(v) ? v : d), num = (v, lo, hi, d) => (Number.isFinite(+v) && v != null ? Math.min(hi, Math.max(lo, Math.round(+v))) : d);
export const DICE = { w: "W6", m: "MW6", f: "FW6", g: "Glück" };
const COL = { w: ["#e0b035", "#1a1408"], m: ["#b83a3a", "#f5efe0"], f: ["#5b3a8c", "#f5efe0"], g: ["#2f7d57", "#f5efe0"] };
export function cleanSet(s) {
  s = s && typeof s === "object" ? s : {}; const c = {};
  for (const k in COL) { const e = (s.dice || {})[k] || {}; c[k] = { hex: HEX.test(e.hex) ? e.hex : COL[k][0], pip: HEX.test(e.pip) ? e.pip : COL[k][1], pat: PRESETS[e.pat] ? e.pat : "none" }; }
  return { theme: one(s.theme, Object.keys(THEMES), "bogen"), own: one(s.own, ["tisch", "brett"], "tisch"), others: one(s.others, ["tisch", "fenster", "aus"], "tisch"), size: num(s.size, 1, 3, 2), tray: one(s.tray, Object.keys(TRAYS), "wood"),
    style: one(s.style, ["pips", "num"], "pips"), surf: one(s.surf, ["acryl", "holz", "metall"], "acryl"), glow: one(s.glow, ["all", "pos", "off"], "all"), power: num(s.power, 1, 5, 3), sound: s.sound !== false, vol: num(s.vol, 0, 100, 80),
    role: one(s.role, ["sp", "sl"], "sp"), sg: s.sg === true, stay: one(num(s.stay, 0, 60, 12), [6, 12, 0], 12), dice: c };
}
let KEY = "fa05-entwurf"; // in Owlbear "fa05"
export const setKey = (k) => { KEY = k; };
export const leer = () => { try { return !localStorage.getItem(KEY); } catch { return true; } };
export function load(start) { let d = null; try { d = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { /* kein Speicher */ } return clean(d || start); }
export function clean(d) { const chars = (Array.isArray(d && d.chars) ? d.chars : []).slice(0, 12).map(cleanChar); return { chars, ci: num(d && d.ci, 0, Math.max(0, chars.length - 1), 0), S: cleanSet(d && d.S) }; }
export function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* kein Speicher */ } }
export const newChar = () => cleanChar({ id: uid(), n: "", a: [3, 3, 3, 3, 3, 3], glueck: 3 });
export function look(S, k) { const e = S.dice[k === "p" ? "w" : k], P = PRESETS[e.pat]; return { hex: P ? P.hex : e.hex, pip: P ? P.pip : e.pip, pat: e.pat }; }
