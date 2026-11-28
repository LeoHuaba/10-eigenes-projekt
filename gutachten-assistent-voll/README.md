# Gutachten-Assistent (lokal) – Vollversion

**Stand 28.11.2026 (Vollversion: PDF, Ollama/RunPod, Prüfbericht).** Wie alles funktioniert: [`DOKUMENTATION.md`](DOKUMENTATION.md). Bedienung: [`ANLEITUNG.md`](ANLEITUNG.md).

> Prototyp für den AKKI Hackathon 2026. Nur Testdaten, kein Medizinprodukt, kein Ersatz für ärztliche Beurteilung.

**Bereich:** Unfallchirurgie / Orthopädie – private und gesetzliche Unfallbegutachtung

**Idee:** Ein lokal laufender Assistent, der aus Befunden, Arztbriefen, OP-Berichten und dem Arzt-Patienten-Gespräch einen strukturierten Gutachten-Entwurf erstellt, den die Ärztin oder der Arzt anschließend prüft und überarbeitet.

## Warum
Für ein unfallchirurgisches Gutachten müssen viele Unterlagen gelesen, chronologisch geordnet und mit der eigenen Untersuchung und Anamnese zusammengeführt werden. Das kostet viel Zeit, ist fehleranfällig und hat mit der eigentlichen ärztlichen Beurteilung wenig zu tun. Der Assistent übernimmt das Sammeln und Ordnen. Die Bewertung bleibt beim Menschen.

Weil es um Gesundheitsdaten geht, läuft alles **lokal**: Das Sprachmodell und die Spracherkennung laufen auf dem eigenen Rechner. Es verlassen keine Daten den Rechner.

## Technik für den Anfang
| Baustein | Was wir verwenden |
|---|---|
| Modell-Server | LM Studio / Bionic, lokal unter `http://localhost:1235/v1` (OpenAI-kompatible API, kein Schlüssel nötig) |
| Sprachmodell | `qwen/qwen3.5-9b` (Kontextlänge mind. 32.768, empfohlen 65.536). `qwen/qwen3.8-27b` ist auf diesem PC etwa zehnmal langsamer. |
| Spracherkennung | Whisper `large-v3-turbo` über faster-whisper, eigener kleiner Server `werkzeuge/whisperx_server.py` (LM Studio nimmt kein Audio an) |
| App | Lokale Website (Node.js ab Version 20): `server.js`, `word.js`, `public/index.html`, keine zusätzlichen Pakete |
| Ausgabe | Word-Dokument (.docx), zusätzlich Markdown |
| Fachliteratur | „Die Ärztliche Begutachtung“ (9. Aufl.) lokal durchsuchbar mit `text-embedding-nomic-embed-text-v1.5`; passende Buchstellen gehen mit Seitenangabe an das Modell |

## Aufgaben für heute
1. **Unterlagen strukturieren:** Markdown-Dateien (Befunde, Arztbriefe, OP-Berichte) einlesen und die Informationen unfallchirurgisch ordnen: Unfallereignis, Erstbefund, Diagnosen mit ICD-Code, Behandlungsverlauf, Operationen, Bewegungsmaße, Arbeitsunfähigkeit, Vorschäden. Jede Angabe mit Quelle, z. B. „(Dok. 2)“.
2. **Gespräch auswerten:** Das Arzt-Patienten-Gespräch mit Whisper transkribieren und die Informationen strukturieren: aktuelle Beschwerden, Angaben zum Unfallhergang, Vorerkrankungen, Beruf und Alltag. Angaben des Patienten werden klar als subjektiv gekennzeichnet.
3. **Grundlagen der Begutachtung nutzen:** Die Datei `grundlagen/anleitung-orthopaedisches-gutachten.md` ist die Standard-Anweisung an das Modell: Rolle, Grundregeln, Rechtsgebiete, verbindliche Gliederung, Kausalitätsprüfung, Marker und Qualitäts-Checkliste. Sie wird wortgetreu übernommen und nicht vom Modell ergänzt.
4. **Gutachten-Entwurf erstellen:** Aus 1 bis 3 entsteht ein Entwurf mit allen relevanten Informationen zur Überarbeitung durch den Arzt. Der Entwurf lässt sich in der App bearbeiten und als `.md` herunterladen.

## Was am Ende stehen soll
- Befund-Dateien hineinziehen → strukturierte Übersicht mit Quellenangaben
- Gesprächsaufnahme hochladen → Transkript und strukturierte Anamnese
- Ein Klick → Gutachten-Entwurf, der beides zusammenführt, Lücken und Widersprüche markiert und bearbeitet werden kann

**Erfolgskriterium:** Bei den Testfällen stimmen alle übernommenen Angaben (Daten, Diagnosen, Bewegungsmaße) mit den Quelldokumenten überein, jede Angabe hat eine Quelle, und fehlende Angaben sind als `[FEHLT: …]` markiert statt erfunden.

## Grenzen (gelten immer)
- Zu MdE, GdB, Invalidität bzw. Leistungsvermögen macht der Assistent nur einen **begründeten Vorschlag**. Konkrete Werte stammen nur aus bereitgestellten Referenztabellen, sonst steht dort `[TABELLENWERT PRÜFEN]`. Die Entscheidung trifft immer die Ärztin oder der Arzt.
- Nur Angaben aus den Unterlagen und dem Gespräch, nichts wird ergänzt oder erfunden.
- Jeder Entwurf muss vollständig ärztlich geprüft werden.
- Im Repository liegen nur erfundene Testdaten. Echte, anonymisierte Unterlagen bleiben lokal in `daten/privat/` und werden nie hochgeladen.
- Das Fachbuch in `referenz/` ist urheberrechtlich geschützt und wird nie hochgeladen.
- Für Gesprächsaufnahmen braucht es eine eigene, ausdrückliche Einwilligung. Für den Prototyp nutzen wir nachgespielte Gespräche.

