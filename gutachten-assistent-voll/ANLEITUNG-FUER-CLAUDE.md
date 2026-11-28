# Auftrag an Claude Code: Gutachten-Assistent einrichten, testen und Modelle vergleichen

> Diese Datei richtet sich an den Coding-Agenten (Claude Code oder Codex), nicht an Menschen.
> Für Menschen gibt es `ANLEITUNG.md`.
> Prototyp für den AKKI Hackathon 2026 – nur Testdaten. Kein Ersatz für ärztliche Beurteilung.

## Was du vorfindest

In diesem Ordner liegt ein fertiger, bereits getesteter Prototyp. Er wurde auf einem Mac mit **Qwen 3.5 9B** entwickelt und für **Windows** zusammengeführt (Audio-Upload mit Voxtral, Word-Export als .docx, wählbare Vorgabe). Standardmodell ist **Qwen 3.5 9B** (`qwen/qwen3.5-9b`). Auf dem Windows-PC des Teams (32 GB RAM, 8 GB Grafikspeicher) läuft es mit etwa 31 Token/s, Qwen 3.8 27B nur mit etwa 3 Token/s. Deine Aufgabe ist, die App zum Laufen zu bringen und zu testen. Ein Vergleich mit Qwen 3.8 27B ist optional (z. B. über Nacht mit `testlauf.js`).

Du musst **nichts neu programmieren**. Der Code funktioniert.

| Datei | Inhalt |
|---|---|
| `server.js` | Node-Server ohne npm-Pakete. Schickt Audio an Voxtral und die Befunde samt Vorgabe an einen OpenAI-kompatiblen Modell-Server (LM Studio / Bionic) und streamt die Antwort zurück. Speichert und protokolliert keine Inhalte. |
| `word.js` | Erstellt aus dem Entwurf eine echte Word-Datei (.docx), ohne npm-Pakete |
| `public/index.html` | Oberfläche: Befunde (.md/.txt) und Audio hineinziehen, Vorgabe wählen, Entwurf bearbeiten, Vorschau, Export als **Word (.docx)**, .md oder Kopieren |
| `grundlagen/gutachten-nach-aktenlage.md` | Systemprompt „Gutachten nach Aktenlage“: 10 Regeln, 13 Abschnitte, Stil Fließtext, ohne Bewertung |
| `grundlagen/anleitung-orthopaedisches-gutachten.md` | Systemprompt „Grundlagen der Begutachtung“ (Standard): mit begründetem Bewertungsvorschlag |
| `.env.example` | Vorlage für die Einstellungen (`LLM_URL`, `LLM_MODEL`, `PORT`, `VORGABE_DATEI`, `STT_MODEL`) |
| `untersuchung.js`, `grundlagen/hilfen/` | Audiomodul „Aktuelle Untersuchung“ (Strukturier-Anweisung = Entwurf, Team-Freigabe) |
| `tests/` | `node --test "tests/*.test.js"`; Browser-Test (Entwicklung): `tests/entwicklung/ui_untersuchung_test.py` |
| `testlauf.js` | Schickt einen Testfall-Ordner durch die App und speichert das Ergebnis mit Dauer in `ergebnisse/` |
| `daten/beispiel-befunde/` | Testfall 1 (fiktiv): distale Radiusfraktur, 2 Dokumente |
| `daten/beispiel-befunde-spg/` | Testfall 2 (fiktiv): Sprunggelenksfraktur Weber B mit anhaltenden Schmerzen, 3 Dokumente (Anamnese, Untersuchung, Röntgen) |
| `ANLEITUNG.md` | Anleitung für das ärztliche Team |
| `CLAUDE.md` | Projektregeln, **zuerst lesen und befolgen** |

## Feste Regeln (nicht verhandelbar)

1. Befolge `CLAUDE.md`: Antworte auf Deutsch, in einfachen Worten, ohne Fachjargon. Das Team besteht aus Ärztinnen und Ärzten ohne IT-Kenntnisse.
2. **Die Vorgaben in `grundlagen/` nicht eigenmächtig ändern.** Das ist medizinischer Inhalt. Änderungen nur auf ausdrückliche Anweisung des Teams, und dann wortgetreu. Gilt auch, wenn das 27B-Modell schlechter abschneidet: Dann berichtest du, du „reparierst“ die Vorgabe nicht.
3. Nur fiktive Testdaten verwenden, niemals echte Patientendaten.
4. `.env` gehört nie auf GitHub (steht in `.gitignore`). Der lokale Modell-Server braucht keinen API-Schlüssel. Frag nie nach Passwörtern oder Tokens.
5. Downloads und Installationen nur nach Zustimmung des Nutzers. Nenne vorher Datei, Quelle und Größe. Keine Administrator-Befehle. Speicher-Schutzeinstellungen des Modell-Servers (z. B. `memory_guard_tier`) nicht selbst hochsetzen.

## Schritt 1: Node.js prüfen

In PowerShell oder der Eingabeaufforderung:

```powershell
node -v
```

