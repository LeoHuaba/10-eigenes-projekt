# Gutachten-Assistent Unfallchirurgie / Orthopädie

> Prototyp für den AKKI Hackathon 2026. Nur Testdaten, kein Medizinprodukt, kein Ersatz für ärztliche Beurteilung.

**Was wir gebaut haben, in welcher Reihenfolge und mit welchen Ergebnissen:** [`PROJEKTDOKUMENTATION.md`](PROJEKTDOKUMENTATION.md) (mit Chronologie).

**Bereich:** Unfallchirurgie / Orthopädie – private und gesetzliche Unfallbegutachtung

**Idee:** Ein Assistent, der aus Befunden, Arztbriefen, OP-Berichten und dem Arzt-Patienten-Gespräch einen strukturierten Gutachten-Entwurf erstellt, den die Ärztin oder der Arzt anschließend prüft und überarbeitet.

Dieses Repository ist aus der Hackathon-Vorlage „10 · Eigenes Projekt“ entstanden. Aufbau und Regeln entsprechen den Use Cases 01 bis 09.

## Warum
Für ein unfallchirurgisches Gutachten müssen viele Unterlagen gelesen, chronologisch geordnet und mit der eigenen Untersuchung und Anamnese zusammengeführt werden. Das kostet viel Zeit, ist fehleranfällig und hat mit der eigentlichen ärztlichen Beurteilung wenig zu tun. Der Assistent übernimmt das Sammeln und Ordnen. Die Bewertung bleibt beim Menschen.

## Was am Ende stehen soll
- Befund-Dateien hineinziehen → strukturierte Übersicht mit Quellenangaben
- Gesprächsaufnahme hochladen → Transkript und strukturierte Anamnese
- Ein Klick → Gutachten-Entwurf, der beides zusammenführt, Lücken und Widersprüche markiert und bearbeitet werden kann

**Erfolgskriterium:** Bei den Testfällen stimmen alle übernommenen Angaben (Daten, Diagnosen, Bewegungsmaße) mit den Quelldokumenten überein, jede Angabe hat eine Quelle, und fehlende Angaben sind als `[FEHLT: …]` markiert statt erfunden.

## Drei Versionen
| Version | Ordner | Für |
|---|---|---|
| Hauptversion | dieser Ordner (`server.js`, `kern.js`, `public/`) | Mac; Modell über Ollama lokal oder auf RunPod, Diktat mit Whisper, Prüfbericht |
| Light-Version | [`gutachten-assistent-light/`](gutachten-assistent-light/) | Windows-PC mit LM Studio |
| Vollversion | [`gutachten-assistent-voll/`](gutachten-assistent-voll/) | Windows-PC mit LM Studio oder Ollama/RunPod, PDF-Akten, Prüfbericht, Word |

## Mit dem Coding-Agenten weiterarbeiten
1. Oben auf **Code → Download ZIP** klicken und entpacken.
2. Im entpackten Ordner ein Terminal öffnen und `claude` eingeben (bei Codex: `codex`).
3. `SPICKZETTEL.md` öffnen und mit Block 1 beginnen.
4. Zwischenstände hochladen: siehe `GITHUB_ANLEITUNG.md`.

## Gutachten-Assistent starten
1. Modell bereitstellen: Ollama auf diesem Rechner (`http://127.0.0.1:11434`) oder auf dem RunPod-Server über den SSH-Tunnel (`http://127.0.0.1:11435`). Adresse und Modell stehen in `.env` (`OLLAMA_URL`, `OLLAMA_MODEL`, `OLLAMA_NUM_CTX`).
2. Im Projektordner starten: `node --env-file=.env server.js` und `http://localhost:3000` öffnen.
3. Akten als `.md` hochladen (optional die Untersuchung diktieren: Whisper über `WHISPER_URL`, Umschrift vor der Übernahme prüfen), „Gutachten erstellen“ klicken. Nach dem Entwurf erscheint automatisch der **Prüfbericht**: Jede Zahl, jedes Datum, jeder ICD-Code und jeder Neutral-Null-Wert wird wörtlich in den Akten gesucht; fehlende Abschnitte und ausgefüllte Bewertungsfelder (MdE, Kausalität) werden gemeldet.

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
| `daten/fall-02-humerus-luxationsfraktur/` | fiktive BG-Akte über 2 Jahre (33 Dokumente, PDF mit 55 Seiten) für ein Zusammenhangsgutachten |
| `beispiel-gutachten-entwurf-fiktiv.md` | Beispiel-Entwurf zu Fall 01 |
| `prompt/` | Kurz-Prompt, Zusatzregeln A6, 65 Wissensmodule (Recht, Regionen, Verletzungsbilder, MdE, Gliedertaxe, GdB), Modultest |
| `reports/`, `research_notes/` | Framework „Gutachten-Agent“ mit Quellen und Lehrbuchabgleich, Recherche-Notizen |
| `ergebnisse/` | alle Testläufe mit Entwürfen, Prüfberichten und Auswertungen |
| `runpod/` | Startskripte für Ollama und Whisper auf dem gemieteten RunPod-Server |
| `werkzeuge/akte-als-pdf.js` | baut aus Markdown-Dokumenten eine PDF-Akte |
| `lokaler-chat/` | einfache Chatseite für ein Ollama-Modell |
| `gutachten-assistent-light/`, `gutachten-assistent-voll/` | Light- und Vollversion mit eigener Dokumentation |
| `PROJEKTDOKUMENTATION.md` | Gesamtdokumentation mit Chronologie, Ergebnissen, Entscheidungen und offenen Punkten |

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
