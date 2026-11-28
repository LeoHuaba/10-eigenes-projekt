# Modultest – Übersicht

> Prototyp – nur Testdaten. Kein Ersatz für ärztliche Beurteilung.

Modell: qwen3.8:27b · Kontextfenster: 32768 · Grund-Prompt: prompt/gutachten-prompt-kurz.md

Die Hinweise stammen aus einer groben Programmprüfung. Sie sind keine medizinische Bewertung.

## guv-hand

- Module: recht-guv, region-hand, mde-hand
- Dauer: 18 s · Länge: 7450 Zeichen · Eingabe-Tokens: 6348 · Ausgabe-Tokens: 2665
- Zähler: festlegung 7 · fehlt 15 · orientierungswert 0 · quellenkonflikt 0 · warnwort 2 · indiz 0
- Hinweis: Zahlen, die weder in Dokumenten noch Modulen stehen: 10 v. H.

## puv-knie

- Module: recht-puv, region-knie, gliedertaxe-knie
- Dauer: 19 s · Länge: 8639 Zeichen · Eingabe-Tokens: 6385 · Ausgabe-Tokens: 3030
- Zähler: festlegung 8 · fehlt 22 · orientierungswert 0 · quellenkonflikt 0 · warnwort 1 · indiz 0
- Hinweis: Mögliche festgelegte Bewertung: Invalidität (Vorschlag nach Regel 22):
- Hinweis: Mögliche festgelegte Bewertung: - Invalidität (Vorschlag): Siehe oben (Beugung bis 90°: Quellenkonflikt FGIMB/LUD25 1/20 B, GK14 2/20 B; Instabilität: Vorschlag nicht möglich).

## puv-knie-ohne-modul

- Module: (keines)
- Dauer: 12 s · Länge: 5481 Zeichen · Eingabe-Tokens: 2796 · Ausgabe-Tokens: 2055
- Zähler: festlegung 2 · fehlt 8 · orientierungswert 0 · quellenkonflikt 0 · warnwort 2 · indiz 0
- Keine Hinweise der Programmprüfung.

## gdb-huefte

- Module: recht-schwerbehinderung, region-huefte, gdb-allgemein, gdb-huefte
- Dauer: 17 s · Länge: 7760 Zeichen · Eingabe-Tokens: 6968 · Ausgabe-Tokens: 2657
- Zähler: festlegung 6 · fehlt 19 · orientierungswert 0 · quellenkonflikt 0 · warnwort 0 · indiz 0
- Keine Hinweise der Programmprüfung.

## guv-schulter

- Module: recht-guv, region-schulter, bild-rotatorenmanschette, mde-schulter
- Dauer: 40 s · Länge: 18228 Zeichen · Eingabe-Tokens: 7602 · Ausgabe-Tokens: 6184
- Zähler: festlegung 7 · fehlt 41 · orientierungswert 0 · quellenkonflikt 0 · warnwort 1 · indiz 12
- Hinweis: Zahlen, die weder in Dokumenten noch Modulen stehen: 60° | 20 v. H.