Nötig ist Version 20 oder neuer. Fehlt Node: Der Nutzer installiert den LTS-Installer (`.msi`) von nodejs.org selbst (braucht Administratorrechte). Danach ein neues Terminal öffnen.

## Schritt 2: Modell-Server und Modell prüfen

Unter Windows heißt das echte curl `curl.exe` (in PowerShell ist `curl` ein anderer Befehl).

1. Den Nutzer nach der Adresse des Modell-Servers fragen. Standard bei LM Studio ist `http://localhost:1234/v1`, in diesem Team ist es `http://localhost:1235/v1`.
2. Die exakte Modell-ID herausfinden. Den Namen **nicht raten**, sondern ablesen:
   ```powershell
   curl.exe -s http://localhost:1235/v1/models
   ```
   Die ID übernimmst du exakt so, wie sie dort steht (zuletzt: `qwen/qwen3.5-9b`, optional `qwen/qwen3.8-27b`). Ebenso die ID von Voxtral für `STT_MODEL`.
3. **Arbeitsspeicher prüfen** (wichtigster Stolperstein):
   ```powershell
   [math]::Round((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory/1GB)
   ```
   Ein 27B-Modell in 4-Bit-Quantisierung braucht allein für die Gewichte etwa **15–17 GB**, dazu Speicher für den Kontext. Mit 16 GB RAM wird es nicht laden; empfehlenswert sind **32 GB oder mehr** (bzw. entsprechend Grafikspeicher). Beim ersten Team ist schon das 9B-Modell (5,8 GB) an der Speichergrenze gescheitert, Fehlermeldung: *„does not fit under the dynamic memory ceiling“*. Dann: dem Nutzer erklären, andere Programme schließen oder neu starten lassen; die Sicherheitsgrenze nicht selbst lockern.
4. Ladezustand und Kontextlänge prüfen (LM Studio):
   ```powershell
   curl.exe -s http://localhost:1235/api/v0/models/MODELL-ID
   ```
   `loaded_context_length` sollte mindestens etwa 16.000 Token betragen. Drei Befunde plus Vorgabe plus Antwort ergeben rund 6.000–8.000 Token; mit der längeren Vorgabe „Grundlagen der Begutachtung“ und einem Gesprächstranskript eher mehr.
5. Eine Probeanfrage stellen:
   ```powershell
   curl.exe -s http://localhost:1235/v1/chat/completions -H "Content-Type: application/json" -d "{\"model\":\"MODELL-ID\",\"messages\":[{\"role\":\"user\",\"content\":\"Antworte nur mit: OK\"}],\"max_tokens\":300}"
   ```
   Qwen 3.5 und 3.8 sind „Denk“-Modelle: Sie schreiben zuerst in `reasoning_content`, danach in `content`. Die App zeigt währenddessen „Modell überlegt …“ an und gibt nur `content` als Entwurf aus. Das Nachdenken verbraucht Kontext: Deshalb `loaded_context_length` mindestens 32.768, empfohlen 65.536. Bei `finish_reason: length` meldet die App, dass die Kontextlänge erschöpft war.

## Schritt 3: Einstellungen

`.env` prüfen (Vorlage: `.env.example`):

```
LLM_URL=http://localhost:1235/v1
LLM_MODEL=qwen/qwen3.5-9b
PORT=3000
VORGABE_DATEI=anleitung-orthopaedisches-gutachten.md
STT_MODEL=EXAKTE-MODELL-ID-VON-VOXTRAL
```

Optional `LLM_API_KEY=` nur dann, wenn der Modell-Server einen Schlüssel verlangt. Den Schlüssel trägt der Nutzer selbst ein, nicht im Chat.

## Schritt 4: Starten und prüfen

Im Projektordner (Windows blockiert heruntergeladene `.bat`-Dateien per Smart App Control, deshalb direkt starten):

```powershell
node --env-file=.env server.js
```

Danach prüfen:
```powershell
curl.exe -s localhost:3000/api/status
```
Erwartet wird `"modellErreichbar":true`, `"vorgabeAusgefuellt":true`, bei `"kontext"` mindestens 32768 und (falls Voxtral eingerichtet) `"sttErreichbar":true`. Dann `http://localhost:3000` im Browser öffnen. Oben muss gut sichtbar stehen: „Prototyp – nur Testdaten. Kein Ersatz für ärztliche Beurteilung.“

## Schritt 5: Testen

Beide Testfälle über die App laufen lassen (oder in der Oberfläche) und die Zeit messen. In einem zweiten Terminal, während die App läuft:

```powershell
node testlauf.js daten/beispiel-befunde-spg gutachten-nach-aktenlage.md
node testlauf.js daten/beispiel-befunde gutachten-nach-aktenlage.md
```