## So startet ihr (Windows)
1. Node.js (LTS) von nodejs.org installieren.
2. In LM Studio/Bionic den Server starten und `qwen/qwen3.5-9b` laden, Kontextlänge 65.536.
3. `.env` aus `.env.example` anlegen (Werte passen meist schon).
4. Spracherkennung (einmalig einrichten, siehe `ANLEITUNG.md` Abschnitt 1b), dann in einem cmd-Fenster im Projektordner:
   `%USERPROFILE%\whisperx-env\Scripts\python.exe werkzeuge\whisperx_server.py`
5. In einem zweiten cmd-Fenster im Projektordner: `node --env-file=.env server.js`
6. Im Browser `http://localhost:3000` öffnen.

Ausführliche Anleitung: `ANLEITUNG.md`.

## Aufbau
| Datei / Ordner | Wofür |
|---|---|
| `server.js` | Server: liefert die Seite aus, schickt Audio an die Spracherkennung und Texte an das Sprachmodell |
| `untersuchung.js` | Regeln für die aktuelle Untersuchung (Datum, Dokumentname) |
| `werkzeuge/whisperx_server.py` | Lokale Spracherkennung (faster-whisper) |
| `tests/` | Automatische Tests |
| `DOKUMENTATION.md` | Technische Dokumentation der Light-Version |
| `word.js` | Wandelt den Entwurf in ein Word-Dokument um |
| `referenz.js` | Durchsucht die Fachliteratur (lokales Embedding-Modell) |
| `literatur/regionen/` | Regionsmodule aus dem Framework, wortgetreu, je Region Messregeln und Orientierungswerte |
| `referenz/` | Fachbuch als Text mit Kapitel und Seite. **Urheberrechtlich geschützt, nur lokal, steht in `.gitignore`** |
| `public/index.html` | Bedienoberfläche im Browser |
| `grundlagen/anleitung-orthopaedisches-gutachten.md` | Vorgabe „Grundlagen der Begutachtung“ (Standard, mit begründetem Bewertungsvorschlag) |
| `grundlagen/gutachten-nach-aktenlage.md` | Vorgabe „Gutachten nach Aktenlage“ von Max (Fließtext, ohne Bewertung) |
| `daten/beispiel-befunde/` | Testfall 1 (erfunden): distale Radiusfraktur, 2 Dokumente |
| `daten/beispiel-befunde-spg/` | Testfall 2 (erfunden): Sprunggelenksfraktur, 3 Dokumente, mit eingebautem Widerspruch |
| `testlauf.js` | Testlauf eines Testfall-Ordners ohne Oberfläche, Ergebnis in `ergebnisse/` |
| `ANLEITUNG-FUER-CLAUDE.md` | Auftrag an den Coding-Agenten: einrichten, testen, Modelle vergleichen |
| `daten/privat/` | Nur lokal: echte, anonymisierte Unterlagen. Steht in `.gitignore` |
| `.env` / `.env.example` | Einstellungen (Adresse und Name des Modells). `.env` nie hochladen |

## Stand
- [x] Lokale Website: Befunde (.md/.txt) und Audiodateien hochladen, Entwurf erstellen, bearbeiten
- [x] Ausgabe als Word-Dokument (.docx), Blocksatz, Tabellen, Fußzeile mit Seitenzahl
- [x] Vorgabe auf der Seite wählbar (Grundlagen der Begutachtung / Gutachten nach Aktenlage)
- [x] Zusammengeführt mit Max' Mac-Stand (Fließtext-Vorgabe, Testfall Sprunggelenk, Kopieren-Knopf)
- [ ] Aufgabe 1: strukturierte unfallchirurgische Übersicht als eigener Schritt
- [x] Aufgabe 2: Audiomodul „Aktuelle Untersuchung“: Aufnahme → Transkript → Strukturieren → ärztlich prüfen → Übernehmen; Rückfall „Transkript einfügen“
- [x] Audiomodul mit echter Aufnahme getestet (Whisper statt Voxtral, da LM Studio kein Audio annimmt)
- [ ] Strukturier-Anweisung (`grundlagen/hilfen/…`) ärztlich prüfen und freigeben
- [x] Aufgabe 3: Grundlagen der Begutachtung eingebunden (`grundlagen/anleitung-orthopaedisches-gutachten.md`)
- [x] Umstellung auf Qwen 3.5 9B (27B auf diesem PC zu langsam: ca. 3 statt 31 Token/s)
- [x] Anzeige „Modell überlegt …“ und verständliche Meldungen bei zu kleiner Kontextlänge
- [x] Fachliteratur „Die Ärztliche Begutachtung“ als durchsuchbare Referenz eingebunden
- [x] Auswahl Körperregion und Rechtsgebiet: nur die passenden Module aus dem Framework werden geladen
- [ ] Test mit Qwen 3.5 9B auf beiden Testfällen und mit den anonymisierten Unterlagen
- [ ] Prüfen, ob die gefundenen Buchstellen fachlich passen
- [ ] Optional: Vergleich mit Qwen 3.8 27B (siehe `ANLEITUNG-FUER-CLAUDE.md`)
- [x] Aufgabe 4: Gutachten-Entwurf aus Unterlagen und Untersuchung (Test 28.11.2026)
- [ ] Vollversion: PDF → Text, Strukturieren ohne Nachdenken, Zusammenführung mit Max' Version, Test auf RunPod

## Offene Punkte
- Sprechertrennung (Arzt / Patient): pyannote wird von der Windows-App-Steuerung blockiert
- Strukturier-Anweisung ärztlich freigeben
- Prüfen, ob die gefundenen Buchstellen fachlich passen
