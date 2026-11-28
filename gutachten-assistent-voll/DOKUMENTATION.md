# Dokumentation: Gutachten-Assistent – Vollversion

> Stand: 28.11.2026 · AKKI Hackathon 2026 · Prototyp – nur Testdaten. Kein Ersatz für ärztliche Beurteilung.

Diese Dokumentation beschreibt, **was** die Vollversion kann, **wie** sie intern funktioniert und **warum** sie so gebaut ist. Sie richtet sich an das Team (auch ohne IT-Kenntnisse) und an alle, die die Vollversion weiterentwickeln. Die Bedienung Schritt für Schritt steht in [`ANLEITUNG.md`](ANLEITUNG.md).

---

## Inhalt

1. [Überblick](#1-überblick)
2. [Bausteine und wie sie zusammenspielen](#2-bausteine-und-wie-sie-zusammenspielen)
3. [Ablauf eines Gutachtens](#3-ablauf-eines-gutachtens)
4. [Die Dateien im Einzelnen](#4-die-dateien-im-einzelnen)
5. [Was an das Sprachmodell geht (Prompt-Aufbau)](#5-was-an-das-sprachmodell-geht-prompt-aufbau)
6. [Audiomodul „Aktuelle Untersuchung“](#6-audiomodul-aktuelle-untersuchung)
7. [Wissensmodule nach Körperregion](#7-wissensmodule-nach-körperregion)
8. [Fachliteratur als Referenz (RAG)](#8-fachliteratur-als-referenz-rag)
9. [Word-Ausgabe](#9-word-ausgabe)
10. [Schnittstellen des App-Servers (API)](#10-schnittstellen-des-app-servers-api)
11. [Einstellungen (`.env`)](#11-einstellungen-env)
12. [Datenschutz und Sicherheit](#12-datenschutz-und-sicherheit)
13. [Tests](#13-tests)
14. [Bekannte Grenzen der Light-Version](#14-bekannte-grenzen-der-light-version)
15. [Entscheidungen und ihre Gründe](#15-entscheidungen-und-ihre-gründe)
16. [Ausblick](#16-ausblick-vollversion)
17. [Neu in der Vollversion](#17-neu-in-der-vollversion)

---

## 1. Überblick

Der Gutachten-Assistent ist eine **lokale Website**. Er erstellt aus Unterlagen (Befunde, Arztbriefe, OP-Berichte) und der eigenen Untersuchung einen **Entwurf** für ein unfallchirurgisches Gutachten. Die Ärztin oder der Arzt prüft und überarbeitet den Entwurf und lädt ihn als Word-Datei herunter.

**Was die Light-Version kann**

| Funktion | Kurzbeschreibung |
|---|---|
| Unterlagen einlesen | Text-Dateien (`.md`, `.txt`) per Ziehen und Ablegen |
| Aktuelle Untersuchung per Audio | Aufnahme (Gespräch und diktierte Befunde) → Abschrift (Whisper) → Strukturieren (Sprachmodell) → ärztlich prüfen → Übernehmen |
| Transkript einfügen | Dieselbe Untersuchungs-Strecke ohne Audio, mit eingefügtem Text |
| Vorgabe wählen | „Grundlagen der Begutachtung“ (mit begründetem Bewertungsvorschlag) oder „Gutachten nach Aktenlage“ (Fließtext, ohne Bewertung) |
| Körperregion und Rechtsgebiet wählen | Lädt nur die passenden Messregeln und Orientierungswerte (MdE, Invalidität, GdB) aus dem Framework des Teams |
| Fachliteratur einbeziehen | Sucht passende Stellen in „Die Ärztliche Begutachtung“ (9. Aufl.) und gibt sie mit Seitenzahl an das Modell |
| Entwurf live mitlesen | Das Modell schreibt Zeichen für Zeichen; „Modell überlegt …“ zeigt die Denkphase |
| Ausgabe | Bearbeiten im Browser, Vorschau, Word (`.docx`), Markdown (`.md`), Kopieren |

**Neu in der Vollversion (28.11.2026):** PDF → Text (Textseiten direkt, gescannte Seiten über das Bild-Sprach-Modell), Ollama-Anbindung für RunPod, automatischer Prüfbericht (aus Max' Version), Strukturieren und PDF-Ablesen ohne „Nachdenken“, Hinweis bei fehlender Körperregion. Details in [Abschnitt 17](#17-neu-in-der-vollversion).

**Was sie bewusst nicht kann:** Sprecher trennen, Ergebnisse speichern, mehrere Nutzer bedienen. Siehe [Abschnitt 14](#14-bekannte-grenzen-der-light-version).

---

## 2. Bausteine und wie sie zusammenspielen

Alles läuft auf **einem Rechner**. Es gibt vier Programme, die über lokale Adressen miteinander sprechen:

```
┌──────────────────────────┐
│ Browser                  │  http://localhost:3000
│ public/index.html        │  Bedienoberfläche
└────────────┬─────────────┘
             │ HTTP (JSON, Audio, NDJSON-Stream)
┌────────────▼─────────────┐
│ App-Server (Node.js)     │  server.js  + word.js, referenz.js, untersuchung.js
│ nur 127.0.0.1:3000       │  baut Prompts, prüft Kontext, streamt Antworten
└───────┬──────────┬───────┘
        │          │
        │          │ multipart/form-data (Audio)
        │   ┌──────▼──────────────────────┐
        │   │ Spracherkennung (Python)    │  werkzeuge/whisperx_server.py
        │   │ faster-whisper large-v3-turbo│  127.0.0.1:8090
        │   └─────────────────────────────┘
        │ OpenAI-kompatible API (/v1/chat/completions, /v1/embeddings)
┌───────▼──────────────────────────────────┐
│ Modell-Server: LM Studio / Bionic        │  http://localhost:1235/v1
│ • qwen/qwen3.5-9b  (Kontext 65.536)      │  Gutachten und Strukturieren
│ • text-embedding-nomic-embed-text-v1.5   │  Fachliteratur durchsuchen
└──────────────────────────────────────────┘
```

| Baustein | Programm | Adresse | Aufgabe |
|---|---|---|---|
| Oberfläche | `public/index.html` (eine Datei, HTML/CSS/JS) | – | Dateien annehmen, Prüfbereich, Auswahl, Anzeige, Downloads |
| App-Server | `server.js` (Node.js ≥ 20, **ohne npm-Pakete**) | `127.0.0.1:3000` | Vermittelt zwischen Browser und Modellen |
| Sprachmodell | LM Studio / Bionic mit `qwen/qwen3.5-9b` | `localhost:1235/v1` | Strukturieren, Gutachten schreiben |
| Embedding-Modell | ebenfalls LM Studio | `localhost:1235/v1` | Buchstellen per Ähnlichkeit finden |
| Spracherkennung | `werkzeuge/whisperx_server.py` mit faster-whisper | `127.0.0.1:8090` | Audio → Text |

**Gemessene Leistung auf dem Team-PC** (32 GB RAM, 8 GB Grafikspeicher): qwen3.5-9b ca. 28–31 Token/s, qwen3.8-27b ca. 3 Token/s. Whisper läuft auf dem Prozessor, weil der Grafikspeicher vom Sprachmodell belegt ist.

---

## 3. Ablauf eines Gutachtens

```
 Unterlagen (.md/.txt) ──┐
                         │
 Audioaufnahme ──► Abschrift ──► Strukturieren ──► Prüfen ──► Übernehmen ──┤
 (oder Transkript      (Whisper)   (Sprachmodell)   (Arzt)                  │
  einfügen)                                                                 ▼
                                               Liste der Dokumente (alle „bereit“)
                                                                            │
 Vorgabe + Region + Rechtsgebiet + Fachliteratur (Häkchen) ─────────────────┤
                                                                            ▼
                                   App-Server baut den Prompt, prüft die Kontextlänge
                                                                            │
                                                                            ▼
                                   Sprachmodell schreibt (gestreamt) ──► Entwurf im Browser
                                                                            │
                                                         bearbeiten ──► Word / .md / Kopieren
```

1. **Status prüfen.** Beim Öffnen fragt die Seite `/api/status` ab und zeigt farbige Anzeigen: Modell erreichbar? Spracherkennung erreichbar? Vorgabe vorhanden? Kontextlänge? Fachliteratur bereit?
2. **Dokumente sammeln.** Textdateien werden im Browser gelesen und landen sofort als „bereit“ in der Liste. Audiodateien starten die Untersuchungs-Strecke ([Abschnitt 6](#6-audiomodul-aktuelle-untersuchung)).
3. **Auswahl treffen.** Vorgabe, Körperregion, Rechtsgebiet, Fachliteratur ja/nein.
4. **„Gutachten erstellen“.** Gesperrt, solange eine Untersuchung noch nicht übernommen ist. Der Browser schickt alle bereiten Dokumente als JSON an `/api/gutachten`.
5. **App-Server:** liest die Vorgabe, hängt die Regionsmodule an, sucht Buchstellen, schätzt die Länge und prüft, ob alles in die Kontextlänge passt. Passt es nicht, kommt eine verständliche Fehlermeldung (Status 413) statt eines leeren Ergebnisses.
6. **Streaming.** Die Antwort des Modells wird Stück für Stück an den Browser weitergereicht. Am Ende meldet der Server, **warum** das Modell aufgehört hat (`stop` = fertig, `length` = Kontext erschöpft, Text unvollständig).
7. **Nacharbeit.** Der Entwurf steht in einem Textfeld, ist frei bearbeitbar und lässt sich als Word-Datei laden.

---

## 4. Die Dateien im Einzelnen

| Datei / Ordner | Zeilen | Aufgabe |
|---|---|---|
| `server.js` | ~600 | App-Server: Seite ausliefern, Status, Transkription, Strukturieren, Gutachten, Word. Nur Node-Bordmittel. |
| `public/index.html` | ~690 | Gesamte Oberfläche in einer Datei, kein Build-Schritt |
| `untersuchung.js` | ~30 | Regeln der Untersuchungs-Strecke: Datum aus der Audiodatei, Dokumentname, Nachricht ans Modell |
| `word.js` | ~210 | Markdown → `.docx`, ohne Zusatzpakete (eigener ZIP-Schreiber) |
| `referenz.js` | ~140 | Fachliteratur einbetten, zwischenspeichern, durchsuchen |
| `testlauf.js` | ~70 | Testfall-Ordner ohne Oberfläche durchrechnen, Ergebnis in `ergebnisse/` |
| `grundlagen/` | – | Vorgaben (System-Prompts) für das Modell, siehe [Abschnitt 5](#5-was-an-das-sprachmodell-geht-prompt-aufbau) |
| `grundlagen/hilfen/aktuelle-untersuchung-strukturieren.md` | – | Anweisung für das Strukturieren der Untersuchung (**Entwurf, ärztliche Freigabe offen**) |
| `grundlagen/archiv/` | – | Originalfassungen der Vorgaben vor der Überarbeitung vom 27.11. |
| `literatur/regionen/` | – | Wissensmodule je Region, wortgetreu aus dem Framework, mit `regionen.json` als Verzeichnis |
| `werkzeuge/whisperx_server.py` | ~170 | Lokaler Spracherkennungs-Server (Python, faster-whisper) |
| `werkzeuge/framework_zerlegen.py` | ~65 | Zerlegt `reports/Framework Gutachten Agent Lehrbuchabgleich.md` in die Regionsmodule |
| `daten/beispiel-befunde/` | – | Testfall 1 (erfunden): distale Radiusfraktur |
| `daten/beispiel-befunde-spg/` | – | Testfall 2 (erfunden): Sprunggelenksfraktur mit eingebautem Widerspruch |
| `tests/` | – | Automatische Tests (`node:test`) und Browser-Test (Playwright) |
| `docs/superpowers/` | – | Design und Umsetzungsplan des Audiomoduls |
| `referenz/` | – | **Nicht im Repository** (Urheberrecht): Fachbuch als JSON, Zwischenspeicher der Vektoren |
| `daten/privat/` | – | **Nicht im Repository**: echte, anonymisierte Unterlagen, nur lokal |
| `.env` | – | **Nicht im Repository**: lokale Einstellungen. Vorlage: `.env.example` |

### `server.js` – die wichtigsten Teile

| Funktion | Was sie tut |
|---|---|
| `status()` | Prüft Modell-Server (`/v1/models`), Kontextlänge (`/api/v0/models/<id>`), Spracherkennung, Vorgaben, Regionen, Fachliteratur |
| `kontextLaenge()` | Liest die geladene Kontextlänge aus der LM-Studio-Schnittstelle `/api/v0/models` |
| `schaetzeToken(text)` | Grobe Schätzung: **3 Zeichen ≈ 1 Token** (vorsichtig für deutschen Fachtext) |
| `RESERVE_TOKEN = 4000` | Platz, der für Nachdenken und Antwort frei bleiben muss |
| `ladeRegionsmodule(kuerzel, rechtsgebiet)` | Messregeln der Region immer, Orientierungswerte nur für das gewählte Rechtsgebiet |
| `transkribiere()` | Nimmt Audio an (max. 200 MB), schickt es an die Spracherkennung, Zeitgrenze einstellbar |
| `sendeFormular()` | Schickt das Audio per `node:http` – ohne die 5-Minuten-Grenze von `fetch` |
| `streameModell()` | Gemeinsames Streaming für Strukturieren und Gutachten (siehe unten) |
| `strukturiere()` | Untersuchungs-Transkript + Datum → strukturierter Text |
| `gutachten()` | Prompt bauen, Kontext prüfen, Fachliteratur anhängen, streamen |
| `word()` | Entwurf → `.docx` mit KI-Hinweis im Kopf |

**Streaming-Format zum Browser (NDJSON, eine JSON-Zeile pro Ereignis):**

| Ereignis | Bedeutung |
|---|---|
| `{"art":"module","region":…,"teile":[…]}` | Welche Regionsmodule zugeschaltet wurden |
| `{"art":"referenz","hinweis":…,"stellen":[…]}` | Welche Buchstellen mitgegeben wurden (Kapitel, Seiten) |
| `{"art":"denkt","zeichen":n}` | Modell ist in der Denkphase (n Zeichen bisher) |
| `{"art":"text","d":"…"}` | Nächstes Stück Antworttext |
| `{"art":"ende","grund":"stop"\|"length"\|…,"textZeichen":n,"denkZeichen":n}` | Ende und Grund |
| `{"art":"fehler","text":"…"}` | Fehler während des Streams |

Denkinhalte erkennt der Server auf zwei Wegen: als eigenes Feld `reasoning_content` (LM Studio) oder als `<think>…</think>` im Text. Sie werden **nicht** an den Browser geschickt, nur ihre Länge.

---

## 5. Was an das Sprachmodell geht (Prompt-Aufbau)

Für ein Gutachten schickt der App-Server **zwei Nachrichten**:

```
system:  <Vorgabe aus grundlagen/…md>
         ---
         # Zugeschaltete Wissensmodule – Region: <Name>      (nur wenn Region gewählt)
         <Messregeln der Region>
         ---
         <Orientierungswerte für das gewählte Rechtsgebiet>

user:    === Dokument 1: <Dateiname> ===
         <Text>
         === Dokument 2: … ===
         …
         === Referenzliteratur (nicht Teil der Unterlagen zum Fall) ===   (nur mit Häkchen)
         --- Auszug 1: <Quelle>, Kapitel „…“, S. 60 ---
         <Buchtext>
```

- Die Dokumente werden **durchnummeriert**. So kann das Modell jede Angabe belegen, z. B. „(Dok. 2)“.
- Die Fachliteratur steht ausdrücklich **getrennt** von den Unterlagen, damit das Modell Buchwissen nicht als Befund ausgibt.
- Wird es eng, lässt der Server zuerst Buchstellen weg (von hinten), bis alles passt.

### Die Vorgaben (`grundlagen/`)

| Datei | Titel in der App | Kern |
|---|---|---|
| `anleitung-orthopaedisches-gutachten.md` | Grundlagen der Begutachtung (Standard) | Rolle, Rechtsgebiete, verbindliche Gliederung, Kausalitätsprüfung, Marker, Checkliste, **begründeter Bewertungsvorschlag** |
| `gutachten-nach-aktenlage.md` | Gutachten nach Aktenlage | Fließtext in 13 Abschnitten, ohne eigene Bewertung (von Max) |

Beide Vorgaben wurden am 27.11.2026 auf ausdrückliche Anweisung überarbeitet (Originale in `grundlagen/archiv/`). Der wichtigste Zusatz ist **„Vorrang: Genauigkeit vor Vollständigkeit“**: Messwerte wörtlich übernehmen, nicht rechnen, keine ICD-Codes ohne Quelle, keine erfundenen Beweisfragen, Zahlen für MdE/Invalidität nur aus bereitgestellten Tabellen, Widersprüche (auch Datumsangaben) aktiv prüfen.

**Marker, die das Modell setzt:** `[FEHLT: …]`, `[UNKLAR: …]`, `[TABELLENWERT PRÜFEN]`, Quellenangaben wie `[Angabe der untersuchten Person, Dok. 1]` oder `[Ärztlicher Befund, Dok. 1]`.

> **Regel des Projekts:** Medizinische Inhalte (Vorgaben, Schwellenwerte, Regionsmodule) werden nie eigenmächtig geändert, nur wortgetreu übernommen oder auf ausdrückliche Anweisung angepasst.

**Eine Vorgabe ergänzen:** Markdown-Datei in `grundlagen/` legen. Sie erscheint mit ihrem Dateinamen in der Auswahlliste (schönere Titel für bekannte Dateien stehen in `VORGABE_TITEL` in `server.js`). Eine Datei, die `NOCH NICHT AUSGEFÜLLT` enthält, gilt als unfertig und wird nicht verwendet.

---

## 6. Audiomodul „Aktuelle Untersuchung“

Ziel: Die Ärztin nimmt Gespräch **und diktierte Befunde** auf. Daraus wird ein geprüftes Dokument „Aktuelle Untersuchung vom TT.MM.JJJJ (Diktat, ärztlich geprüft)“.

```
Audio ──► /api/transkribieren ──► Prüfbereich: Datum · Transkript (änderbar)
                                        │
                                  „Strukturieren“ ──► /api/strukturieren (gestreamt)
                                        │
                                  Struktur (änderbar) ──► „Übernehmen“ ──► Dokument „bereit“
```

**Zustände eines Untersuchungs-Eintrags:** `laeuft` (Abschrift läuft) → `pruefen` (Prüfbereich offen) → `bereit` (übernommen).

**Sicherungen, die verhindern, dass ungeprüfter Text ins Gutachten gelangt:**

- „Gutachten erstellen“ ist gesperrt, solange ein Eintrag im Zustand `pruefen` ist.
- „Übernehmen“ ist gesperrt, während das Strukturieren läuft, wenn der Text leer ist oder wenn das Strukturieren nicht regulär beendet wurde (`grund` ≠ `stop`, Abbruch, Fehler). Dann erscheint ein Hinweis; erst nach Bearbeiten oder erneutem Strukturieren wird freigegeben.
- Wird ein übernommener Eintrag nachträglich geändert (Datum, Transkript, Struktur), fällt er auf `pruefen` zurück und muss erneut übernommen werden.
- Zweimal „Übernehmen“ erzeugt kein zweites Dokument.

**Untersuchungsdatum** (`untersuchung.js`, `untersuchungsDatum()`): Änderungsdatum der Audiodatei, wenn es gültig ist und nicht in der Zukunft liegt, sonst heute. Zeitzone Europe/Berlin, Format TT.MM.JJJJ. Im Feld änderbar.

**Strukturier-Anweisung** (`grundlagen/hilfen/aktuelle-untersuchung-strukturieren.md`, **Entwurf**): vier Abschnitte – (1) Angaben der untersuchten Person, (2) Ärztliche Befunde, (3) Messwerte als Tabelle `Gelenk / Messstelle | Bewegung / Art | rechts | links`, (4) Unklare Stellen. Zahlen wörtlich, keine Umrechnung, indirekte Rede, Seiten ausgeschrieben, keine Diagnose, keine Bewertung.

### Spracherkennung

**Warum nicht Voxtral in LM Studio?** Getestet am 27.11.2026: LM Studio nimmt über seine Schnittstelle **keine Audiodaten** an (Chat: nur `text` und `image_url`, Fehler 400; `/v1/audio/transcriptions`: Fehler 415). Das Voxtral in Bionic „Einstellungen → Voice“ ist nur intern nutzbar.

**Lösung:** eigener kleiner Server `werkzeuge/whisperx_server.py`:

- bietet die OpenAI-kompatible Adresse `POST /v1/audio/transcriptions` (Formularfeld `file`, Antwort `{"text": "…"}`) und `GET /` als Lebenszeichen,
- nutzt **faster-whisper** mit Modell `large-v3-turbo` (CPU, int8), Sprache Deutsch, Pausen-Erkennung (VAD),
- liest das Audio selbst über PyAV ein (16 kHz, mono). Grund: faster-whisper 1.2 ruft PyAV mit einem Parameter auf, den PyAV 19 nicht mehr kennt,
- nutzt bewusst **nicht** das volle WhisperX: WhisperX lädt beim Start pyannote/scikit-learn, deren DLLs die Windows-„Intelligente App-Steuerung“ blockiert,
- speichert das Audio nur kurz als temporäre Datei und löscht sie sofort; protokolliert nur Größe und Dauer.

**Wie die App die Spracherkennung findet** (`sttModellErmitteln()`):

1. `STT_MODEL` in `.env` gesetzt → dieses Modell.
2. `STT_URL` zeigt auf einen eigenen Server → Modellname `whisper`; „erreichbar“, wenn `GET /` antwortet.
3. Sonst: erstes Modell mit „voxtral“ im Namen im Modell-Server (nur sinnvoll mit Servern, die Audio annehmen).

**Reihenfolge beim Transkribieren:** zuerst `/audio/transcriptions` (Formular). Nur beim Modell-Server (nicht beim eigenen Whisper-Server) folgt bei Fehlern ein zweiter Versuch über die Chat-Schnittstelle mit `input_audio`. Fehlertexte des Whisper-Servers werden im Klartext angezeigt. Bei LM Studio erscheint der Hinweis „nimmt keine Audiodaten an“.

---

## 7. Wissensmodule nach Körperregion

Quelle: `reports/Framework Gutachten Agent Lehrbuchabgleich.md` im Team-Repository. `werkzeuge/framework_zerlegen.py` schneidet daraus **wortgetreu** die Module je Region:

| Kürzel | Region | Module |
|---|---|---|
| SCH | Schulter und Oberarm | Messregeln, MdE (GUV), Invalidität (PUV), GdB (SGB IX) |
| ELL | Ellenbogen und Unterarm | dto. |
| HAN | Handgelenk, Hand und Finger | dto. |
| HUE | Hüfte und Oberschenkel | dto. |
| KNI | Knie und Unterschenkel | dto. |
| FUS | Sprunggelenk, Fuß und Zehen | dto. |
| WS | Wirbelsäule | dto. |
| ALLG | Regionübergreifend (Gliedmaßenverluste, Endoprothesen, Nerven, Arthrose) | MdE, Invalidität, GdB (keine Messregeln) |

Dateien: `literatur/regionen/<KÜRZEL>/{messregeln,guv-mde,puv-invaliditaet,sgb9-gdb}.md`. Verzeichnis mit Titeln und Größen (Token-Schätzung): `literatur/regionen/regionen.json`.

**Gezielt laden spart Rechenzeit:** Statt aller Module (zusammen ca. 150.000 Token) gehen nur die Messregeln der gewählten Region und die Orientierungswerte des gewählten Rechtsgebiets an das Modell, typisch 6.000–15.000 Token (z. B. FUS mit Invalidität ca. 8.400).

**Ändern:** Nur im Framework ändern, dann neu zerlegen:
`python werkzeuge/framework_zerlegen.py "<Pfad>/Framework Gutachten Agent Lehrbuchabgleich.md" literatur/regionen`

> Ohne gewählte Region bekommt das Modell keine Orientierungswerte. Es kann dann keinen Zahlenvorschlag machen und setzt `[TABELLENWERT PRÜFEN]`.

---

## 8. Fachliteratur als Referenz (RAG)

Das Buch „Die Ärztliche Begutachtung“ (Breuer et al., 9. Aufl., Springer 2025) liegt **nur lokal** als `referenz/die-aerztliche-begutachtung-9A.json` vor (urheberrechtlich geschützt, steht in `.gitignore`).

**Format der JSON-Datei** (so kann jedes weitere Werk ergänzt werden):

```json
{
  "quelle": { "kurz": "Breuer et al. (Hrsg.), …", "lang": "…", "hinweis": "Urheberrechtlich geschützt …" },
  "abschnitte": [
    { "kapitel": "…", "autoren": "…", "seite_von": 3, "seite_bis": 3, "text": "…" }
  ]
}
```

**Ablauf (`referenz.js`):**

1. **Vorbereiten** (beim Start, einmalig einige Minuten): Jeder der 1.998 Abschnitte wird mit `search_document: <Kapitel>. <Text>` an das Embedding-Modell geschickt. Die Vektoren werden normiert und als `referenz/.vektoren-<Kennung>.bin` zwischengespeichert. Die Kennung ergibt sich aus Modellname und Dateiinhalt, deshalb wird bei Änderungen neu berechnet.
2. **Suchen** (pro Gutachten): Die Unterlagen werden in bis zu 24 überlappende Fenster (je ~1.100 Zeichen) geteilt, dazu bei gewählter Region die Frage „Begutachtung <Region>“. Jede Frage wird als `search_query: …` eingebettet. Für jeden Buchabschnitt zählt die beste Kosinus-Ähnlichkeit.
3. **Auswahl:** die besten `REFERENZ_ABSCHNITTE` (Standard 6), höchstens 3 pro Kapitel, in Buchreihenfolge.
4. Die Stellen gehen mit Kapitel und Seite an das Modell und werden in der Oberfläche aufgelistet.

> Beobachtung im Test vom 28.11.: Ohne gewählte Region trafen die Stellen teils fachfremde Kapitel. Mit Region ist die Suche gezielter. Ob die Treffer fachlich passen, ist noch zu prüfen.

---

## 9. Word-Ausgabe

`word.js` schreibt eine `.docx`-Datei ohne Zusatzpakete. Eine `.docx` ist ein ZIP-Archiv mit XML-Dateien; ZIP (inkl. CRC32 und Deflate über `node:zlib`) ist selbst geschrieben.

Unterstützt: Überschriften (`#`–`###`), Absätze im Blocksatz, **fett**/*kursiv*, Aufzählungen (mit Einzug, Checkboxen als ☐/☒), Markdown-Tabellen (mit Rahmen und Kopfzeile), Fußzeile mit Seitenzahl. Oben steht immer der Hinweis: „KI-Entwurf vom … – Nicht geprüft. Kein Ersatz für ärztliche Beurteilung …“.

Geprüft mit dem offiziellen OOXML-Validator (Reihenfolge der Elemente nach Schema).

---

## 10. Schnittstellen des App-Servers (API)

Alle Adressen nur unter `127.0.0.1:3000`.

| Methode und Pfad | Eingabe | Antwort |
|---|---|---|
| `GET /` | – | Oberfläche |
| `GET /api/status` | – | JSON: `modell`, `modellErreichbar`, `kontext`, `sttModell`, `sttErreichbar`, `vorgaben`, `vorgabeStandard`, `regionen`, `rechtsgebiete`, `referenz` |
| `POST /api/transkribieren` | Audio als Rohdaten, Kopfzeile `X-Dateiname` | `{"text": …}` · 400 Format · 409 keine Spracherkennung · 413 zu groß/zu lang · 502 Fehler der Spracherkennung · 504 Zeitgrenze |
| `POST /api/strukturieren` | `{"transkript", "datum"}` | NDJSON-Stream · 400 leer · 409 Anweisung fehlt |
| `POST /api/gutachten` | `{"befunde":[{"name","text"}], "vorgabe", "region", "rechtsgebiet", "referenz": true/false}` | NDJSON-Stream · 400 · 409 Vorgabe fehlt · 413 zu lang für Kontext |
| `POST /api/word` | `{"text"}` | `.docx` |
| `POST /api/referenz/vorbereiten` | – | 202, Vorbereitung startet neu |

---

## 11. Einstellungen (`.env`)

| Name | Standard | Bedeutung |
|---|---|---|
| `LLM_URL` | `http://localhost:1235/v1` | Modell-Server |
| `LLM_MODEL` | `qwen/qwen3.5-9b` | Sprachmodell |
| `LLM_API_KEY` | leer | nur falls der Modell-Server einen Schlüssel verlangt |
| `LLM_TEMPERATURE` | `0.4` | niedriger = näher an den Unterlagen |
| `PORT` | `3000` | Adresse der App |
| `VORGABE_DATEI` | `anleitung-orthopaedisches-gutachten.md` | Standard-Vorgabe |
| `STT_URL` | `http://127.0.0.1:8090/v1` | eigene Spracherkennung (Whisper) |
| `STT_MODEL` | leer | meist leer (siehe [Abschnitt 6](#spracherkennung)) |
| `TRANSKRIPTION_ZEITGRENZE_MS` | `1800000` (30 min) | wie lange auf die Abschrift gewartet wird |
| `EMBED_MODEL` | `text-embedding-nomic-embed-text-v1.5` | Embedding-Modell |
| `EMBED_URL` | = `LLM_URL` | falls das Embedding-Modell woanders läuft |
| `REFERENZ_ABSCHNITTE` | `6` | Anzahl Buchstellen pro Gutachten |

Für den Whisper-Server (Umgebungsvariablen, optional): `WHISPERX_MODELL` (`large-v3-turbo`), `WHISPERX_GERAET` (`cpu`/`cuda`), `WHISPERX_TYP` (`int8`), `WHISPERX_PORT` (`8090`), `WHISPERX_VAD` (`1`/`0`).

---

## 12. Datenschutz und Sicherheit

- **Alles lokal.** App-Server und Whisper-Server hören nur auf `127.0.0.1`, also nicht im Netzwerk erreichbar. Es gehen keine Daten ins Internet.
- **Nichts wird gespeichert.** Hochgeladene Texte und Audio bleiben im Arbeitsspeicher. Audio liegt nur für die Abschrift kurz als temporäre Datei vor. Protokolliert werden nur Anzahl, Größe, Dauer und Token-Schätzung, nie Inhalte oder Dateinamen.
- **Keine Denkinhalte im Browser.** Nur deren Länge.
- **Pfadschutz.** Vorgaben und Regionsmodule werden nur aus ihren Ordnern gelesen (Dateiname wird bereinigt).
- **Repository:** nur erfundene Testdaten. `.env`, `daten/privat/`, `referenz/`, `ergebnisse/` stehen in `.gitignore`. `testlauf.js` verweigert den Ordner `daten/privat`.
- **Hinweis** „Prototyp – nur Testdaten. Kein Ersatz für ärztliche Beurteilung.“ ist immer sichtbar; jede Word-Datei trägt den KI-Hinweis.
- Für echte Gesprächsaufnahmen braucht es eine eigene, ausdrückliche Einwilligung.

---

## 13. Tests

| Test | Befehl | Prüft |
|---|---|---|
| Server und Regeln | `node --test "tests/*.test.js"` | 19 Tests: Datumsregel, Dokumentname, Voxtral-Erkennung, Rückfall Chat-Schnittstelle, zu lange Aufnahme (413), Zeitgrenze (504), Whisper-Server erreichbar/Text/Fehler, LM Studio ohne Audio, Strukturieren (Stream, `length`, leer), Gutachten-Stream |
| Oberfläche | `python tests/entwicklung/ui_untersuchung_test.py` (Playwright) | 6 Abläufe: mit/ohne Spracherkennung, Abbruch und `length` sperren „Übernehmen“, Änderung nach Übernehmen, Neuaufbau der Liste während des Strukturierens |
| Ganzer Lauf | `node testlauf.js daten/beispiel-befunde-spg` | Testfall ohne Oberfläche, Ergebnis in `ergebnisse/` |

Die Tests nutzen einen **Ersatz-Modellserver** (`tests/hilfe.js`, `tests/entwicklung/ersatz-modellserver.js`) und brauchen weder LM Studio noch Whisper.

---

## 14. Bekannte Grenzen der Light-Version

| Grenze | Folge | Geplant für |
|---|---|---|
| ~~Keine PDFs~~ | in der Vollversion umgesetzt | – |
| Keine Sprechertrennung | Modell verwechselt teils Arzt- und Patientenangaben | Vollversion: prüfen (pyannote ist durch die App-Steuerung blockiert) |
| ~~Strukturieren mit „Nachdenken“~~ | in der Vollversion abgeschaltet | – |
| Strukturier-Anweisung ist Entwurf | fachlich nicht freigegeben | ärztliche Freigabe |
| Ohne Region kein Zahlenvorschlag | `[TABELLENWERT PRÜFEN]`; Hinweis in der Oberfläche (Vollversion) | – |
| Kontext-Schätzung grob (3 Zeichen/Token) | selten falscher Alarm oder knapper Platz | ggf. Tokenizer des Modells |
| Kleinere Punkte | Fehlererkennung „context/token“ zu breit; Datumsfeld nimmt beliebigen Text; „Entfernen“ stoppt laufendes Strukturieren nicht | Vollversion |
| Zwei Programmversionen im Team | Max' Version (Ollama, Prüfbericht, kompakte Module) und diese Version laufen getrennt | Zusammenführung |

**Beobachtungen aus dem Test vom 28.11.2026** (echter, anonymisierter Fall, nur lokal): Aufbau, Zeitachse, Quellen und wörtliche Messwerte gut; keine erfundenen Zahlen. Schwächen: Zuordnung Arzt/Patient, doppelte Diagnose, ICD-Code ohne Quelle, ein Widerspruch (Behandlung „abgeschlossen“ vs. fortbestehende Beschwerden) nicht erkannt, kein Invaliditätsvorschlag ohne gewählte Region.

---

## 15. Entscheidungen und ihre Gründe

| Entscheidung | Grund |
|---|---|
| Node.js ohne npm-Pakete, eine HTML-Datei | Einfach zu starten, nichts zu installieren, Projektregel |
| Lokal statt Cloud | Gesundheitsdaten verlassen den Rechner nicht |
| qwen3.5-9b statt qwen3.8-27b | 27B auf dem Team-PC ca. zehnmal langsamer (3 statt 31 Token/s) |
| Kontextlänge 65.536 | Mit 16.384 lieferte das Modell bei langen Akten keinen Text |
| Kontext-Vorprüfung + Abbruchgrund | Statt leerer Ergebnisse eine verständliche Meldung |
| Untersuchung mit Prüfschritt | Ungeprüftes Transkript darf nicht ins Gutachten |
| Datum aus der Audiodatei | Untersuchungsdatum ohne Eintippen, im Feld änderbar |
| Eigener Whisper-Server | LM Studio nimmt kein Audio an |
| faster-whisper statt volles WhisperX | App-Steuerung blockiert scikit-learn-DLLs |
| Audio per `node:http` statt `fetch` | `fetch` bricht nach 5 Minuten ohne Antwort ab |
| Regionsmodule gezielt laden | Weniger Token, schneller, passendere Werte |
| Fachliteratur über Embeddings | Ganzes Buch passt nicht in den Kontext; nur passende Stellen mit Seitenangabe |
| `.bat`-Dateien vermieden | Windows blockiert heruntergeladene Batch-Dateien (Smart App Control) |

---

## 16. Ausblick: Vollversion

Geplant (Reihenfolge noch offen):

1. **PDF → Text:** Text-PDFs direkt auslesen; gescannte Seiten über das Bild-Sprach-Modell qwen3.5-9b ablesen, mit Prüfschritt wie beim Audio.
2. **Strukturieren ohne Nachdenken** (schneller).
3. **Zusammenführung mit Max' Version** (Prüfbericht, kompakte Module, Ollama-Unterstützung).
4. **Sprechertrennung** prüfen.
5. **Test auf RunPod** als Simulation eines lokalen KI-Servers (gleiche OpenAI-kompatible Schnittstelle, nur andere `LLM_URL`/`STT_URL`). Achtung: Dort nur erfundene Testdaten verwenden, da die Daten dann den eigenen Rechner verlassen.
6. Kleinere Punkte aus [Abschnitt 14](#14-bekannte-grenzen-der-light-version).

---

## 17. Neu in der Vollversion

### 17.1 Zwei Arten von Modell-Servern

| | LM Studio / Bionic / vLLM | Ollama (z. B. RunPod) |
|---|---|---|
| Erkennung | Standard | `GET <Server>/api/version` antwortet mit `{"version": …}` (oder `LLM_BACKEND=ollama`) |
| Chat-Adresse | `<LLM_URL>/chat/completions` (SSE) | `<Server>/api/chat` (eine JSON-Zeile je Stück) |
| Kontextlänge | wird beim Laden des Modells eingestellt und aus `/api/v0/models` gelesen | wird **bei jeder Anfrage** als `options.num_ctx = LLM_KONTEXT` mitgeschickt |
| Nachdenken aus | `reasoning_effort: "none"` (an LM Studio getestet: 0 Denk-Token) | `think: false` (lehnt das Modell das ab, wird ohne wiederholt) |
| Bilder | `{"type":"image_url","image_url":{"url":"data:…"}}` | `images: ["<base64>"]` an der Nachricht |
| Denkinhalt | `reasoning_content` | `message.thinking` |

Funktionen in `server.js`: `backendArt()` (Erkennung, 30 s zwischengespeichert), `modellAnfrage()` (baut die Anfrage), `sendeModellAnfrage()`, `fragModell()` (ganze Antwort, für Hilfsschritte), `streameModell(…, {denken})`.

**Nachdenken:** Gutachten mit Nachdenken (bessere Begründung), Strukturieren und PDF-Ablesen ohne (reine Ordnungs- bzw. Abschreibaufgaben, spart Minuten).

### 17.2 PDF → Text

```
PDF ──► pdf.js im Browser ──► je Seite:
          Textebene ≥ 40 Zeichen? ── ja ──► Text direkt
                                   └ nein ─► Seite als JPEG (max. 1600 px breit)
                                             ──► POST /api/pdf-seite ──► Bild-Sprach-Modell
          ──► „## Seite N“ … in Prüfbereich ──► „Übernehmen“ ──► Dokument
```

- pdf.js 4.10.38 (Mozilla, Apache-2.0) liegt als Datei in `public/vendor/` und wird unter `/vendor/…` ausgeliefert (nur `.mjs`-Dateien aus diesem Ordner).
- `POST /api/pdf-seite` `{bild: "data:image/jpeg;base64,…", seite}` → `{text}`. Höchstens 15 MB pro Seite. Modell: `VISION_MODEL`, sonst `LLM_MODEL`.
- Anweisung: `grundlagen/hilfen/pdf-seite-ablesen.md` (**Entwurf**): wortgetreu abschreiben, `[UNKLAR: …]`, keine Ergänzungen.
- Seitenreihenfolge bleibt erhalten; jede Scan-Seite ist eine eigene Anfrage; „Entfernen“ bricht ab.
- „Gutachten erstellen“ ist gesperrt, solange ein PDF gelesen wird oder nicht übernommen ist.

### 17.3 Prüfbericht (`pruefung.js`, `POST /api/pruefen`)

Übernommen aus Max' Version (`kern.js`, Framework Teil A7), angepasst:
- Muster (in dieser Reihenfolge): Neutral-Null-Wert, Datum, Uhrzeit, ICD-Code, Zahl. Dokumentverweise, Abschnitts-/Listennummern und Seitenangaben werden vorher ausgeblendet.
- Status je Wert: **belegt** (in einem Dokument; bei Verweis „Dok. N“ im genannten), **andere Quelle** (in einem anderen Dokument als angegeben), **aus Referenz** (nur in den zugeschalteten Regionsmodulen), **nicht gefunden**.
- Warnungen: Verweis auf nicht vorhandenes Dokument, Denktext `<think>` im Entwurf. Gezählt werden `[FEHLT`, `[UNKLAR`, `[TABELLENWERT PRÜFEN]`.
- Nicht übernommen: Max' Gliederungsprüfung und das Verbot von Bewertungszahlen – beides gehört zu seiner Vorgabe; unsere Standard-Vorgabe erlaubt einen begründeten Vorschlag.
- Grenze: Zahlen aus den Buchstellen der Fachliteratur erscheinen als „nicht gefunden“.

### 17.4 Neue Einstellungen

| Name | Standard | Bedeutung |
|---|---|---|
| `LLM_BACKEND` | leer (automatisch) | `openai` oder `ollama` erzwingen |
| `LLM_KONTEXT` | `65536` | Kontextlänge für Ollama |
| `VISION_MODEL` | = `LLM_MODEL` | Modell für gescannte PDF-Seiten |
| `GUTACHTEN_DENKEN` | `an` | Nachdenken beim Gutachten `an`/`aus`. Für `qwen3.8:27b` über Ollama/RunPod `aus`: Mit Nachdenken beendet das Modell lange Entwürfe nach ca. 21.000 erzeugten Token mitten im Satz (unabhängig von `num_ctx`, `num_predict` und spekulativem Dekodieren; Test 28.11.2026). Endet ein Entwurf mitten im Satz, zeigt die Seite eine Warnung (`mittenImSatz` im Ende-Ereignis). |

### 17.5 Tests (Vollversion)

- `node --test "tests/*.test.js"`: 35 Tests, neu u. a. Ollama-Stream mit `num_ctx` und ohne Denkinhalt, `think:false`, `reasoning_effort:"none"`, Kontextlänge aus `LLM_KONTEXT`, PDF-Seite (LM Studio und Ollama), `/vendor`-Schutz, Prüfbericht (7 Fälle).
- `python tests/entwicklung/ui_vollversion_test.py`: gemischtes PDF (Textseite + Scan-Seite) in richtiger Reihenfolge, Sperre bis „Übernehmen“, Prüfbericht nach dem Entwurf, Regionshinweis.
