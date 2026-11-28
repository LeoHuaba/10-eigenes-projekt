# Spickzettel Eigenes Projekt · 8 Stunden

Acht Blöcke. Jeden Prompt in den Coding-Agenten kopieren, die Platzhalter in eckigen Klammern ersetzen, das Ergebnis prüfen, dann weiter. Wer schneller ist, baut frei, die „Fertig, wenn“-Punkte gelten trotzdem.

| Block | Zeit | Thema |
|---|---|---|
| 1 | 30 Min. | Setup |
| 2 | 60 Min. | Thema schärfen und medizinische Vorgaben |
| 3 | 45 Min. | Grundgerüst mit Eingabe und Anzeige |
| 4 | 60 Min. | KI-Anbindung |
| 5 | 60 Min. | Strukturierte Ausgabe |
| 6 | 75 Min. | Testen und Prompt verbessern |
| 7 | 45 Min. | Robustheit |
| 8 | 60 Min. | Ergebnis, Demo, Pitch |

Bleiben 45 Minuten Puffer.

## Block 1 · Setup
Schlüssel eintragen: `.env.example` zu `.env` kopieren und den ausgehändigten Schlüssel eintragen (im Texteditor, nicht über den Agenten).
```
Lies README.md und CLAUDE.md. Prüfe, ob Node.js ab Version 20 installiert ist, und lege die leeren Ordner prompt und ergebnisse an. Sag mir in drei Sätzen, was als Nächstes kommt.
```
**Fertig, wenn:** Node passt und `.env` existiert.

## Block 2 · Thema schärfen und medizinische Vorgaben
Zuerst das Thema auf einen Prototyp für einen Tag eingrenzen:
```
Wir wollen in diesem Hackathon einen Prototyp zu folgendem Thema bauen: [Thema in zwei bis drei Sätzen]. Hilf uns, es auf eine einzige Funktion einzugrenzen, die in sechs Stunden mit Node.js und der Anthropic-API sicher läuft. Stelle mir dazu höchstens fünf Fragen. Trage danach Idee, Bereich, die drei wichtigsten Funktionen und ein messbares Erfolgskriterium in README.md ein und ersetze dort die Platzhalter.
```
Dann legt das Medizin-Team in `spec.md` fest (ohne Code):
- Was die App ausgeben darf und in welcher Form
- Wann sie warnt und wann sie „nicht beurteilbar“ sagt
- Was sie nie tut, z. B. Diagnosen stellen oder Medikamente und Dosierungen nennen
- Jede fachliche Vorgabe mit Quelle oder als „offen“ markiert

**Fertig, wenn:** die README ausgefüllt und `spec.md` von zwei Personen gegengelesen ist.

## Block 3 · Grundgerüst mit Eingabe und Anzeige
```
Baue die Grundversion: server.js und public/index.html. Die Seite hat eine Eingabe für [Text / Foto / Formular / Tonaufnahme] und einen Bereich für das Ergebnis, mobil zuerst, Buttons mindestens 60 Pixel hoch. Der Hinweis aus CLAUDE.md ist immer sichtbar. Zeige beim Start die Adresse für den Laptop und für Handys im selben WLAN. Starte den Server und prüfe, dass die Seite erreichbar ist.
```
**Fertig, wenn:** die Seite auf Laptop und Handy läuft (noch ohne KI).

## Block 4 · KI-Anbindung
```
Binde die KI an: neuer Endpunkt POST /api/auswerten, der die Eingabe an die Anthropic Messages API schickt. Den System-Prompt liest der Server bei jeder Anfrage frisch aus prompt/system.md. Übernimm die Vorgaben aus spec.md WORTGETREU in diese Datei. Schlüssel und Modell kommen nur aus .env. Zeige die Antwort zunächst als Rohtext. Fehler erscheinen als kurze deutsche Meldung ohne technische Details.
```
**Fertig, wenn:** eine Testeingabe eine Antwort liefert und der Schlüssel nirgends in `public/` steht.

## Block 5 · Strukturierte Ausgabe
```
Stelle die Ausgabe auf JSON um mit den Feldern [Felder aus spec.md, z. B. beurteilbar, ergebnis, begruendung, unsicherheiten, hinweis]. Zeige das Ergebnis übersichtlich an, das Wichtigste oben und ohne Scrollen sichtbar. Bei ungültiger Antwort einmal automatisch wiederholen. Mit ?demo=1 zeigt die Seite drei feste Beispielergebnisse ohne Netz.
```
**Fertig, wenn:** das Ergebnis lesbar dargestellt wird und der Demo-Modus läuft.

## Block 6 · Testen und Prompt verbessern
1. Testdaten in `daten/` ablegen und in `daten/QUELLEN.md` eintragen. Zwei bis drei Fälle als Blind-Fälle beiseitelegen.
2. Testlauf bauen lassen:
```
Baue testlauf.js: schickt alle Testfälle aus daten/ durch dieselbe Auswertung wie die App und schreibt eine CSV nach ergebnisse/ mit Datei, KI-Ergebnis und einer leeren Spalte Bewertung. Die Blind-Fälle laufen nur mit dem Zusatz --blind mit. Bewerte nichts selbst.
```
3. Pro Durchlauf nur **eine** Änderung am Prompt, dann erneut testen. Verschlechterungen zurücknehmen.

**Fertig, wenn:** drei Testläufe dokumentiert sind.

## Block 7 · Robustheit
```
Mache die App robuster, ohne prompt/system.md oder spec.md zu ändern: verständliche Meldungen bei ungültiger Eingabe, fehlendem Netz und Zeitüberschreitung, jeweils mit Button „Erneut versuchen“. Ladeanzeige mit Sekunden, kein Doppelklick während der Auswertung. Die Seite darf nie leer oder hängend bleiben.
```
**Fertig, wenn:** nie eine leere Seite erscheint.

## Block 8 · Ergebnis, Demo, Pitch
- Blind-Fälle **einmal** laufen lassen, Ergebnis nicht nachbessern
- `ergebnis.md`: Aufbau, Testfälle, Ergebnisse, Limitationen
- Demo zweimal durchspielen, `?demo=1` und Screenshots als Backup
- Pitch: Problem, Live-Demo, wie getestet, nächste Schritte

Nur Aussagen wie „bei 3 Blindfällen …“, nie „erkennt zuverlässig“.
