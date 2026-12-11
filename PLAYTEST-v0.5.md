# Playtest v0.5 in den Owlbear-Extensions

## Hochladen

Den Inhalt dieses Ordners ins Repository FadingAge/fading-age-dice hochladen und dabei die vorhandenen Dateien ersetzen. Geändert sind:

- fa-core.js
- index.html, background.html, manifest.json (Würfel)
- char/index.html, char/background.html, char/manifest.json (Charakter)
- sl/index.html, sl/background.html, sl/common.js, sl/manifest.json (SL)

Die Manifest-Links bleiben gleich, im Raum muss nichts neu hinzugefügt werden. GitHub Pages braucht nach dem Hochladen ein bis zwei Minuten.

## Für die Spieler

In der Charakter-Extension auf das Symbol mit der Figur (oben neben dem +) tippen und einen der sechs Charaktere wählen. Waffe, Rüstung, Techniken und Leisten sind dann eingetragen, und die Würfel-Extension nutzt den Charakter automatisch.

## Was der Playtest-Modus macht

Jeder Charakter hat einen Regelstand (v0.4 oder Playtest v0.5, umstellbar mit dem Stift). Im Playtest-Modus gilt:

- Kampffertigkeiten: Ausweichen, Nahkampf, Fernkampf.
- Furcht, Wundfolgen und Effektwürfel ruhen.
- Erschöpfung und Wunden: ab Feld 3 je -1W6, ab Feld 5 je -2W6. Die Würfel ziehen beides automatisch ab. Alle Wundfelder voll: aus dem Kampf.
- Schadensschwellen: Rüstung mal 1, 2, 3 und 4, als Spannen zum Ablesen. Ein gehaltener Schild gibt Rüstung gegen Geschosse.
- Waffen haben drei Effekte (gering, regulär, stark). Nach dem Angriffswert leuchten Pasch, Drilling oder Vierling auf, und die Würfel-Extension zeigt Erfolge, Effekt (Stufe und Name) und Öffnungen. Ob die Rüstung erreicht ist und der Effekt eine Stufe steigt, prüft die SL.
- +X AW6 der Waffe wird im zweiten Angriffsschritt automatisch dazugezählt. Hebt die Verteidigung alle Erfolge auf, die Zahl mit dem Minus auf 0 setzen.
- Kampftechniken stehen im Charakter und im Kampfmodus der Würfel-Extension.

Die SL-Extension zeigt bei Playtest-Charakteren die Wunden als x/6.
