# Fading Age Würfel v0.5 (Owlbear)

Quelltext zu den fertigen Dateien im Ordner darüber. Die alten Extensions (Hauptordner, char, held, sl) sind davon unabhängig.

Bauen: `npm install`, `sounds.json` aus `v05/` nach `src/` kopieren, dann `node build-obr.mjs ..`. Bei jeder Änderung die Nummer in `version.json` erhöhen.

- `src/rules.js` Regeln der Probe (Test: `rules.test.mjs`)
- `src/panel.js` Würfelfenster, `src/tisch.js` und `src/stage.js` Würfel auf dem Tisch
- `src/netz.js`, `fenster.js`, `tischseite.js`, `hintergrund.js` Verbindung zu Owlbear
- `test-obr.mjs` mit `h/owl.html` stellt Owlbear mit drei Teilnehmern nach
