# 10 · Eigenes Projekt

> Prototyp für den AKKI Hackathon 2026. Nur Testdaten, kein Medizinprodukt, kein Ersatz für ärztliche Beurteilung.

**Bereich:** [eintragen]

**Idee:** [In einem Satz: Was soll die App können?]

Dieses Repository ist eine leere Vorlage für ein eigenes Thema. Aufbau und Regeln entsprechen den Use Cases 01 bis 09. Die Platzhalter in eckigen Klammern füllt ihr in Block 2 des Spickzettels aus, am besten gemeinsam mit eurem Coding-Agenten.

## Warum
[Welches Problem aus dem klinischen Alltag löst ihr?]

## Was am Ende stehen soll
- [Funktion 1]
- [Funktion 2]
- [Funktion 3]

**Erfolgskriterium:** [Woran erkennt ihr am Ende, dass es funktioniert?]

## So startet ihr
1. Oben auf **Code → Download ZIP** klicken und entpacken.
2. Im entpackten Ordner ein Terminal öffnen und `claude` eingeben (bei Codex: `codex`).
3. `SPICKZETTEL.md` öffnen und mit Block 1 beginnen.
4. Zwischenstände hochladen: siehe `GITHUB_ANLEITUNG.md`.

## Gutachten-Assistent starten
1. Modell bereitstellen: Ollama auf diesem Rechner (`http://127.0.0.1:11434`) oder auf dem RunPod-Server über den SSH-Tunnel (`http://127.0.0.1:11435`). Adresse und Modell stehen in `.env` (`OLLAMA_URL`, `OLLAMA_MODEL`, `OLLAMA_NUM_CTX`).
2. Im Projektordner starten: `node --env-file=.env server.js` und `http://localhost:3000` öffnen.
3. Akten als `.md` hochladen, „Gutachten erstellen“ klicken. Nach dem Entwurf erscheint automatisch der **Prüfbericht**: Jede Zahl, jedes Datum, jeder ICD-Code und jeder Neutral-Null-Wert wird wörtlich in den Akten gesucht; fehlende Abschnitte und ausgefüllte Bewertungsfelder (MdE, Kausalität) werden gemeldet.

Systemprompt ist `gutachten-vorgabe.md` (wortgetreu). Die Zusatzregeln aus dem Framework (Teil A6) liegen in `prompt/zusatzregeln-a6.md` und sind aus (`ZUSATZREGELN_A6=nein`); ob sie gelten, entscheidet das Team.

## Testläufe
- Je Testfall ein Ordner in `daten/` mit den Akten als `.md` (z. B. `daten/fall-01/`). Blind-Fälle heißen `blind-…` und laufen nur mit `--blind`.
- `node --env-file=.env testlauf.js` – alle Fälle; `--wiederholungen 3` für die Stabilität; `--modell …` / `--url …` zum Modellvergleich; `--a6 ja` zum Vergleich mit Zusatzregeln.
- Ergebnis in `ergebnisse/lauf-DATUM/`: Entwürfe, Prüfberichte und `uebersicht.csv` (öffnet direkt in Excel). Die Spalte „bewertung“ füllt das Medizin-Team.

## Was in diesem Repo liegt
| Datei | Wofür |
|---|---|
| `SPICKZETTEL.md` | Umsetzungsplan für 8 Stunden, Block für Block, mit Platzhaltern für euer Thema |
| `CLAUDE.md`, `AGENTS.md` | Dieselben Regeln für den Coding-Agenten (Claude Code liest die erste, Codex die zweite Datei) |
| `GITHUB_ANLEITUNG.md` | Eure Arbeit auf GitHub bringen, ohne Git-Kenntnisse |
| `anleitung-orthopaedisches-gutachten.md` | Recherchierte Anleitung für ein KI-Modell: Aufbau eines orthopädisch-unfallchirurgischen Gutachtens |
| `server.js`, `public/index.html` | Gutachten-Assistent: Server und Oberfläche |
| `kern.js` | Gemeinsamer Kern: Prompt bauen, Modell aufrufen, Entwurf im Programm prüfen |
| `testlauf.js` | Alle Testfälle durchlaufen lassen, Kennzahlen nach `ergebnisse/` |
| `gutachten-vorgabe.md` | Systemprompt (Regeln und 13-Punkte-Gliederung) |
| `daten/` | Testfälle, je Fall ein Ordner (`fall-01/`: fiktive distale Radiusfraktur) |
| `daten/QUELLEN.md` | Vorlage zum Eintragen eurer Datenquellen, mit Tipps zur Suche |

## Stolpersteine
- Das Thema klein halten: Eine Funktion, die am Ende sicher läuft, ist mehr wert als drei halbe
- Nur öffentliche oder synthetische Daten verwenden, niemals echte Patientendaten
- Die medizinischen Vorgaben in Block 2 sind die eigentliche ärztliche Kernarbeit

## Für Erfahrene
- Technik und Modell frei wählen, die Regeln in `CLAUDE.md` gelten trotzdem
- Zwei Modelle auf denselben Testfällen vergleichen

## Gutachten-Assistent – Light-Version (Windows, LM Studio)
Stand 28.11.2026 im Ordner [`gutachten-assistent-light/`](gutachten-assistent-light/): Unterlagen als Text, aktuelle Untersuchung per Audio (Whisper), Körperregion/Rechtsgebiet, Fachliteratur, Word-Ausgabe. Technische Dokumentation: [`gutachten-assistent-light/DOKUMENTATION.md`](gutachten-assistent-light/DOKUMENTATION.md).

## Gutachten-Assistent – Vollversion (Windows, LM Studio oder Ollama/RunPod)
Stand 28.11.2026 im Ordner [`gutachten-assistent-voll/`](gutachten-assistent-voll/): zusätzlich PDF → Text (auch Scans), Ollama-Anbindung für RunPod, automatischer Prüfbericht. Dokumentation: [`gutachten-assistent-voll/DOKUMENTATION.md`](gutachten-assistent-voll/DOKUMENTATION.md).
