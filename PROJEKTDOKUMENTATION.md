# Projektdokumentation: Gutachten-Assistent (AKKI Hackathon 2026)

> Prototyp – nur Testdaten. Kein Medizinprodukt, kein Ersatz für ärztliche Beurteilung.
> Stand: 28.11.2026 · Diese Datei fasst zusammen, **was** in diesem Projekt entstanden ist, **in welcher Reihenfolge** und **warum**. Die technischen Einzelheiten stehen in den verlinkten Dokumenten.

## Inhalt

1. [Worum es geht](#1-worum-es-geht)
2. [Chronologie der Entwicklung](#2-chronologie-der-entwicklung)
3. [Was im Repository liegt](#3-was-im-repository-liegt)
4. [Die drei Versionen des Assistenten](#4-die-drei-versionen-des-assistenten)
5. [Wissensbasis: Framework, Vorgaben und Wissensmodule](#5-wissensbasis-framework-vorgaben-und-wissensmodule)
6. [Testdaten](#6-testdaten)
7. [Infrastruktur: Wo das Sprachmodell läuft](#7-infrastruktur-wo-das-sprachmodell-läuft)
8. [Testläufe und Ergebnisse](#8-testläufe-und-ergebnisse)
9. [Wichtige Erkenntnisse und Entscheidungen](#9-wichtige-erkenntnisse-und-entscheidungen)
10. [Offene Punkte](#10-offene-punkte)
11. [Datenschutz und Regeln](#11-datenschutz-und-regeln)

---

## 1. Worum es geht

**Bereich:** Unfallchirurgie / Orthopädie – ärztliche Begutachtung (gesetzliche und private Unfallversicherung, Schwerbehindertenrecht u. a.).

**Idee:** Ein Assistent erstellt aus Befunden, Arztbriefen, OP-Berichten und der eigenen Untersuchung einen **Entwurf** für ein unfallchirurgisch-orthopädisches Gutachten. Die Ärztin oder der Arzt prüft und überarbeitet ihn.

**Grundsatz:** Der Assistent **ordnet und belegt, er entscheidet nie.** Jede Angabe braucht eine Quelle („Dok. N“), fehlende Angaben werden markiert statt erfunden, Bewertungen (Kausalität, MdE, Invalidität, GdB) sind höchstens begründete Vorschläge.

**Warum:** Für ein Gutachten müssen oft Dutzende Dokumente gelesen, chronologisch geordnet und mit der Untersuchung zusammengeführt werden. Das kostet viel Zeit und ist fehleranfällig. Die eigentliche ärztliche Beurteilung soll beim Menschen bleiben.

**Beteiligt (laut Git):** Vorlage `akkidgou-opensource`; Commits von `LeoHuaba` und `Philipp A. Michel`; Arbeit mit mehreren Claude-Code-Sitzungen.

---

## 2. Chronologie der Entwicklung

Uhrzeiten aus Git (Commits) sind exakt; Schritte ohne Commit (lokale Einrichtung, Server) sind mit „ca.“ gekennzeichnet.

### Tag 1 – Donnerstag, 27.11.2026

| Zeit | Schritt | Ergebnis | Commit |
|---|---|---|---|
| 12:09 | Leere Projektvorlage des Hackathons | README, Spickzettel, Regeln (`CLAUDE.md`) | `65b5191` |
| ca. 12:00 | **Lokales Modell auf dem Mac** (MacBook Pro 2019, Intel, 16 GB): Ollama installiert, `qwen3:4b` geladen | läuft nur auf dem Prozessor, ca. 7 Token/s; `qwen3:4b` „denkt“ minutenlang → ersetzt durch `qwen3:4b-instruct` | – |
| ca. 12:30 | Hermes Agent geprüft (verworfen: Desktop-App nur für Apple Silicon, Agent braucht ≥ 64.000 Token Kontext); Claude Code über Ollama verworfen (4B-Modell zu schwach) | Entscheidung: einfache eigene Chatseite | – |
| ca. 12:45 | **Lokale Chatseite** `lokaler-chat/index.html` (ohne Konto, ohne Cloud) | Chat mit dem Mac-Modell im Browser | (später in `bfb0a8d`) |
| 13:45 | Erste Oberfläche, Gutachten-Vorgabe (13-Punkte-Gliederung), fiktiver Fall 01 (distale Radiusfraktur), Beispiel-Entwurf | Grundlage für alle Tests | `7c93d57` |
| 15:24 | Recherchierte Anleitung für ein orthopädisch-unfallchirurgisches Gutachten | `anleitung-orthopaedisches-gutachten.md` | `3aa36cf` |
| ca. 15:00–16:30 | **Mietserver gesucht:** Recherche Hardware/Modelle; OVH-Cloud-Projekt angelegt, Guthaben geladen; alle passenden GPU-Server ausverkauft, GPU-Kontingent für „AI Deploy“ = 0 → Support-Anfrage gestellt | OVH vorerst nicht nutzbar | – |
| ca. 16:30–17:20 | **RunPod:** Konto, Pod mit 1× RTX PRO 6000 (96 GB), Ollama + `qwen3.8:27b`, SSH-Tunnel (Ollama nur intern) | 27B-Modell erreichbar, ca. 80–100 Token/s | – |
| 17:08–17:22 | **Framework „Gutachten-Agent“**: Hauptdatei mit 48 Wissensmodulen und 289 Quellen, danach Abgleich mit Lehrbüchern | `reports/` | `c929517`, `eb01b7d`, `b633126` |
| ca. 17:30–17:45 | **Hauptversion als „Harness“**: `server.js`, `kern.js` (Prompt, Modellaufruf, **Prüfbericht im Programm**), `testlauf.js`, Oberfläche in `public/` | Werte werden wörtlich in den Akten gesucht | (in `bfb0a8d`) |
| 17:44 | Erster Testlauf Fall 01, 3 Wiederholungen | Modell rechnet selbst („bis 08.06.2026“, „Defizit 5 Grad“) – vom Prüfbericht gefunden | `ergebnisse/lauf-2026-11-27_1744` |
| 17:48 | Prompt-Kurzfassungen, Recherche-Notizen und App-Stand hochgeladen | `prompt/`, `research_notes/` | `bfb0a8d` |
| ca. 17:55 | Messlauf Fall 01 über RunPod: 21,7 s, 3.524 Token, ca. 0,016 $ | `ergebnisse/messlauf-…` | (in `40271d5`) |
| 18:00 | Wissensmodule für alle Körperregionen | `prompt/module/region-*.md` | `3790491` |

### Tag 2 – Freitag, 28.11.2026

| Zeit | Schritt | Ergebnis | Commit |
|---|---|---|---|
| 09:18 | Kurzfassungen für alle Verletzungsbilder | `prompt/module/bild-*.md` | `6c2cca2` |
| ca. 09:30 | RunPod-Pod neu gestartet (alte Grafikkarte vergeben → Umzug auf neuen Pod), Ollama + Modell neu eingerichtet | Startskripte später in `runpod/` | – |
| ca. 09:45 | **Whisper large-v3** auf demselben Pod (Sprache zu Text), zweiter Tunnel-Port | 55 s Diktat in ca. 4 s umgeschrieben | – |
| ca. 10:00–10:15 | **Diktat in der Hauptversion** (aufnehmen → umschreiben → prüfen → übernehmen); Prüfung erkennt Diktat-Schreibweisen („50, 0, 55“, „2. Juni 2026“) als gleichwertig | weniger Fehlalarme | (in `3f649b5`) |
| 10:40 | **Light-Version** (Windows, LM Studio, Audiomodul, Regionen, Fachliteratur, Word) | `gutachten-assistent-light/` | `3358214` |
| 10:59 | **Vollversion** (zusätzlich PDF → Text, Ollama/RunPod, Prüfbericht) | `gutachten-assistent-voll/` | `d4597b1` |
| 11:09–11:20 | Kurzfassungen für alle Rechtsgebiete, Gliedertaxe und GdB | `prompt/module/recht-*`, `gliedertaxe-*`, `gdb-*` | `ca98b8d`, `21f376d`, `dbecb09` |
| ca. 11:00–11:25 | **Testakte Fall 02** (33 Dokumente, 55 Seiten PDF, Zusammenhangsgutachten) mit Werkzeug für die PDF-Erstellung | komplizierter 2-Jahres-Verlauf mit eingebauten Widersprüchen | `8337d6f` |
| 11:31 | App-Stand (Diktat, Passwortschutz, Prüfregeln) und Messlauf gesichert | | `3f649b5`, `40271d5` |
| 11:34 | **Pull Request #1** gemergt | | `cafcb3b` |
| 11:37 | MdE-/Invaliditäts-/GdB-Vorschläge im Kurz-Prompt, Modultest mit Ergebnissen | `prompt/modultest/`, `ergebnisse/modultest-*` | `21d1bdd` |
| ca. 11:40–12:25 | **Vollversion über RunPod getestet** (Fall 02): 4 Läufe, Ursache für abgebrochene Entwürfe gefunden, Einstellung `GUTACHTEN_DENKEN` und Warnung „mitten im Satz“ ergänzt | vollständiger Entwurf in 38 s | `387030f` |
| 12:31 | **Pull Request #2** gemergt | | `ee7ff7d` |

---

## 3. Was im Repository liegt

| Ordner / Datei | Inhalt |
|---|---|
| `README.md` | Kurzbeschreibung und Start der Hauptversion |
| `PROJEKTDOKUMENTATION.md` | diese Datei |
| `server.js`, `kern.js`, `testlauf.js`, `public/index.html` | **Hauptversion** (Mac / RunPod über Ollama) |
| `gutachten-vorgabe.md` | Systemprompt der Hauptversion (13-Punkte-Gliederung, Gutachten nach Aktenlage) |
| `anleitung-orthopaedisches-gutachten.md` | ausführliche Anleitung für das Modell (Grundlage der Vorgaben in Light/Voll) |
| `beispiel-gutachten-entwurf-fiktiv.md` | Beispiel-Entwurf zu Fall 01 |
| `gutachten-assistent-light/` | **Light-Version** (Windows-PC, LM Studio) mit eigener Doku |
| `gutachten-assistent-voll/` | **Vollversion** (LM Studio oder Ollama/RunPod) mit eigener Doku und 41 Tests |
| `lokaler-chat/` | einfache Chatseite für Ollama (Mac oder RunPod) |
| `reports/` | Framework „Gutachten-Agent“: Hauptdatei und Lehrbuchabgleich |
| `research_notes/` | Recherche-Notizen zum Framework |
| `prompt/` | Kurz-Prompt, Zusatzregeln A6, 65 Wissensmodule mit Übersicht, Modultest |
| `daten/` | Testfälle (`fall-01`, `fall-02-…`) und Quellenverzeichnis |
| `ergebnisse/` | alle Testläufe mit Auswertungen |
| `runpod/` | Startskripte für Ollama und Whisper auf dem RunPod-Pod, Whisper-Server |
| `werkzeuge/akte-als-pdf.js` | baut aus Markdown-Dokumenten eine PDF-Akte |
| `SPICKZETTEL.md`, `GITHUB_ANLEITUNG.md`, `CLAUDE.md`, `AGENTS.md`, `QUELLEN.md` | Vorgaben und Hilfen des Hackathons |

---

## 4. Die drei Versionen des Assistenten

| | **Hauptversion** (Hauptordner) | **Light-Version** | **Vollversion** |
|---|---|---|---|
| Gedacht für | Mac, Tests über RunPod | Team-PC unter Windows | Team-PC oder RunPod |
| Modell-Server | Ollama (lokal oder RunPod) | LM Studio | LM Studio oder Ollama (RunPod) |
| Standardmodell | `qwen3.8:27b` (RunPod) / `qwen3:4b-instruct` (Mac) | `qwen/qwen3.5-9b` | `qwen/qwen3.5-9b` bzw. `qwen3.8:27b` |
| Systemprompt | `gutachten-vorgabe.md` (optional Zusatzregeln A6) | Vorgaben in `grundlagen/` | Vorgaben in `grundlagen/` |
| Unterlagen | `.md` | `.md`, `.txt` | `.md`, `.txt`, `.pdf` (auch Scans) |
| Untersuchung per Audio | Diktat (Whisper auf RunPod) | ja (lokaler Whisper) | ja (lokaler Whisper oder RunPod) |
| Region / Rechtsgebiet / Module | – | ja | ja |
| Fachliteratur (RAG) | – | ja (Buch lokal, nicht im Repo) | ja (Buch lokal, nicht im Repo) |
| Prüfbericht im Programm | ja (`kern.js`) | – | ja (`pruefung.js`) |
| Ausgabe | Markdown | Word, Markdown | Word, Markdown |
| Testwerkzeug | `testlauf.js` (CSV-Kennzahlen) | `testlauf.js` | `testlauf.js`, 41 automatische Tests |
| Dokumentation | `README.md` | [`DOKUMENTATION.md`](gutachten-assistent-light/DOKUMENTATION.md) | [`DOKUMENTATION.md`](gutachten-assistent-voll/DOKUMENTATION.md) |

Der Prüfbericht ist in beiden Versionen gleich gedacht: Jede Zahl, jedes Datum, jeder ICD-Code und jeder Neutral-Null-Wert des Entwurfs wird **wörtlich in den Unterlagen gesucht**. Was dort nicht steht, wird gemeldet – das findet vor allem selbst gerechnete oder erfundene Werte.

---

## 5. Wissensbasis: Framework, Vorgaben und Wissensmodule

1. **Framework** (`reports/Framework Gutachten Agent Unfallchirurgie.md`, 27.11.): kurzer Kern (Teil A: Rolle, Verbote, Arbeitsteilung Modell/Programm/Mensch), Rechtsmodule, Regionsmodule, Verletzungsbilder, Prüflisten, KI-Leitplanken, offene Punkte für das Medizin-Team, Quellenverzeichnis.
2. **Lehrbuchabgleich** (`reports/Framework Gutachten Agent Lehrbuchabgleich.md`): dieselbe Struktur, abgeglichen mit drei Lehrbüchern; Notizen in `research_notes/`.
3. **Vorgaben (Systemprompts):** `gutachten-vorgabe.md` (Hauptversion), `prompt/gutachten-prompt-kurz.md` (Kurz-Prompt mit Vorschlagsregel für MdE/Invalidität/GdB), `grundlagen/` in Light und Voll.
4. **Wissensmodule** (`prompt/module/`, je unter 4.000 Zeichen): 10 Rechtsgebiete, 8 Regionen, 20 Verletzungsbilder, Orientierungswerte für MdE (9), Gliedertaxe (8) und GdB (10). Welche wann zugeschaltet werden, steht in [`prompt/module/UEBERSICHT.md`](prompt/module/UEBERSICHT.md).

Medizinische Inhalte werden nach Projektregel nur wortgetreu übernommen oder auf ausdrückliche Anweisung des Teams geändert. Die Zusatzregeln A6 aus dem Framework liegen in `prompt/zusatzregeln-a6.md` und sind in der Hauptversion standardmäßig **aus**.

---

## 6. Testdaten

Alle Testdaten sind **erfunden** und in [`daten/QUELLEN.md`](daten/QUELLEN.md) eingetragen.

| Fall | Inhalt | Zweck |
|---|---|---|
| `daten/fall-01/` | distale Radiusfraktur rechts, 2 kurze Dokumente | schneller Grundtest |
| `daten/fall-02-humerus-luxationsfraktur/` | BG-Akte über 2 Jahre, 33 Dokumente (auch als PDF mit 55 Seiten): übersehene Luxation, N.-axillaris-Läsion, Schraubenperforation, Low-grade-Infektion, Kopfnekrose, Arthrolyse, Reha, EFL, Auftrag für ein **Zusammenhangsgutachten** | realistischer Belastungstest; absichtliche Widersprüche (Unfallzeit, Sturzhöhe, Hergang, Händigkeit, Seitenangabe, zwei MdE-Schätzungen) und eine verschwiegene Vorerkrankung |
| `prompt/modultest/faelle/` | kurze Fälle je Rechtsgebiet (GUV Schulter, PUV Knie, GdB Hüfte) | Test der Wissensmodule |
| `gutachten-assistent-*/daten/` | Beispielbefunde der Light-/Vollversion | Funktionstest der Oberflächen |

---

## 7. Infrastruktur: Wo das Sprachmodell läuft

| Ort | Modell | Tempo | Bewertung |
|---|---|---|---|
| MacBook Pro 2019 (Intel, 16 GB), Ollama | `qwen3:4b-instruct` | ca. 7 Token/s, nur Prozessor | zum Ausprobieren; für Akten zu schwach und zu klein (Kontext) |
| Team-PC (32 GB RAM, 8 GB Grafik), LM Studio | `qwen/qwen3.5-9b` | ca. 28–31 Token/s | Standard der Light-/Vollversion |
| Team-PC | `qwen/qwen3.8-27b` | ca. 3 Token/s | zu langsam |
| **RunPod**, 1× RTX PRO 6000 (96 GB), Ollama | `qwen3.8:27b` + Whisper large-v3 | ca. 80–107 Token/s, Fall 02 in 38 s | Testumgebung; ca. 2,70 $/Std., **nicht lokal** (Daten verlassen das Haus) |
| OVH Public Cloud | – | – | Versuch abgebrochen: GPU-Server ausverkauft, GPU-Kontingent für AI Deploy = 0 |

**Zugang zu RunPod:** Ollama und Whisper lauschen auf dem Pod nur intern; der Mac verbindet sich über einen SSH-Tunnel (Port 11435 = Ollama, 11436 = Whisper). Startskripte: [`runpod/`](runpod/).

**Hardware zum Kaufen (Recherche 27.11.):** Für `qwen3.8:27b` reicht ein Mac Studio M5 Ultra mit 96 GB (ca. 6.600 €); der nächste deutliche Qualitätssprung (Modelle um 550 Mrd. Parameter) braucht ca. 512 GB Speicher (ca. 25.000 €). Ein lokales Modell auf dem Niveau aktueller Cloud-Spitzenmodelle gibt es derzeit nicht.

---

## 8. Testläufe und Ergebnisse

| Ordner in `ergebnisse/` | Was | Kernergebnis |
|---|---|---|
| `lauf-2026-11-27_1744` | Hauptversion, Fall 01, 3 Wiederholungen | 13/13 Abschnitte; in 2 von 3 Läufen selbst gerechnete Werte; Läufe nicht stabil |
| `messlauf-2026-11-27_runpod_qwen3.8-27b` | Hauptversion, Fall 01, Messung | 21,7 s, 3.524 Token, 35/35 Werte belegt; 3 Stellen zur ärztlichen Durchsicht |
| `modultest-2026-11-28_*` | Kurz-Prompt + Wissensmodule, 5 kurze Fälle | Module wirken; einzelne Zahlen ohne Quelle (z. B. „20 v. H.“) gemeldet |
| [`vollversion-testlauf-2026-11-28_fall-02`](ergebnisse/vollversion-testlauf-2026-11-28_fall-02/auswertung.md) | Vollversion, Fall 02, 4 Läufe | siehe unten |

**Vollversion mit Fall 02 (28.11.):**

| Lauf | Akte als | Nachdenken | Ergebnis |
|---|---|---|---|
| 1 | 1 PDF | an, Kontext 65.536 | Kontext erschöpft, unvollständig |
| 2 | 1 PDF | an, Kontext 131.072 | bricht mitten im Satz ab; Dokumentnummern falsch (235 Warnungen) |
| 3 | 33 Einzeldokumente | an | 487/502 Werte belegt, 0 Warnungen – bricht aber mitten im Satz ab |
| 4 | 33 Einzeldokumente | **aus** | **vollständig in 38 s**, alle Beweisfragen beantwortet, MdE-Vorschlag; 2 echte Fehler gefunden (ICD-Code „M19.0“ ohne Quelle, Reha-Bericht falsch datiert) und 7 Fehlalarme durch Diktat-Schreibweisen; knapper als mit Nachdenken |

---

## 9. Wichtige Erkenntnisse und Entscheidungen

| Erkenntnis / Entscheidung | Begründung / Beleg |
|---|---|
| Prüfung im Programm statt Vertrauen ins Modell | Modelle rechnen trotz Verbot selbst (Fall 01, Fall 02); der Prüfbericht findet das zuverlässig |
| Diktat-Schreibweisen gelten als gleichwertig (Hauptversion) | Team-Entscheidung 28.11.; sonst viele Fehlalarme („50, 0, 55“ statt „50-0-55“) |
| Umschrift vor Übernahme ärztlich prüfen | Whisper verhört sich bei Fachwörtern („nah bereits los“ statt „Narbe reizlos“) |
| Akten als Einzeldokumente statt ein PDF | ein PDF = ein Dokument; das Modell zitiert aber die Nummern aus dem Inhaltsverzeichnis |
| Großes Kontextfenster (131.072) auf RunPod | Fall 02 braucht ca. 46.000–51.000 Token Eingabe |
| `GUTACHTEN_DENKEN=aus` für `qwen3.8:27b` über Ollama | Modell beendet sehr lange Antworten nach ca. 21.000 Token mitten im Satz, unabhängig von Kontext, Ausgabegrenze und spekulativem Dekodieren (Mitschnitt und 5 Gegenproben) |
| Hauptversion: Zusatzregeln A6 standardmäßig aus | medizinische Inhalte entscheidet das Team |
| RunPod nur mit erfundenen Daten | US-Anbieter, Daten verlassen den Rechner |
| Light/Voll ohne npm-Pakete, eine HTML-Datei | Projektregel, einfacher Start |

Weitere Entscheidungen der Light-/Vollversion: [`gutachten-assistent-voll/DOKUMENTATION.md`, Abschnitt 15](gutachten-assistent-voll/DOKUMENTATION.md).

---

## 10. Offene Punkte

- **Medizinische Bewertung der Ergebnisse:** Die Tabellen „Bewertung durch das Medizin-Team“ in den Auswertungen sind noch leer.
- **Gründlichkeit vs. Vollständigkeit:** Ohne Nachdenken ist der Entwurf vollständig, aber knapper (Widersprüche teils nicht aufgeführt). Option: Gutachten abschnittsweise erzeugen.
- **Vollversion:** `pruefung.js` kennt die gleichwertigen Diktat-Schreibweisen noch nicht; Hinweis „Das Modell läuft lokal“ stimmt mit RunPod nicht; PDF-Akten nach Dokumenten trennen.
- **Nicht erkannte Fehler:** Seitenfehler im Röntgen (Fall 02, „Schulter links“) wurde in keinem Lauf gefunden.
- **Lokaler Betrieb:** Für echte Akten bräuchte es eigene Hardware (siehe Abschnitt 7) oder einen Anbieter mit geklärtem Datenschutz.
- **OVH:** Die Anfrage nach GPU-Kontingent ist gestellt; Antwort steht aus.

---

## 11. Datenschutz und Regeln

- Im Repository liegen **nur erfundene Testdaten**. Echte Unterlagen bleiben lokal (`daten/privat/` in Light/Voll, nie hochladen).
- Schlüssel und Einstellungen stehen nur in `.env` (nicht im Repository). Aufnahmen und Texte werden weder gespeichert noch protokolliert.
- Der Hinweis „Prototyp – nur Testdaten. Kein Ersatz für ärztliche Beurteilung.“ ist in jeder Oberfläche sichtbar.
- Das Fachbuch für die Fachliteratur-Suche ist urheberrechtlich geschützt und liegt nicht im Repository.
- Regeln für die Arbeit mit Coding-Agenten: [`CLAUDE.md`](CLAUDE.md).