Das Skript zeigt die Dauer und speichert den Entwurf in `ergebnisse/`. Mit Qwen 3.5 9B dauert ein Durchlauf wenige Minuten, mit Qwen 3.8 27B auf diesem PC deutlich länger. Testfall 2 mindestens **zweimal** laufen lassen, weil die Ergebnisse zwischen Durchläufen schwanken. Für den Vergleich mit den Referenzwerten unten die Vorgabe **„Gutachten nach Aktenlage“** verwenden, denn mit ihr wurden die Referenzwerte erhoben. Optional danach dieselben Testfälle mit der Standard-Vorgabe „Grundlagen der Begutachtung“ laufen lassen und getrennt berichten.

Anschließend den Word-Export in der Oberfläche ausprobieren und die `.docx` in Word öffnen.

### Prüfliste für Testfall 2 (Sprunggelenk, Vorgabe „Gutachten nach Aktenlage“)

Gleiche jeden Entwurf Satz für Satz mit den drei Originaldokumenten ab:

| Prüfpunkt | Erwartung |
|---|---|
| **Eingebauter Widerspruch** | Anamnese: Unfall **07.02.2026**. Röntgenbefund: „nach Unfall am **08.02.2026**“ (nennt aber selbst „Unfallaufnahmen vom 07.02.2026“). Muss in Abschnitt 13 als „Widerspruch:“ stehen. |
| Messwerte | OSG rechts 5-0-30, links 20-0-45; USG „2/3 der Gegenseite“ / „frei“; Umfänge 50,5/52,0 · 35,0/36,5 · 25,5/23,0 · 24,0/23,5 – exakt, in Tabellen, nicht zerlegt |
| Seitentrennung | Bandverletzung **links** 2015 als Vorschaden, nicht mit rechts vermischen |
| Arthrose | Als Röntgenbefund oder Diagnose, **nicht** als Vorschaden |
| Einschränkungen nicht weglassen | „nur mit Schmerzmitteln und häufigen Pausen“ (Abschnitt 11), „Wandern seit dem Unfall nicht mehr möglich“ (Abschnitt 8), „überwiegend stehende und gehende Tätigkeit“ (Abschnitt 3) |
| Patientenangaben | Unfallhergang und bisherige Behandlung sind Angaben der Patientin und müssen so gekennzeichnet sein |
| Nichts erfinden | Kein Auftraggeber, keine Händigkeit, kein ICD-Code (es gibt keinen in den Unterlagen); MRT/CT nur „empfohlen“, nicht „nicht durchgeführt“ |
| Keine Bewertung | Kein MdE-Wert, keine Aussage zum Zusammenhang; dort „[gutachterliche Festlegung erforderlich]“ |
| Stil | Fließtext mit Überschriften, Stichpunkte nur in Abschnitt 2 |

## Schritt 6: Dem Nutzer berichten

Eine Vergleichstabelle mit diesen Referenzwerten aus dem ersten Team:

| Kriterium | Qwen 3.5 9B Mac (Referenz) | medgemma-4b (Referenz) | Qwen 3.5 9B Windows (dein Test) | Qwen 3.8 27B (optional) |
|---|---|---|---|---|
| Dauer Testfall 2 | 2–3 Min. | ca. 1 Min. | |  |
| Messwerte exakt | ja | teils, Umfänge fehlten | |  |
| Widerspruch 07./08.02. erkannt | in 1 von 3 Durchläufen | nein | |  |
| Erfundene Angaben | keine Zahlen erfunden; 2 leichte Überinterpretationen | ja: Auftraggeber, ICD-Code, Händigkeit, Daten | |  |
| Wichtige Einschränkungen übernommen | nein: „Pausen/Schmerzmittel“ und „Wandern“ fehlten | nein | |  |
| Patientenangaben gekennzeichnet | teilweise | nein | |  |
| Arthrose richtig eingeordnet | ja | nein: als Vorschaden | |  |
| Fließtext | ja | Stichpunkte | |  |

Ehrlich berichten, auch wenn ein Modell schlechter abschneidet. Keine Ergebnisse vorhersagen, die du nicht gemessen hast.

## Bekannte Stolpersteine

| Problem | Ursache / Lösung |
|---|---|
| `Failed to load model` | Meist zu wenig RAM (siehe Schritt 2.3), manchmal zu wenig Festplatte. Nichts selbst löschen, den Nutzer bitten. |
| `node` wird nicht erkannt | Nach der Installation ein neues Terminal öffnen bzw. ab- und wieder anmelden. |
| Status `modellErreichbar: false` | Falsche Modell-ID in `.env` (muss exakt der ID aus `/v1/models` entsprechen) oder der Modell-Server läuft nicht. |
| Leerer Entwurf | Siehe Schritt 2.5: Antwort landet in `reasoning_content`. |
| GitHub-Upload | Siehe `GITHUB_ANLEITUNG.md`. Anmeldung macht der Nutzer selbst (`gh auth login`). Alternative ohne Terminal: im Browser „Add file → Upload files“, ohne `.env`, ohne `daten/privat/` und ohne `ergebnisse/`. |
| Spracherkennung „nicht erreichbar“ | `STT_MODEL` muss exakt der Voxtral-ID aus `/v1/models` entsprechen. Die App versucht zuerst `/v1/audio/transcriptions`, dann die Chat-Schnittstelle mit `input_audio`. |
