// Würfeloberfläche im Aufbau des Charakterbogens
import * as R from "./rules.js";
import { THEMES, TRAYS, DICE, look, newChar } from "./store.js";
import { PRESETS } from "./presets.js";
import { Stage } from "./stage.js";
import { audio, setSurface, setVolume } from "./sound.js";
const esc = (s) => String(s).replace(/[&"'<>]/g, (c) => `&#${c.charCodeAt(0)};`);
const IC = {
  gear: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', pen: '<path d="M4 20l1-5L16 4l4 4L9 19z"/><path d="M13.5 6.5l4 4"/>', back: '<path d="M10 5l-7 7 7 7M3 12h18"/>', auge: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>', krone: '<path d="M4 18h16M4.5 15L3 7l5 3.5L12 5l4 5.5L21 7l-1.5 8z"/>', clear: '<path d="M5 5l14 14M19 5L5 19"/>', down: '<path d="M6 9l6 6 6-6"/>',
};
const ic = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const head = (t, tag = "") => `<h2><i class="rau"></i><b>${t}</b><i class="ln"></i>${tag ? `<em>${tag}</em>` : ""}</h2>`;
const seg = (key, val, opts) => `<div class="seg">${opts.map(([v, t]) => `<button data-set="${key}" data-v="${v}" class="${String(val) === String(v) ? "on" : ""}" aria-pressed="${String(val) === String(v)}">${t}</button>`).join("")}</div>`;
const step = (act, val, name) => `<span class="step"><button data-act="${act}" data-d="-1" aria-label="${name} weniger">-</button><b>${val}</b><button data-act="${act}" data-d="1" aria-label="${name} mehr">+</button></span>`;
const freshSel = () => ({ a: -1, f: -1, m: -1, x: -1, um: 0, gr: false, gw: 0, gm: 0, gf: 0, sg: 3 });

export function mountPanel(root, st, host) {
  let view = "wurf", tab = "dice", sel = freshSel(), roll = null, wait = false, log = [], open = false, del = false, sl = { w: 4, m: 1, f: 1, n: "", vis: "alle" }, ablage = {}, tray = null, waitT = 0, waitN = 0, tick = 0;
  const alt = host.erinnern && host.erinnern(); if (alt) ({ sel, roll, log, sl } = alt); // Fenster war zu: letzten Wurf behalten
  const S = () => st.S, ch = () => st.chars[st.ci] || null, isSL = () => S().role === "sl";
  root.className = "fa panel"; root.innerHTML = '<div class="kopf"></div><div class="brett" hidden><canvas></canvas></div><div class="blatt"></div><div class="fuss"></div>';
  const $ = (q) => root.querySelector(q), save = () => host.save();

  function kopf() {
    const c = ch();
    if (view !== "wurf") return `<button class="ico" data-act="zurueck" aria-label="Zurück">${ic("back")}</button><div class="titel"><h1>${view === "bogen" ? "Charakter" : "Einstellungen"}</h1></div><span class="ico leer"></span>`;
    const name = isSL() ? "Spielleitung" : c ? c.n || "Ohne Namen" : "Fading Age", art = isSL() ? "Freier Wurf" : c ? R.ART[c.t] : "Kein Charakter";
    const tausch = host.gm ? `<button class="ico" data-act="tausch" aria-label="${isSL() ? "Zur Spieleransicht" : "Zur Spielleitung"}" title="${isSL() ? "Zur Spieleransicht" : "Zur Spielleitung"}">${ic(isSL() ? "auge" : "krone")}</button>` : "";
    return `<span class="icos">${tausch}${isSL() ? "" : `<button class="ico" data-act="bogen" aria-label="Charakter bearbeiten" title="Charakter bearbeiten">${ic("pen")}</button>`}</span>
      <button class="titel" data-act="liste" ${isSL() || st.chars.length < 2 ? "disabled" : ""}><h1>${esc(name)}</h1><small><i class="ln"></i><i class="rau"></i>${art}<i class="rau"></i><i class="ln"></i></small></button>
      <span class="icos rechts"><button class="ico" data-act="opt" aria-label="Einstellungen" title="Einstellungen">${ic("gear")}</button></span>${open ? `<div class="liste">${st.chars.map((e, i) => `<button data-act="wahl" data-i="${i}" class="${i === st.ci ? "on" : ""}">${esc(e.n || "Ohne Namen")}<small>${R.ART[e.t]}</small></button>`).join("")}</div>` : ""}`;
  }
  const marks = (n, cls) => `<span class="mk ${cls}">${[1, 2, 3].map((i) => `<i class="${i <= n ? "v" : ""}"></i>`).join("")}</span>`;
  function wurf() {
    const c = ch();
    if (!c) return `<div class="leerbild"><i class="gr"></i><p>Hier fehlt noch ein Charakter. Ohne ihn fällt kein Würfel.</p><button class="gross" data-act="neu">Charakter anlegen</button></div>`;
    const F = sel.gr ? 0 : R.stufe(c.furcht);
    const row = (k, i, n, r, cls) => `<button class="zl ${sel[k] === i ? "on" : ""} ${k === "m" && F ? "stumm" : ""}" data-act="sel" data-k="${k}" data-i="${i}" aria-pressed="${sel[k] === i}"><span>${esc(n)}</span>${r ? marks(r, cls) : ""}</button>`;
    const none = (t) => `<p class="nix">${t}</p>`;
    const felder = (key, val, tip) => `<span class="felder">${[1, 2, 3, 4].map((i) => `<button data-act="feld" data-k="${key}" data-i="${i}" class="${i <= val ? "v" : ""} ${i > 1 ? "r" : ""}" aria-label="${tip} ${i}" aria-pressed="${i <= val}"></button>`).join("")}</span>`;
    return `<section class="rosa attr">${R.ATTRS.map((a, i) => `<button data-act="sel" data-k="a" data-i="${i}" class="${sel.a === i ? "on" : ""} ${c.wf[i] ? "wund" : ""}" aria-pressed="${sel.a === i}"><span>${a}</span><i><b>${R.eff(c, i)}</b></i><u title="Abzug durch Wundfolgen">${c.wf[i] ? "-" + c.wf[i] : "-"}</u></button>`).join("")}</section>
    <div class="zwei"><section>${head("Fertigkeiten", "fest")}${c.f.length ? c.f.map((e, i) => row("f", i, e.n, e.r, "o")).join("") : none("Keine eingetragen")}</section>
    <section>${head("Merkmale", F ? "Furcht" : "MW6")}${c.m.length ? c.m.map((e, i) => row("m", i, e.n, e.r, "d")).join("") : none("Keine eingetragen")}<div class="abst"></div>${head("Makel", "-1 Erfolg")}${c.x.length ? c.x.map((e, i) => row("x", i, e, 0)).join("") : none("Keiner eingetragen")}</section></div>
    <section class="um"><label>Umstände</label><div class="seg">${[-2, -1, 0, 1, 2].map((v) => `<button data-act="um" data-i="${v}" class="${sel.um === v ? "on" : ""}" aria-pressed="${sel.um === v}">${v > 0 ? "+" + v : v}${v ? "W6" : ""}</button>`).join("")}</div>
      <button class="hak ${sel.gr ? "on" : ""}" data-act="gruppe" aria-pressed="${sel.gr}" title="Zwei oder drei von Euch steuern je einen Wert bei">Gruppe</button></section>
    ${sel.gr ? `<section class="gruppe"><p>Ihr bringt genau einen Wert ein. Was steuern die anderen bei?</p><div><label>W6</label>${step("gw", sel.gw, "W6")}<label>MW6</label>${step("gm", sel.gm, "MW6")}<label>Feste</label>${step("gf", sel.gf, "Feste Erfolge")}</div></section>` : ""}
    ${S().sg ? `<section class="um"><label>SG</label>${step("sg", sel.sg, "SG")}<span class="klein">freiwillig, zeigt den Erfolgsgrad</span></section>` : ""}
    <section class="rosa zust"><div><label>Erschöpfung</label>${felder("ersch", c.ersch, "Erschöpfung")}<em>je <i class="rau"></i> -1W6</em><button class="last ${c.last ? "on" : ""}" data-act="last" aria-pressed="${c.last}"><i></i>Überladen</button></div>
      <div><label>Furcht</label>${felder("furcht", c.furcht, "Furcht")}<em>je <i class="rau"></i> 1FW6</em></div>
      <div><label>Glück</label><span class="felder rund">${[1, 2, 3, 4, 5, 6].map((i) => `<button data-act="feld" data-k="glueck" data-i="${i}" class="${i <= c.glueck ? "v" : ""}" aria-label="Glück ${i}" aria-pressed="${i <= c.glueck}"></button>`).join("")}</span></div></section>${verlauf()}`;
  }
  const verlauf = () => (log.length ? `<section class="log">${head("Verlauf")}${log.map((e) => `<p><b>${esc(e.n)}</b> ${esc(e.l)} <strong class="${e.c}">${esc(e.t)}</strong></p>`).join("")}</section>` : "");
  const SLV = [["Gewöhnlich", 4, 1, 1], ["Goblin", 2, 1, 1], ["Söldner", 4, 1, 1], ["Oger", 7, 1, 1], ["Schrecken I", 4, 1, 1], ["Schrecken II", 4, 1, 2], ["Schrecken III", 4, 1, 3]];
  function wurfSL() {
    return `<section class="rosa slw">${[["w", "W6"], ["m", "MW6"], ["f", "Feste Erfolge"]].map(([k, t]) => `<div><label>${t}</label><i><b>${sl[k]}</b></i>${step("sl" + k, "", t)}</div>`).join("")}</section>
      <section>${head("Schnellwahl", "Grundwurf")}<div class="chips">${SLV.map((e, i) => `<button data-act="slv" data-i="${i}" class="${sl.n === e[0] && sl.w === e[1] && sl.m === e[2] && sl.f === e[3] ? "on" : ""}">${e[0]}<small>${e[1]}W6 ${e[2]}MW6 +${e[3]}</small></button>`).join("")}</div></section>
      <section>${head("Wer sieht das?")}<div class="seg">${[["alle", "Alle"], ["mask", "Nur Würfel mit ?"], ["ich", "Nur ich"]].map(([v, t]) => `<button data-act="vis" data-i="${v}" class="${sl.vis === v ? "on" : ""}">${t}</button>`).join("")}</div></section>
      ${S().sg ? `<section class="um"><label>SG</label>${step("sg", sel.sg, "SG")}<span class="klein">zeigt den Erfolgsgrad</span></section>` : ""}${verlauf()}`;
  }
  function bogen() {
    const c = ch(); if (!c) return "";
    const rows = (k, max, t, rang) => `${head(t, rang ? "Rang" : "")}${c[k].map((e, i) => `<div class="ez"><input data-in="${k}" data-i="${i}" maxlength="28" value="${esc(rang ? e.n : e)}" placeholder="${rang ? "Name" : "Makel"}" aria-label="${t} ${i + 1}">${rang ? `<span class="mk ${k === "f" ? "o" : "d"} edit">${[1, 2, 3].map((r) => `<button data-act="rang" data-k="${k}" data-i="${i}" data-r="${r}" class="${r <= e.r ? "v" : ""}" aria-label="Rang ${r}"></button>`).join("")}</span>` : ""}<button class="weg" data-act="raus" data-k="${k}" data-i="${i}" aria-label="Entfernen">${ic("clear")}</button></div>`).join("")}${c[k].length < max ? `<button class="plus" data-act="dazu" data-k="${k}">+ eintragen</button>` : ""}`;
    return `<section class="ez kopfz"><input data-in="n" maxlength="32" value="${esc(c.n)}" placeholder="Name" aria-label="Name"></section>
      <div class="seg">${Object.entries(R.ART).map(([k, t]) => `<button data-act="art" data-i="${k}" class="${c.t === k ? "on" : ""}">${t}</button>`).join("")}</div>
      <section class="rosa attr edit">${R.ATTRS.map((a, i) => `<div class="${c.wf[i] ? "wund" : ""}"><span>${a}</span><i><b>${c.a[i]}</b></i>${step("attr" + i, "", a)}</div>`).join("")}</section>
      <section><p class="klein">Wundfolgen: Abzug je Attribut</p><div class="wfz">${R.ATTRS.map((a, i) => `<div><label>${a.slice(0, 3)}</label>${step("wf" + i, c.wf[i] ? "-" + c.wf[i] : "0", "Abzug " + a)}</div>`).join("")}</div></section>
      <section>${rows("f", R.MAX.f, "Fertigkeiten", true)}</section><section>${rows("m", R.MAX.m, "Merkmale", true)}</section><section>${rows("x", R.MAX.x, "Makel", false)}</section>
      <section>${head("Facetten")}<div class="ez"><input data-in="fac" data-i="0" maxlength="20" value="${esc(c.fac[0])}" placeholder="Erste Facette" aria-label="Erste Facette"><input data-in="fac" data-i="1" maxlength="20" value="${esc(c.fac[1])}" placeholder="Zweite Facette" aria-label="Zweite Facette"></div></section>
      <div class="reihe"><button class="klein2" data-act="neu">Weiterer Charakter</button><button class="klein2 rot" data-act="loesch">${del ? "Wirklich löschen?" : "Charakter löschen"}</button></div>`;
  }
  function opt() {
    const s = S(), z = (t, inhalt, hint = "") => `<div class="oz"><label>${t}</label>${inhalt}${hint ? `<small>${hint}</small>` : ""}</div>`;
    const pages = {
      dice: () => Object.entries(DICE).map(([k, t]) => `<div class="oz wf"><label>${t}</label><select data-dice="${k}" data-p="pat" aria-label="${t} Set"><option value="none">Eigene Farben</option>${Object.entries(PRESETS).map(([id, p]) => `<option value="${id}" ${s.dice[k].pat === id ? "selected" : ""}>${p.name}</option>`).join("")}</select><input type="color" data-dice="${k}" data-p="hex" value="${s.dice[k].hex}" ${s.dice[k].pat !== "none" ? "disabled" : ""} aria-label="${t} Würfelfarbe"><input type="color" data-dice="${k}" data-p="pip" value="${s.dice[k].pip}" ${s.dice[k].pat !== "none" ? "disabled" : ""} aria-label="${t} Augenfarbe"></div>`).join("")
        + z("Anzeige", seg("style", s.style, [["pips", "Augen"], ["num", "Zahlen"]])) + z("Oberfläche", seg("surf", s.surf, [["acryl", "Acryl"], ["holz", "Holz"], ["metall", "Metall"]])) + z("Leuchten", seg("glow", s.glow, [["all", "Alles"], ["pos", "Nur Erfolge"], ["off", "Aus"]])) + z("Größe", seg("size", s.size, [[1, "Klein"], [2, "Mittel"], [3, "Groß"]]))
        + z("Wurfkraft", `<input type="range" data-range="power" min="1" max="5" value="${s.power}" aria-label="Wurfkraft">`) + `<button class="gross" data-act="probewurf">Probewurf</button>`,
      tisch: () => z("Eigene Würfe", seg("own", s.own, [["tisch", "Auf dem Tisch"], ["brett", "Brett im Fenster"]])) + z("Würfe der anderen", seg("others", s.others, [["tisch", "Auf dem Tisch"], ["fenster", "Unten rechts"], ["aus", "Aus"]])) + z("Würfel verschwinden", seg("stay", s.stay, [[6, "6 Sek."], [12, "12 Sek."], [0, "Nie"]])) + z("Würfelbrett", seg("tray", s.tray, Object.entries(TRAYS)), "Gilt für das Brett im Fenster und die kleinen Fenster unten rechts.")
        + z("Ton", seg("sound", s.sound, [["true", "An"], ["false", "Aus"]])) + z("Lautstärke", `<input type="range" data-range="vol" min="0" max="100" step="5" value="${s.vol}" aria-label="Lautstärke">`),
      stil: () => `<div class="themen">${Object.entries(THEMES).map(([k, t]) => `<button data-set="theme" data-v="${k}" class="fa thm ${s.theme === k ? "on" : ""}" data-theme="${k}"><span class="tn">${t}</span><span class="tb"><i class="tr"><b>5</b></i><i class="tr on"><b>3</b></i><i class="tl"></i></span></button>`).join("")}</div>`
        + (host.gm ? z("Ansicht", seg("role", s.role, [["sp", "Spieler"], ["sl", "Spielleitung"]]), "Die Spielleitung würfelt frei und braucht keinen Charakter. Schneller geht es mit dem Knopf oben links.") : "") + z("SG eintragen", seg("sg", s.sg, [["true", "An"], ["false", "Aus"]]), "Freiwillig. Zeigt den Erfolgsgrad und erlaubt den Push nur, wenn eine Konsequenz droht."),
    };
    return `<div class="reiter">${[["dice", "Würfel"], ["tisch", "Tisch"], ["stil", "Oberfläche"]].map(([k, t]) => `<button data-act="tab" data-i="${k}" class="${tab === k ? "on" : ""}">${t}</button>`).join("")}</div>${pages[tab]()}`;
  }

  const poolNow = () => { const c = ch(); return isSL() ? { w: sl.w, m: sl.m, f: 0, fest: sl.f, minus: 0, ex: 0 } : c ? R.pool(c, sel) : null; };
  function fuss() {
    if (view !== "wurf") return ""; const c = ch(), p = poolNow(); if (!p) return "";
    const chip = (n, k, t) => (n ? `<span class="pc"><i style="background:${look(S(), k).hex}"></i>${n}${t}</span>` : ""), ok = isSL() ? p.w + p.m + p.fest > 0 : R.ready(sel), leer = ok && !isSL() && p.w + p.m + p.f + p.fest === 0;
    const pl = `${chip(p.w, "w", "W6")}${chip(p.m, "m", "MW6")}${chip(p.f, "f", "FW6")}${p.fest ? `<span class="pc">+${p.fest} fest</span>` : ""}${p.minus ? `<span class="pc">-${p.minus} Erfolg${p.minus > 1 ? "e" : ""}</span>` : ""}`;
    let res = "";
    if (wait) res = '<div class="erg wart"><b>...</b></div>';
    else if (roll) {
      const pan = R.panicked(roll.dice), n = R.total(roll.dice, roll.fest, roll.minus), g = R.grade(n, roll.sg), d = roll.dice.reduce((s, x) => s + R.hit(x), 0);
      const teile = [roll.dice.length ? `${d} gewürfelt` : "", roll.fest ? `${roll.fest} fest` : "", roll.minus ? `-${roll.minus}` : ""].filter(Boolean).join(", ").replace(", -", " - ");
      res = pan ? `<div class="erg pan"><b>Panik!</b><small>${roll.pt ? `${roll.pt[0]}: ${roll.pt[1]}. ${roll.pt[2]}` : "Zwei gleiche Furchtwürfel. Eure Handlung bricht ab."}</small></div>`
        : `<div class="erg ${n < 0 ? "schl" : ""}"><b>${n < 0 ? n : R.erfolge(n)}</b><small>${g >= 0 ? `<strong>${R.GRAD[g]}</strong><br>` : ""}${teile}${roll.pushed ? ", gepusht" : ""}${roll.lucked ? ", mit Glück" : ""}</small></div>`;
      const b = []; if (pan && !roll.sl && !roll.pt) b.push('<button data-act="panik">Panik auswürfeln<small>2W6, danach Furcht -2</small></button>');
      if (R.canPush(roll)) b.push(`<button data-act="push">Push<small>${c && c.fac.some(Boolean) ? "frei mit " + esc(c.fac.filter(Boolean).join(" oder ")) : "erfolglose neu würfeln"}</small></button>`);
      if (c && R.canLuck(roll, c.glueck)) b.push(`<button data-act="glueck">Glück einsetzen<small>+${c.glueck}W6, danach Glück ${R.luckAfter(c.glueck)}</small></button>`);
      if (b.length) res += `<div class="nach">${b.join("")}</div>`;
    }
    const was = isSL() ? sl.n || "Freier Wurf" : sel.a >= 0 ? R.ATTRS[sel.a] + "probe" : sel.gr ? "Gruppenprobe" : "";
    return `${res}<div class="los"><div class="pl">${ok ? `<strong>${esc(sel.gr && !isSL() ? "Gruppenprobe" : was)}</strong><span>${leer ? "Kein Würfel bleibt. Nur noch Euer Glück." : pl}</span>` : `<strong>Eure Probe</strong><span>${sel.gr ? "Wählt Euren Beitrag." : "Wählt ein Attribut."}</span>`}</div>
      ${!isSL() && (sel.a >= 0 || sel.f >= 0 || sel.m >= 0 || sel.x >= 0 || sel.um || sel.gr) ? `<button class="ico" data-act="leeren" aria-label="Auswahl leeren" title="Auswahl leeren">${ic("clear")}</button>` : ""}<button class="wurf" data-act="wurf" ${!ok || wait || (leer && !(c && c.glueck)) ? "disabled" : ""}>Würfeln</button></div>`;
  }
  function draw() {
    root.dataset.theme = S().theme; const bl = $(".blatt"), y = bl.scrollTop, v = bl.dataset.view;
    $(".kopf").innerHTML = kopf(); bl.innerHTML = view === "bogen" ? bogen() : view === "opt" ? opt() : isSL() ? wurfSL() : wurf(); bl.dataset.view = view + tab; bl.scrollTop = v === view + tab ? y : 0; $(".fuss").innerHTML = fuss();
    const b = $(".brett"), an = S().own === "brett"; b.hidden = !an; b.dataset.tray = S().tray; setSurface(an ? S().tray : "wood"); if (host.merken && !wait) host.merken({ sel, roll, log, sl });
    if (an && !tray) { tray = new Stage(b.querySelector("canvas"), "brett", S); if (roll) tray.add(roll.id, roll.dice, { animate: false }); } else if (an) tray.fit();
  }
  const land = async (sec, fn) => { // sec: Sekunden bis die Würfel liegen, in Owlbear ein Versprechen vom Tisch
    wait = true; clearTimeout(waitT); const nr = ++waitN; draw(); sec = await sec; if (nr !== waitN) return;
    waitT = setTimeout(() => { wait = false; fn && fn(); draw(); }, (sec || 0) * 1000 + 250); };
  const die = (k) => ({ k, v: R.randInt(6), ...look(S(), k) });
  function note(r) { const pan = R.panicked(r.dice), n = R.total(r.dice, r.fest, r.minus); log.unshift({ n: r.name, l: r.label, t: r.mask ? "verdeckt" : pan ? "Panik" : R.erfolge(n), c: pan || n < 0 ? "schl" : "" }); log = log.slice(0, 8); }
  function werfen() {
    const p = poolNow(), c = ch(), dice = []; for (const k of ["w", "m", "f"]) for (let i = 0; i < p[k]; i++) dice.push(die(k));
    const teile = isSL() ? "" : [sel.a >= 0 ? R.ATTRS[sel.a] : "", sel.f >= 0 ? c.f[sel.f].n : "", sel.m >= 0 && p.m ? c.m[sel.m].n : ""].filter(Boolean).join(", ");
    if (roll) host.clear(roll.id);
    roll = { id: R.uid(), name: isSL() ? sl.n || "Spielleitung" : c.n || "Ohne Namen", label: isSL() ? "" : (sel.gr ? "Gruppenprobe: " : "") + teile, dice, fest: p.fest, minus: p.minus, sg: S().sg ? sel.sg : null, gr: sel.gr && !isSL(), sl: isSL(), mask: isSL() && sl.vis === "mask", hidden: isSL() && sl.vis === "ich", pushed: false, lucked: false };
    const r = roll; if (!dice.length && !p.fest && !isSL()) { r.lucked = false; host.roll(r); if (tray) tray.groups.forEach((_, id) => tray.remove(id)); return glueck(); }
    let sec = host.roll(r); if (S().own === "brett") { tray.groups.forEach((_, id) => tray.remove(id)); sec = tray.add(r.id, r.dice); } land(sec, () => note(r));
  }
  function push() {
    const r = roll, ch2 = r.dice.map((d, i) => [d, i]).filter(([d]) => R.pushable(d)).map(([, i]) => [i, R.randInt(6)]); ch2.forEach(([i, v]) => { r.dice[i].v = v; r.dice[i].p = true; }); r.pushed = true;
    let sec = host.push(r, ch2); if (S().own === "brett") sec = tray.toss(r.id, ch2, true); land(sec, () => note({ ...r, label: "Push" }));
  }
  function glueck() {
    const r = roll, c = ch(), neu = Array.from({ length: c.glueck }, () => die("g")); r.dice.push(...neu); r.lucked = true; c.glueck = R.luckAfter(c.glueck); save();
    let sec = host.luck(r, neu); if (S().own === "brett") sec = tray.has(r.id) ? tray.more(r.id, neu) : tray.add(r.id, neu); land(sec, () => note({ ...r, label: "Glück" }));
  }
  function panik() {
    const r = roll, c = ch(), d = [die("p"), die("p")], s = d[0].v + d[1].v, t = R.panik(s), pr = { id: R.uid(), name: r.name, label: "Panik", dice: d, fest: 0, minus: 0, sl: true, pan: true };
    host.clear(r.id); let sec = host.roll(pr); if (S().own === "brett") { tray.remove(r.id); sec = tray.add(pr.id, d); }
    land(sec, () => { r.pt = [s, t[2], t[3]]; if (c) { c.furcht = Math.max(0, c.furcht - 2); save(); } log.unshift({ n: r.name, l: `Panik ${s}`, t: t[2], c: "schl" }); });
  }
  const cl = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  root.addEventListener("click", (e) => {
    audio(); const s = e.target.closest("[data-set]");
    if (s) { const k = s.dataset.set; let v = s.dataset.v; if (v === "true" || v === "false") v = v === "true"; else if (k === "size" || k === "stay") v = +v; S()[k] = v; if (k === "role") { roll = null; wait = false; waitN++; clearTimeout(waitT); view = "wurf"; } save(); draw(); host.settings(k); if (tray) tray.restyle(); return; }
    const b = e.target.closest("[data-act]"); if (!b) { if (open) { open = false; draw(); } return; }
    const a = b.dataset.act, i = +b.dataset.i, k = b.dataset.k, d = +b.dataset.d, c = ch(); if (a !== "loesch") del = false; if (a !== "liste") open = false;
    if (view === "wurf" && host.vor && /^(sel|um|gruppe|g[wmf]|sl[wmfv]|vis)$/.test(a)) host.vor(); if (a === "bogen" && host.ruhe) host.ruhe(); // beim Tippen soll keine Ebene offen sein
    if (a === "sel") { const an = sel[k] === i; if (sel.gr && k !== "x") sel.a = sel.f = sel.m = -1; sel[k] = an ? -1 : i; }
    else if (a === "um") sel.um = i;
    else if (a === "gruppe") { sel.gr = !sel.gr; if (sel.gr) { if (sel.a >= 0) sel.f = sel.m = -1; else if (sel.f >= 0) sel.m = -1; } }
    else if (a === "gw") sel.gw = cl(sel.gw + d, 0, 24); else if (a === "gm") sel.gm = cl(sel.gm + d, 0, 6); else if (a === "gf") sel.gf = cl(sel.gf + d, 0, 6); else if (a === "sg") sel.sg = cl(sel.sg + d, 1, 9);
    else if (a === "feld") { c[k] = c[k] === i ? i - 1 : i; save(); } else if (a === "last") { c.last = !c.last; save(); }
    else if (a === "leeren") { sel = { ...freshSel(), sg: sel.sg }; } else if (a === "wurf") return werfen(); else if (a === "push") return push(); else if (a === "glueck") return glueck(); else if (a === "panik") return panik();
    else if (a === "opt") view = "opt"; else if (a === "tausch") { ablage[S().role] = { sel, roll, sl }; S().role = isSL() ? "sp" : "sl"; const z = ablage[S().role]; if (z) ({ sel, roll, sl } = z); else { sel = freshSel(); roll = null; } wait = false; waitN++; clearTimeout(waitT); save(); host.settings("role"); } else if (a === "bogen") { if (!c) st.chars.push(newChar()); view = "bogen"; } else if (a === "zurueck") view = "wurf"; else if (a === "tab") tab = b.dataset.i;
    else if (a === "liste") open = !open; else if (a === "wahl") { st.ci = i; sel = freshSel(); roll = null; save(); } else if (a === "neu") { st.chars.push(newChar()); st.ci = st.chars.length - 1; sel = freshSel(); roll = null; view = "bogen"; save(); }
    else if (a === "loesch") { if (!del) del = true; else { st.chars.splice(st.ci, 1); st.ci = 0; del = false; sel = freshSel(); roll = null; view = "wurf"; save(); } }
    else if (a === "art") { c.t = b.dataset.i; save(); } else if (a === "rang") { c[k][i].r = +b.dataset.r; save(); } else if (a === "raus") { c[k].splice(i, 1); sel = freshSel(); save(); } else if (a === "dazu") { c[k].push(k === "x" ? "" : { n: "", r: 1 }); save(); draw(); const inp = root.querySelectorAll(`[data-in="${k}"]`); inp[inp.length - 1].focus(); return; }
    else if (/^attr\d/.test(a)) { const n = +a.slice(4); c.a[n] = cl(c.a[n] + d, 1, 7); save(); } else if (/^wf\d/.test(a)) { const n = +a.slice(2); c.wf[n] = cl(c.wf[n] + d, 0, c.a[n]); save(); }
    else if (/^sl[wmf]$/.test(a)) { const q = a[2]; sl[q] = cl(sl[q] + d, 0, q === "w" ? 14 : 6); } else if (a === "slv") { const v = SLV[i]; sl.n = v[0]; sl.w = v[1]; sl.m = v[2]; sl.f = v[3]; } else if (a === "vis") sl.vis = b.dataset.i;
    else if (a === "probewurf") { const p = { id: "probe" + ++tick, name: "Probewurf", label: "", dice: ["w", "w", "m", "f", "g"].map(die), fest: 0, minus: 0, sl: true, hidden: true }; host.clear("probe" + (tick - 1)); if (S().own === "brett") { tray.groups.forEach((_, id) => tray.remove(id)); tray.add(p.id, p.dice); } else host.roll(p); return; }
    draw();
  });
  root.addEventListener("input", (e) => {
    const t = e.target, c = ch(), i = +t.dataset.i;
    if (t.dataset.in) { const v = t.value.replace(/[<>]/g, ""), k = t.dataset.in; if (k === "n") c.n = v; else if (k === "fac") c.fac[i] = v; else if (k === "x") c.x[i] = v; else c[k][i].n = v; save(); }
    else if (t.dataset.range) { S()[t.dataset.range] = +t.value; save(); setVolume(); }
    else if (t.dataset.dice) { S().dice[t.dataset.dice][t.dataset.p] = t.value; save(); if (t.dataset.p === "pat") draw(); }
  });
  draw(); return { draw, neu() { if (view === "wurf") draw(); }, remote(r) { if (!r.hidden) { note(r); if (view === "wurf") draw(); } }, get roll() { return roll; }, fit() { if (tray) tray.fit(); } };
}
