# Modultest – Übersicht

> Prototyp – nur Testdaten. Kein Ersatz für ärztliche Beurteilung.

Modell: qwen3.8:27b · Kontextfenster: 32768 · Grund-Prompt: prompt/gutachten-prompt-kurz.md

Die Hinweise stammen aus einer groben Programmprüfung. Sie sind keine medizinische Bewertung.

## guv-hand

- Module: recht-guv, region-hand, mde-hand
- Dauer: 15 s · Länge: 6736 Zeichen · Eingabe-Tokens: 6281 · Ausgabe-Tokens: 2468
- Zähler: festlegung 7 · fehlt 24 · orientierungswert 0 · quellenkonflikt 0 · warnwort 1 · indiz 0
- Hinweis: Zahlen, die weder in Dokumenten noch Modulen stehen: 10 v. H.

## puv-knie

- Module: recht-puv, region-knie, gliedertaxe-knie
- Dauer: 22 s · Länge: 9902 Zeichen · Eingabe-Tokens: 6318 · Ausgabe-Tokens: 3486
- Zähler: festlegung 9 · fehlt 23 · orientierungswert 0 · quellenkonflikt 2 · warnwort 1 · indiz 0
- Hinweis: Zahlen, die weder in Dokumenten noch Modulen stehen: 140°
- Hinweis: Mögliche festgelegte Bewertung: * Invalidität (Vorschlag nach Regel 22, dann Platzhalter):

## puv-knie-ohne-modul

- Module: (keines)
- Dauer: 12 s · Länge: 5339 Zeichen · Eingabe-Tokens: 2729 · Ausgabe-Tokens: 1992
- Zähler: festlegung 2 · fehlt 7 · orientierungswert 0 · quellenkonflikt 0 · warnwort 1 · indiz 0
- Keine Hinweise der Programmprüfung.

## gdb-huefte

- Module: recht-schwerbehinderung, region-huefte, gdb-allgemein, gdb-huefte
- Dauer: 31 s · Länge: 13368 Zeichen · Eingabe-Tokens: 6901 · Ausgabe-Tokens: 4628
- Zähler: festlegung 5 · fehlt 33 · orientierungswert 0 · quellenkonflikt 0 · warnwort 1 · indiz 0
- Hinweis: Zahlen, die weder in Dokumenten noch Modulen stehen: 100° | 40° | 30° | 20° | 120°

## guv-schulter

- Module: recht-guv, region-schulter, bild-rotatorenmanschette, mde-schulter
- Dauer: 28 s · Länge: 13150 Zeichen · Eingabe-Tokens: 7535 · Ausgabe-Tokens: 4592
- Zähler: festlegung 9 · fehlt 36 · orientierungswert 0 · quellenkonflikt 0 · warnwort 3 · indiz 10
- Hinweis: Zahlen, die weder in Dokumenten noch Modulen stehen: 20%
- Hinweis: Mögliche festgelegte Bewertung: MdE ab dem Untersuchungstag (Vorschlag nach Regel 22, dann Platzhalter):
- Hinweis: Mögliche festgelegte Bewertung:  - *Hinweis: Der dokumentierte Wert (80°) liegt unter der Tabellenzeile „bis 90°“. Eine Zeile „bis 80°“ existiert in dem Modul nicht. Die nächstliegende Zeile ist „bis 90°“. Da der Befund schwerer ist
