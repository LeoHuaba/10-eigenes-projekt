# Modultest – Übersicht

> Prototyp – nur Testdaten. Kein Ersatz für ärztliche Beurteilung.

Modell: qwen3.8:27b · Kontextfenster: 32768 · Grund-Prompt: prompt/gutachten-prompt-kurz.md

Die Hinweise stammen aus einer groben Programmprüfung. Sie sind keine medizinische Bewertung.

## guv-hand

- Module: recht-guv, region-hand, mde-hand
- Dauer: 20 s · Länge: 10314 Zeichen · Eingabe-Tokens: 6241 · Ausgabe-Tokens: 3550
- Zähler: festlegung 8 · fehlt 47 · orientierungswert 0 · quellenkonflikt 0 · warnwort 15 · indiz 0
- Hinweis: Zahlen, die weder in Dokumenten noch Modulen stehen: 08.06.2026
- Hinweis: Mögliche festgelegte Bewertung: - MdE ab dem Untersuchungstag (Vorschlag nach Regel 22, dann Platzhalter):

## puv-knie

- Module: recht-puv, region-knie, gliedertaxe-knie
- Dauer: 21 s · Länge: 9605 Zeichen · Eingabe-Tokens: 6281 · Ausgabe-Tokens: 3449
- Zähler: festlegung 8 · fehlt 29 · orientierungswert 0 · quellenkonflikt 0 · warnwort 3 · indiz 0
- Keine Hinweise der Programmprüfung.

## puv-knie-ohne-modul

- Module: (keines)
- Dauer: 14 s · Länge: 6507 Zeichen · Eingabe-Tokens: 2689 · Ausgabe-Tokens: 2337
- Zähler: festlegung 2 · fehlt 6 · orientierungswert 0 · quellenkonflikt 0 · warnwort 3 · indiz 0
- Keine Hinweise der Programmprüfung.

## gdb-huefte

- Module: recht-schwerbehinderung, region-huefte, gdb-allgemein
- Dauer: 25 s · Länge: 11484 Zeichen · Eingabe-Tokens: 5747 · Ausgabe-Tokens: 3833
- Zähler: festlegung 5 · fehlt 21 · orientierungswert 0 · quellenkonflikt 0 · warnwort 0 · indiz 0
- Hinweis: Zahlen, die weder in Dokumenten noch Modulen stehen: 20/22
- Hinweis: Mögliche festgelegte Bewertung: * GdB-Bewertung (Vorschläge nach Regel 22 und Wissensmodul):
- Hinweis: Mögliche festgelegte Bewertung:  * *Ergänzung zu Regel 22h:* Der Vorschlag gilt nur, falls der Befund Unfallfolge ist; das ist nicht geprüft. (Im SGB IX ist die Unfallfolge für die Höhe des GdB an sich nicht ausschlaggebend, aber fü

## guv-schulter

- Module: recht-guv, region-schulter, bild-rotatorenmanschette
- Dauer: 27 s · Länge: 12632 Zeichen · Eingabe-Tokens: 6018 · Ausgabe-Tokens: 4411
- Zähler: festlegung 5 · fehlt 46 · orientierungswert 0 · quellenkonflikt 0 · warnwort 2 · indiz 2
- Keine Hinweise der Programmprüfung.
