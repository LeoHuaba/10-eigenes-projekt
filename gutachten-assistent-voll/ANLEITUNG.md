# Anleitung: Gutachten-Assistent (lokal)

> Prototyp für den AKKI Hackathon 2026 – nur Testdaten. Kein Ersatz für ärztliche Beurteilung.

Der Gutachten-Assistent ist eine lokale Website. Er erstellt aus Befund-Dateien (`.md`, `.txt`) und Aufnahmen des Arzt-Patienten-Gesprächs einen **Entwurf** für ein unfallchirurgisch-orthopädisches Gutachten nach Aktenlage. Das Sprachmodell (Qwen 3.5 9B, über Bionic / LM Studio) läuft **lokal** auf dem eigenen Rechner. Es verlassen keine Daten den Rechner.

---

## 1. Was die App kann

1. Dateien in die Seite ziehen: Befunde, Arztbriefe, OP-Berichte (`.md`, `.txt`) und Gesprächsaufnahmen (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.webm`, `.flac`).
2. **Aktuelle Untersuchung per Audio:** Eine Aufnahme der Untersuchung (Gespräch und diktierte Befunde) hineinziehen. Es öffnet sich ein Prüfbereich (Details in Abschnitt 1a). Erst nach **„Übernehmen“** zählt sie als Dokument „Aktuelle Untersuchung vom TT.MM.JJJJ (Diktat, ärztlich geprüft)“.
3. Unter **„Vorgabe für das Modell“** die gewünschte Vorgabe wählen (siehe Abschnitt 5) und auf **„Gutachten erstellen“** klicken. Der Text erscheint nach und nach (je nach Modell einige Minuten).
4. Den Entwurf direkt in der App bearbeiten oder über **„Vorschau“** formatiert ansehen.
5. Mit **„Als Word herunterladen“** als echte Word-Datei (`.docx`) speichern: A4, Überschriften, Fließtext im Blocksatz, Messwert-Tabellen und unten auf jeder Seite der Prototyp-Hinweis mit Seitenzahl. Alternativ **„Als .md herunterladen“** oder **„Kopieren“**. Oben im Dokument steht automatisch ein Hinweis, dass es ein KI-Entwurf ist.

Befunde, Aufnahmen, Transkripte und Gutachten werden **nicht gespeichert und nicht protokolliert**. Im Protokoll steht nur, wie viele Dokumente bzw. wie viele KB Audio verarbeitet wurden.

Hinweis: Die Spracherkennung trennt die Sprecher nicht. Das Transkript enthält deshalb keine Kennzeichnung, wer gesprochen hat.

### 1a. Aktuelle Untersuchung per Audio

1. **Audiodatei hineinziehen** (mp3, wav, m4a, ogg, webm, flac). Das **Untersuchungsdatum** wird aus dem Datum der Datei übernommen; fehlt es oder liegt es in der Zukunft, steht dort das heutige Datum. Im Feld änderbar.
2. Die Spracherkennung (Whisper) erstellt das **Transkript**. Es steht im Prüfbereich und lässt sich korrigieren.
3. **„Strukturieren“**: Das Sprachmodell ordnet das Transkript in vier Teile – Angaben der untersuchten Person, ärztliche Befunde, Messwerte (Tabelle, Zahlen wörtlich wie diktiert), unklare Stellen (`[UNKLAR: …]`).
4. **Prüfen und korrigieren**, vor allem die Messwerte und die unklaren Stellen.
5. **„Übernehmen“** – erst jetzt geht die Untersuchung ins Gutachten. Mit „Bearbeiten“ lässt sie sich später ändern und erneut übernehmen (es entsteht kein zweites Dokument).

Solange eine Untersuchung nicht übernommen ist, ist „Gutachten erstellen“ gesperrt.

**Ohne Spracherkennung:** Mit **„Untersuchung ohne Audio: Transkript einfügen“** lässt sich ein Diktat als Text einfügen, z. B. aus der Spracheingabe von Bionic. Danach gleicher Ablauf ab Schritt 3.

**Die Anweisung für das Strukturieren** steht in `grundlagen/hilfen/aktuelle-untersuchung-strukturieren.md` und ist ein **ENTWURF**, der ärztlich geprüft und freigegeben werden muss.

**Warum nicht Voxtral in LM Studio?** LM Studio nimmt über seine Schnittstelle keine Audiodaten an (getestet am 27.11.2026: nur Text und Bilder). Voxtral lässt sich dort zwar laden, die App kann es aber nicht nutzen. Deshalb läuft die Spracherkennung als eigenes kleines Programm daneben (Abschnitt 1b).

### 1b. Spracherkennung einrichten (WhisperX, einmalig)

WhisperX läuft neben LM Studio auf dem Prozessor und braucht keinen Grafikspeicher. Alles bleibt auf dem Rechner.

1. **WhisperX** ist in der Python-Umgebung `C:\Users\<Name>\whisperx-env` installiert (`pip install whisperx`).
2. **ffmpeg installieren** (optional; das Startprogramm nutzt faster-whisper aus whisperx-env, das Aufnahmen auch ohne ffmpeg liest). In cmd:
   `winget install Gyan.FFmpeg`
   Danach das cmd-Fenster schließen und neu öffnen.
3. **Spracherkennung starten:** Im Projektordner `cmd` in die Adresszeile des Explorers tippen, dann:
   ```
   %USERPROFILE%\whisperx-env\Scripts\python.exe werkzeuge\whisperx_server.py
   ```
   Beim ersten Start lädt WhisperX das Modell `large-v3-turbo` (ca. 1,6 GB) – das dauert einige Minuten. Warten bis „Spracherkennung (Whisper) läuft“ erscheint. Das Fenster offen lassen.
4. In der `.env` stehen bereits:
   ```
   STT_URL=http://127.0.0.1:8090/v1
   TRANSKRIPTION_ZEITGRENZE_MS=1800000
   ```
   Dann die App in einem **zweiten** cmd-Fenster wie gewohnt starten. Oben steht „✓ Spracherkennung erreichbar: whisper“.

*Alternative ohne Python:* whisper.cpp (`whisper-bin-x64.zip` aus https://github.com/ggml-org/whisper.cpp/releases/download/v1.8.2/whisper-bin-x64.zip) mit
`whisper-server.exe -m ggml-large-v3-turbo-q5_0.bin -l de --host 127.0.0.1 --port 8090 --inference-path /v1/audio/transcriptions --convert`.

**Dauer:** Auf dem Prozessor braucht eine Aufnahme grob ein Viertel bis die Hälfte ihrer Länge. Die App wartet höchstens 30 Minuten (`TRANSKRIPTION_ZEITGRENZE_MS`).

---

### 1c. PDF-Unterlagen (auch gescannt)

PDF hineinziehen. Seiten mit Text werden direkt übernommen. Gescannte Seiten liest das Sprachmodell als Bild ab (qwen3.5-9b kann Bilder lesen), Seite für Seite – grob 30–90 Sekunden pro Scan-Seite. Das Ergebnis erscheint in einem Prüfbereich; erst nach **„Übernehmen“** zählt es als Dokument. Abgelesene Seiten sind mit „(Scan, vom Modell abgelesen – bitte prüfen)“ gekennzeichnet, unsichere Stellen mit `[UNKLAR: …]`. Zahlen und Daten immer am Original prüfen.

### 1d. Automatischer Prüfbericht

Nach jedem Entwurf prüft das Programm (ohne KI) jede Zahl, jedes Datum, jeden ICD-Code und Neutral-Null-Wert: Steht er wörtlich in den Unterlagen? Im angegebenen Dokument? Oder stammt er aus den Orientierungswerten der gewählten Region? Auffällige Werte werden mit Zeile aufgelistet. Die Prüfung findet nicht alle Fehler und ersetzt nicht die Kontrolle am Original.

### 1e. Test auf RunPod (Ollama)

Die App läuft unverändert auf dem eigenen PC; nur das Sprachmodell läuft auf RunPod.
1. Auf RunPod Ollama starten und das Modell laden (z. B. `ollama pull qwen3.5:9b` oder ein größeres Modell). Für gescannte PDFs braucht es ein Modell, das Bilder lesen kann.
2. SSH-Tunnel vom PC zum Pod öffnen (wie in Max' Anleitung), z. B. `ssh -N -L 11435:localhost:11434 root@<pod-adresse> -p <port>`.
3. In der `.env`:
   ```
   LLM_URL=http://127.0.0.1:11435/v1
   LLM_MODEL=qwen3.5:9b
   LLM_KONTEXT=65536
   ```
   Die App erkennt Ollama selbst und schickt die Kontextlänge bei jeder Anfrage mit. Oben steht dann die Kontextlänge aus `LLM_KONTEXT`.
4. Spracherkennung (Whisper) und Fachliteratur-Suche laufen weiter lokal. Für die Fachliteratur braucht Ollama ein Embedding-Modell (`ollama pull nomic-embed-text`, dann `EMBED_MODEL=nomic-embed-text`) – oder `EMBED_URL=http://localhost:1235/v1` lässt sie bei LM Studio auf dem PC.

**Achtung:** Auf RunPod verlassen die Unterlagen den eigenen Rechner. Nur Daten verwenden, für die eine Einwilligung zur Online-Verarbeitung vorliegt, oder erfundene Fälle.

## 2. Was man braucht

| Was | Wofür |
|---|---|
| Bionic / LM Studio mit dem Modell `qwen/qwen3.5-9b`, Server auf Port 1235, **Kontextlänge mind. 32.768** (empfohlen 65.536) | Schreibt das Gutachten |
| WhisperX (Abschnitt 1b) | Transkribiert Gesprächsaufnahmen |
| Embedding-Modell `text-embedding-nomic-embed-text-v1.5` im Modell-Server | Macht die Fachliteratur durchsuchbar (wird automatisch geladen) |
| Node.js ab Version 20 | Startet die App |
| Ein Browser | Zum Bedienen der App |

Der Modell-Server muss unter `http://localhost:1235/v1` laufen. Einen API-Schlüssel braucht er nicht.

---

## 3. Einmalige Einrichtung (Windows)

1. **Node.js installieren:** auf **nodejs.org** die Version „LTS“ herunterladen und den Installer durchklicken.
2. **Ordner ablegen:** die ZIP-Datei entpacken, z. B. nach `Dokumente\gutachten-assistent`.
3. **Einstellungen prüfen:** Die Datei `.env` im Ordner enthält:

```
LLM_URL=http://localhost:1235/v1
LLM_MODEL=qwen/qwen3.5-9b
PORT=3000
VORGABE_DATEI=anleitung-orthopaedisches-gutachten.md
STT_MODEL=
```

- `STT_URL`: Adresse der eigenen Spracherkennung (Whisper, Abschnitt 1b), z. B. `http://127.0.0.1:8090/v1`.
- `STT_MODEL`: meist leer. Ohne `STT_URL` sucht die App ein Modell mit „voxtral“ im Modell-Server (funktioniert nur mit Servern, die Audio annehmen – nicht LM Studio).
- `TRANSKRIPTION_ZEITGRENZE_MS`: wie lange die App auf die Spracherkennung wartet (Standard 15 Minuten).
- `LLM_MODEL`: Name des Modells, genau wie im Modell-Server angezeigt. Zum Vergleich kann hier ein anderes Modell stehen, z. B. `qwen/qwen3.8-27b` (auf diesem PC aber etwa zehnmal langsamer).
- `.env` mit dem **Editor** öffnen (Rechtsklick → „Öffnen mit“ → Editor). Beim Speichern darauf achten, dass der Name `.env` bleibt und nicht `.env.txt` wird (im Speichern-Dialog „Alle Dateien“ wählen). Änderungen wirken erst nach einem Neustart der App.
- `.env` wird **nie** auf GitHub hochgeladen.

---

## 4. App starten

1. In Bionic / LM Studio prüfen, dass der Server läuft (Port 1235) und **Qwen 3.5 9B von Hand geladen** ist, mit einer Kontextlänge von mindestens 32.768 (empfohlen 65.536). Andere Modelle (z. B. das 27B-Modell) entladen.
2. Im Explorer den Ordner `gutachten-assistent` öffnen, oben in die **Adresszeile** klicken, `cmd` eintippen und Enter drücken.
3. Im schwarzen Fenster eingeben und Enter drücken:
   ```
   node --env-file=.env server.js
   ```
   Es erscheint „Gutachten-Assistent läuft: http://localhost:3000“ und darunter das verwendete Modell.
4. Im Browser **http://localhost:3000** öffnen.
5. Oben auf der Seite steht, ob **Modell** und **Spracherkennung** erreichbar sind, ob die Vorgabe bereit ist und mit welcher **Kontextlänge** das Modell geladen ist. Alles sollte grün sein.

Beenden: das schwarze Fenster schließen. Das Fenster muss offen bleiben, solange die App benutzt wird.

**Während ein Gutachten entsteht**, zeigt die Seite zuerst „Modell überlegt …“: Qwen denkt vor dem Schreiben nach, das Textfeld bleibt dabei leer. Danach erscheint der Text nach und nach („Modell schreibt …“).

---

## 5. Die Vorgaben für das Modell (Ordner `grundlagen/`)

Auf der Seite wählt ihr über **„Vorgabe für das Modell“**, nach welcher Anweisung das Gutachten geschrieben wird. Jede `.md`-Datei im Ordner `grundlagen/` erscheint dort automatisch. Welche vorausgewählt ist, steht in `.env` unter `VORGABE_DATEI`.

| Vorgabe | Datei | Kurz |
|---|---|---|
| **Grundlagen der Begutachtung** (Standard) | `anleitung-orthopaedisches-gutachten.md` | Rolle, Grundregeln, Rechtsgebiet bestimmen, Gliederung mit Untersuchung und Beweisfragen, Schema der Kausalitätsprüfung mit Für-/Wider-Tabelle. Zu MdE / GdB / Invalidität / Leistungsvermögen ein **begründeter Vorschlag**; konkrete Werte nur aus bereitgestellten Tabellen, sonst `[TABELLENWERT PRÜFEN]`. Marker: `[FEHLT: …]`, `[RÜCKFRAGE: …]`, `[ÄRZTLICHE BEWERTUNG ERFORDERLICH]`, `[ZUSATZGUTACHTEN: …]`. |
| **Gutachten nach Aktenlage** (von Max) | `gutachten-nach-aktenlage.md` | 10 Regeln, 13 Abschnitte, **Fließtext** in ganzen Sätzen wie in einem ärztlichen Gutachten (Stichpunkte nur bei der Liste der Unterlagen, Tabellen nur für Bewegungs- und Umfangmaße). **Keine** Bewertung: dort steht `[gutachterliche Festlegung erforderlich]`. Fehlendes als `[fehlt in den Unterlagen]`, Widersprüche als „Widerspruch:“. |

**Überarbeitung vom 27.11.2026 (nach dem ersten Test mit Qwen 3.5 9B):** Beide Vorgaben haben zusätzliche Regeln zur Genauigkeit bekommen, weil das Modell Messwerte umgeschrieben, Differenzen und Prozentwerte berechnet, ICD-Codes und Beweisfragen erfunden, Patientenangaben als Akten ausgegeben, nicht mitgegebene Literatur zitiert und den Widerspruch beim Unfalltag übersehen hatte. In „Grundlagen der Begutachtung“ steht dafür ein neuer Abschnitt 0 („Vorrang: Genauigkeit vor Vollständigkeit“) mit Arbeitsschritten vor dem Schreiben, ein Unterabschnitt „Widersprüche zwischen den Unterlagen“ und eine erweiterte Checkliste. In „Gutachten nach Aktenlage“ kamen die Regeln 11–17 dazu. Die Originale liegen unverändert in `grundlagen/archiv/` (dort werden sie nicht zur Auswahl angezeigt).

Zusätzlich gibt `.env` mit `LLM_TEMPERATURE=0.4` vor, dass das Modell weniger frei formuliert. Bei Wiederholungsschleifen den Wert etwas erhöhen (z. B. 0.6).

**Wichtig:**
- Beide Vorgaben sind Vorschläge und müssen **ärztlich geprüft** werden.
- Änderungen an den Dateien wirken sofort, ohne Neustart der App.
- Steht in einer Datei der Text „NOCH NICHT AUSGEFÜLLT“, erstellt die App mit dieser Vorgabe absichtlich kein Gutachten.

---

## 5b. Literatur nach Körperregion (Ordner `literatur/regionen/`)

Damit der Rechner nicht das ganze Framework verarbeiten muss, wählt ihr auf der Seite:

- **Körperregion:** Schulter/Oberarm, Ellenbogen/Unterarm, Hand, Hüfte/Oberschenkel, Knie/Unterschenkel, Sprunggelenk/Fuß, Wirbelsäule oder regionübergreifend. Geladen werden die **Messregeln und die Prüfliste** dieser Region (Teil C des Frameworks).
- **Orientierungswerte:** nur wenn das Rechtsgebiet klar ist – MdE (gesetzliche Unfallversicherung, R1), Invalidität (private Unfallversicherung, R2) oder GdB (Schwerbehindertenrecht, R5) für genau diese Region. Bei „keine (Rechtsgebiet unklar)“ werden keine Werte geladen.

Unter der Auswahl steht, was geladen wird und wie viel Platz es ungefähr braucht (z. B. Sprunggelenk + MdE: etwa 10.700 Token). Die Module werden wortgetreu hinter die gewählte Vorgabe gehängt. Ohne Auswahl wird nichts davon geladen.

**Hinweise:**
- Die Module stammen aus `reports/Framework Gutachten Agent Lehrbuchabgleich.md` im Team-Repository und wurden **wortgetreu** ausgeschnitten. Ändern bitte nur im Framework und danach neu zerlegen: `python werkzeuge/framework_zerlegen.py "<Pfad zum Framework>.md" literatur/regionen` (braucht Python).
- Die Module beziehen sich mit Abschnittsnummern auf die Gliederung **„Gutachten nach Aktenlage“** (13 Abschnitte). Mit dieser Vorgabe passen sie am besten. Bei „Grundlagen der Begutachtung“ steht ein kurzer Hinweis dabei, den inhaltlich passenden Abschnitt zu nehmen.
- Das allgemeine Modul K-0 (Mess- und Befundregeln für alle Regionen, rund 34.000 Token) ist absichtlich **nicht** dabei – zu groß für den Prompt.
- Die Verletzungsbild-Module (Teil D, z. B. Rotatorenmanschette, Meniskus, Achillessehne) sind noch nicht auswählbar.
- Ist eine Körperregion gewählt, sucht die App in der Fachliteratur (Abschnitt 5a) zusätzlich nach Stellen zu dieser Region.

---

## 5a. Fachliteratur als Referenz (Ordner `referenz/`)

Im Ordner `referenz/` liegt der Text von **„Die Ärztliche Begutachtung“** (Breuer, Fritze, Popa, Scholtysik, Seifert, Wich, 9. Auflage, Springer 2025), zerlegt in 1.998 Abschnitte mit Kapitel und gedruckter Seitenzahl.

So funktioniert es:
1. Beim **ersten Start** macht die App das Buch mit dem lokalen Embedding-Modell (nomic) durchsuchbar. Oben steht „Fachliteratur wird vorbereitet … %“. Das dauert einige Minuten und passiert nur einmal; danach ist es bei jedem Start sofort „bereit“.
2. Ist **„Fachliteratur als Referenz einbeziehen“** angehakt, sucht die App zu den hochgeladenen Unterlagen die passendsten Buchstellen (Standard: höchstens 6, einstellbar in `.env` unter `REFERENZ_ABSCHNITTE`) und gibt sie dem Modell mit, deutlich getrennt von den Unterlagen zum Fall.
3. Unter dem Knopf erscheint die Liste **„Dem Modell mitgegebene Buchstellen“** mit Kapitel und Seite. Das Modell soll sich darauf mit „(Breuer et al., S. …)“ beziehen.

**Wichtig:**
- Die Suche findet *ähnliche* Textstellen, nicht garantiert die richtige Tabelle. Jede Angabe aus dem Buch im Original nachprüfen.
- Die Buchstellen brauchen Platz im Kontext (bei 6 Stellen etwa 3.000 Token). Ist der Kontext knapp, lässt die App Stellen weg und sagt das.
- **Urheberrecht:** Das Buch ist geschützt. Der Ordner `referenz/` steht in `.gitignore` und darf nie hochgeladen oder weitergegeben werden. Nur mit eurer eigenen, lizenzierten Ausgabe nutzen.
- Meldet die Seite „Fachliteratur nicht bereit“, ist meist das Embedding-Modell nicht verfügbar: In Bionic prüfen, dass `text-embedding-nomic-embed-text-v1.5` vorhanden ist, dann „Fachliteratur erneut vorbereiten“ klicken.

---

## 6. Testdaten

Im Ordner `daten/` liegen nur **erfundene** Dokumente:

| Datei | Inhalt |
|---|---|
| `privat/` | Nur lokal: echte, anonymisierte Unterlagen zum Testen. Wird nie hochgeladen. |
| `beispiel-befunde/01-erstbericht-fiktiv.md` | Erstbericht: Sturz auf die rechte Hand, distale Radiusfraktur |
| `beispiel-befunde/02-op-und-verlauf-fiktiv.md` | Operation, Nachbehandlung, Kontrolle mit Bewegungsmaßen |
| `beispiel-befunde-spg/` | Testfall 2: Sprunggelenksfraktur Weber B mit anhaltenden Schmerzen, 3 Dokumente (Anamnese, Untersuchung, Röntgen). Mit absichtlich eingebautem Widerspruch beim Unfalltag. |
| `beispiel-gutachten-entwurf-fiktiv.md` | Ein so erzeugter Gutachten-Entwurf zum Vergleich |

Niemals echte Patientendaten verwenden.

### Was der Test gezeigt hat
- Dauer: knapp 2 Minuten für zwei Befunde.
- Quellenangaben, Lücken und Gliederung waren korrekt.
- Im ersten Versuch hat das Modell die Bewegungsmaße falsch zerlegt. Seit der Regel „Neutral-Null-Werte nie zerlegen“ stimmt die Tabelle.
- Das Modell rechnet manchmal Differenzen aus (z. B. „Einschränkung 20°“), obwohl es das nicht soll. **Solche Angaben immer nachprüfen.**
- Zweiter Testfall `beispiel-befunde-spg/` (Sprunggelenksfraktur, 3 Dokumente): Dort ist absichtlich ein Widerspruch eingebaut (Unfalltag 07.02. in der Anamnese, 08.02. im Röntgenbefund). Qwen hat ihn in einem Durchlauf gefunden, in einem anderen übersehen und dabei eine Angabe der falschen Quelle zugeordnet. **Die Ergebnisse schwanken von Durchlauf zu Durchlauf. Jeder Entwurf muss gegen die Originalbefunde geprüft werden.**
- Vergleich mit dem kleineren Modell `medgemma-4b`: deutlich schneller (ca. 1 Minute), aber es hat Angaben erfunden (Auftraggeber, ICD-Code, Händigkeit) und den Widerspruch übersehen. Für Gutachten nicht geeignet.
- Dauer mit Qwen 3.5 9B (Mac): 2–3 Minuten bei drei Befunden.
- Gemessen auf dem Windows-PC (32 GB Arbeitsspeicher, 8 GB Grafikspeicher): Qwen 3.5 9B etwa 31 Token pro Sekunde, Qwen 3.8 27B nur etwa 3 Token pro Sekunde. Deshalb ist 9B hier das Standardmodell.
- Beide Qwen-Modelle denken vor dem Schreiben nach. Dieses Nachdenken verbraucht Kontext: Mit 16.384 Token Kontext und den langen anonymisierten Unterlagen kam kein Text zustande.

Diese Ergebnisse stammen von Max' Tests auf dem Mac mit Qwen 3.5 9B und der Vorgabe „Gutachten nach Aktenlage“.

---

## 7. Auf GitHub hochladen

Unser Repository: https://github.com/LeoHuaba/10-eigenes-projekt (öffentlich!)

### Weg A: im Browser (ohne Terminal)
1. Repository öffnen → **„Add file“** → **„Upload files“**.
2. Diese Dateien und Ordner hineinziehen: `server.js`, `word.js`, `referenz.js`, `testlauf.js`, `ANLEITUNG.md`, `ANLEITUNG-FUER-CLAUDE.md`, `README.md`, `.env.example`, `.gitignore`, `public/`, `grundlagen/`, `daten/beispiel-befunde/`, `daten/beispiel-befunde-spg/`, `daten/QUELLEN.md`.
3. **Nicht** hochladen: `.env`, die Ordner `daten/privat/`, `ergebnisse/` und `referenz/` (Fachbuch, urheberrechtlich geschützt).
4. Unten auf **„Commit changes“** klicken.

### Weg B: mit dem Coding-Agenten (GitHub-Programm `gh`)
1. Einmal anmelden: im Terminal `gh auth login --hostname github.com --git-protocol https --web` eingeben, bei der Frage **Y** tippen, den achtstelligen Code im Browser eingeben und bestätigen.
2. Danach dem Agenten schreiben: *„Sichere den aktuellen Stand und lade ihn zu GitHub hoch. Prüfe vorher, dass keine .env dabei ist.“*

Mehr dazu in `GITHUB_ANLEITUNG.md`.

---

## 8. Wenn es hakt

| Was ihr seht | Was hilft |
|---|---|
| „Modell nicht erreichbar“ | Im Modell-Server den Server starten und das Modell laden. Modellname und Adresse in `.env` prüfen. |
| Im schwarzen Fenster steht das falsche Modell | `.env` wurde nicht richtig gespeichert (z. B. als `.env.txt`) oder die App nicht neu gestartet. Notlösung: vor dem Start `set "LLM_MODEL=qwen/qwen3.5-9b"` eingeben. |
| „Kontextlänge … empfohlen: mind. 32.768“ (gelb) | Modell im Modell-Server entladen und mit größerer Kontextlänge neu laden (empfohlen 65.536). |
| „Die Unterlagen sind zu lang für die eingestellte Kontextlänge“ | Wie oben: größere Kontextlänge laden, oder weniger bzw. kürzere Dokumente verwenden. Die längere Vorgabe „Grundlagen der Begutachtung“ braucht mehr Platz als „Gutachten nach Aktenlage“. |
| „Kontextlänge war erschöpft“ / Entwurf unvollständig | Das Modell hat beim Nachdenken und Schreiben den Platz aufgebraucht. Größere Kontextlänge laden und erneut erstellen. |
| Lange nur „Modell überlegt …“ | Normal: Qwen denkt vor dem Schreiben nach. Mit dem 9B-Modell etwa 1–3 Minuten. Mit dem 27B-Modell auf diesem PC deutlich länger. |
| „Vorgabe noch nicht ausgefüllt“ | Prüfen, ob die gewählte Datei im Ordner `grundlagen/` liegt und nicht den Text „NOCH NICHT AUSGEFÜLLT“ enthält. |
| `node` wird nicht erkannt | Node.js (LTS) von nodejs.org installieren, danach ein neues schwarzes Fenster öffnen. |
| Seite lädt nicht | Ist das schwarze Fenster mit `node --env-file=.env server.js` noch offen? |
| „Nur .md, .txt oder Audiodateien möglich“ | Befunde als `.md` oder `.txt` speichern. PDF und Word werden noch nicht gelesen. |
| „Keine Spracherkennung gefunden“ / „nicht erreichbar“ | WhisperX starten (Abschnitt 1b, Schritt 3) und `STT_URL` in der `.env` prüfen. Bis dahin „Transkript einfügen“ nutzen. |
| „LM Studio nimmt keine Audiodaten an“ | `STT_URL` fehlt in der `.env` – Abschnitt 1b. |
| „Aufnahme zu lang für die Spracherkennung“ | Aufnahme kürzen oder in Teilen (je unter ca. 30 Minuten) hochladen. |
| „Erst Untersuchung übernehmen oder entfernen“ | Im Prüfbereich „Übernehmen“ klicken oder die Untersuchung entfernen. |
| Transkription meldet Fehler | Läuft das WhisperX-Fenster? Ist ffmpeg installiert (Abschnitt 1b, Schritt 2)? |
| „Fachliteratur nicht bereit“ | Embedding-Modell `text-embedding-nomic-embed-text-v1.5` im Modell-Server verfügbar machen, dann „Fachliteratur erneut vorbereiten“. |
| Unpassende Buchstellen | Die Suche arbeitet nach Ähnlichkeit. Haken bei „Fachliteratur“ entfernen oder `REFERENZ_ABSCHNITTE` erhöhen. |

---

## 9. Aufbau des Projekts

| Datei | Wofür |
|---|---|
| `server.js` | Der Server: liefert die Seite aus, schickt Audio an die Spracherkennung und Befunde + Vorgabe an das Modell |
| `word.js` | Erstellt die Word-Datei (.docx) aus dem Entwurf |
| `untersuchung.js` | Datum und Dokumentname der aktuellen Untersuchung |
| `grundlagen/hilfen/` | Anweisung zum Strukturieren der Untersuchung (Entwurf, nicht in der Vorgaben-Auswahl) |
| `tests/` | Automatische Tests: `node --test "tests/*.test.js"` |
| `referenz.js` | Durchsucht die Fachliteratur mit dem lokalen Embedding-Modell |
| `referenz/` | Fachliteratur (nur lokal, urheberrechtlich geschützt, nie hochladen) |
| `literatur/regionen/` | Regionsmodule aus dem Framework (Messregeln, MdE/Invalidität/GdB je Region) |
| `werkzeuge/framework_zerlegen.py` | Zerlegt das Framework neu in Regionsmodule |
| `testlauf.js` | Testlauf eines Testfall-Ordners ohne Oberfläche, Ergebnis in `ergebnisse/` |
| `ANLEITUNG-FUER-CLAUDE.md` | Auftrag an den Coding-Agenten: einrichten, testen, Modelle vergleichen |
| `public/index.html` | Die Bedienoberfläche im Browser |
| `grundlagen/` | Vorgaben für das Modell (auf der Seite auswählbar) |
| `.env` / `.env.example` | Einstellungen (Adresse und Name des Modells) |
| `daten/` | Erfundene Testdaten; `daten/privat/` nur lokal (siehe `daten/QUELLEN.md`) |

**Hinweis zur Windows-Sicherheit:** Die „Intelligente App-Steuerung“ blockiert Teile von WhisperX (scikit-learn/pyannote). Das Startprogramm nutzt deshalb nur faster-whisper, den Spracherkennungs-Kern von WhisperX. Sprechertrennung (Arzt/Patient) ist damit vorerst nicht möglich.
