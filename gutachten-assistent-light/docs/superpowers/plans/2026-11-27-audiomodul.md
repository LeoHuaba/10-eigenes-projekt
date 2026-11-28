# Audiomodul „Aktuelle Untersuchung“ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eine hochgeladene Untersuchungsaufnahme wird lokal transkribiert, von Qwen in vier Teile strukturiert, ärztlich geprüft und erst dann als Dokument „Aktuelle Untersuchung vom TT.MM.JJJJ (Diktat, ärztlich geprüft)“ ins Gutachten übernommen.

**Architecture:** Neue Datei `untersuchung.js` mit den reinen Hilfsfunktionen (Datum, Dokumentname, Nachricht an das Modell). Das Streaming zum Modell wird aus `gutachten()` in `streameModell()` herausgelöst und von `/api/gutachten` und dem neuen `/api/strukturieren` gemeinsam genutzt. Die Oberfläche bekommt für Audiodateien einen Prüfbereich (Transkript → Strukturieren → Bearbeiten → Übernehmen) und als Rückfall ein Feld zum Einfügen eines Transkripts.

**Tech Stack:** Node.js ≥ 20 ohne npm-Pakete, Tests mit `node:test`; Oberfläche `public/index.html` (Vanilla JS); Bionic/LM Studio unter `http://localhost:1235/v1`; Voxtral Mini (3B) für Audio, Qwen 3.5 9B zum Strukturieren.

**Spec:** `docs/superpowers/specs/2026-11-27-audiomodul-design.md`

## Global Constraints

- Keine zusätzlichen npm-Pakete; Start weiter mit `node --env-file=.env server.js`.
- Audio, Transkript und Struktur werden nicht gespeichert und nicht geloggt (nur Größen/Anzahlen).
- Zahlen aus dem Diktat werden nie umgerechnet oder geglättet; Unklares wird als `[UNKLAR: …]` markiert.
- Untersuchungsdatum = Änderungsdatum der Audiodatei, wenn gültig, sonst heute; im Feld änderbar.
- Dokumentname exakt: `Aktuelle Untersuchung vom TT.MM.JJJJ (Diktat, ärztlich geprüft)`.
- Die Strukturier-Anweisung ist medizinischer Inhalt: eigene Datei, als ENTWURF gekennzeichnet, Freigabe durch das Team.
- Sichtbarer Hinweis bleibt: „Prototyp – nur Testdaten. Kein Ersatz für ärztliche Beurteilung.“

## Review Focus

1. Aufnahme länger als ca. 30 Minuten → Voxtral lehnt ab oder bricht ab → verständliche Meldung „Aufnahme zu lang, bitte kürzen oder teilen“, kein Hängen (Task 2).
2. Änderungsdatum der Datei fehlt, ist ungültig oder liegt in der Zukunft → heute (Task 1).
3. Zweimal „Übernehmen“ oder erneutes Strukturieren derselben Aufnahme → genau ein Dokument, das ersetzt wird, kein Duplikat (Task 4).
4. Spracherkennung nicht eingerichtet/nicht erreichbar → Einfügefeld erscheint, Strukturieren funktioniert trotzdem (Task 4).
5. Strukturieren läuft in die Kontextgrenze (`finish_reason: length`) → Meldung „unvollständig“, Übernehmen gesperrt bis zur Prüfung (Task 3).

---

### Task 0: Projekt unter Versionskontrolle

**Files:** Create: `.git` (lokal), Modify: `.gitignore`

- [ ] **Step 1:** `git init` im Projektordner; `.gitignore` prüft bereits `.env`, `daten/privat/`, `referenz/`, `ergebnisse/`.
- [ ] **Step 2:** Run `git status --short | grep -E "\.env$|privat|referenz"` → Expected: keine Ausgabe.
- [ ] **Step 3:** Commit `chore: Ausgangsstand Windows-Version`.

### Task 1: Hilfsfunktionen `untersuchung.js`

**Files:**
- Create: `untersuchung.js`
- Test: `tests/untersuchung.test.js`

**Interfaces:**
- Produces:
  - `untersuchungsDatum(lastModifiedMs: number|undefined, jetzt: Date = new Date()): string` → `"TT.MM.JJJJ"`
  - `dokumentName(datum: string): string`
  - `strukturNachricht(transkript: string, datum: string): string` (Nutzer-Nachricht an das Modell)
  - `ANWEISUNG_DATEI = 'grundlagen/hilfen/aktuelle-untersuchung-strukturieren.md'`

- [ ] **Step 1: Failing tests** in `tests/untersuchung.test.js`:
  - `untersuchungsDatum(Date.UTC(2026,10,20,10), new Date('2026-11-27T12:00:00Z'))` → `'20.11.2026'`
  - `untersuchungsDatum(undefined, new Date('2026-11-27T12:00:00Z'))` → `'27.11.2026'`
  - `untersuchungsDatum(NaN, …)` → `'27.11.2026'`
  - `untersuchungsDatum(Date.UTC(2027,0,1), new Date('2026-11-27T12:00:00Z'))` (Zukunft) → `'27.11.2026'`
  - `dokumentName('20.11.2026')` → `'Aktuelle Untersuchung vom 20.11.2026 (Diktat, ärztlich geprüft)'`
  - `strukturNachricht('Knie rechts null null hundertzwanzig', '20.11.2026')` enthält `'Untersuchungsdatum: 20.11.2026'` und den Transkripttext unverändert.
- [ ] **Step 2:** Run `node --test tests/` → Expected: FAIL (Modul fehlt).
- [ ] **Step 3:** `untersuchung.js` implementieren; Datum in Europe/Berlin formatieren (`toLocaleDateString('de-DE', {timeZone:'Europe/Berlin', day:'2-digit', month:'2-digit', year:'numeric'})`).
- [ ] **Step 4:** `grundlagen/hilfen/aktuelle-untersuchung-strukturieren.md` anlegen (ENTWURF, Team-Freigabe): Ausgabe genau vier Abschnitte `## 1. Angaben der untersuchten Person`, `## 2. Ärztliche Befunde`, `## 3. Messwerte` (Tabelle `Gelenk/Messstelle | Bewegung/Art | rechts | links`, Zahlen wörtlich wie diktiert, gesprochene Zahlwörter in Ziffern nur bei Eindeutigkeit, sonst `[UNKLAR: „…“]`), `## 4. Unklare Stellen`; nichts ergänzen, nichts werten, Konjunktiv für Patientenangaben, ausschließlich Deutsch. Liegt in Unterordner, erscheint daher nicht in der Vorgaben-Auswahl.
- [ ] **Step 5:** Run `node --test tests/` → Expected: PASS.
- [ ] **Step 6:** Commit `feat: Hilfsfunktionen und Strukturier-Anweisung (Entwurf) für Aktuelle Untersuchung`.

### Task 2: Transkription mit Voxtral absichern

**Files:**
- Modify: `server.js` (`transkribiere`, `status`)
- Test: `tests/server.test.js` (mit Ersatz-Modellserver auf freiem Port, `LLM_URL` per Umgebung)

**Interfaces:**
- Produces: `GET /api/status` liefert `sttModell` = `STT_MODEL` oder, falls leer, die erste Modell-ID, die `voxtral` enthält.
- `POST /api/transkribieren` unverändert (Rohdaten, Kopf `X-Dateiname`) → `{ text }` oder `{ fehler }`.

- [ ] **Step 1: Failing tests:**
  - Ersatzserver meldet Modelle `['qwen/qwen3.5-9b','mistralai/voxtral-mini-3b']`, `.env` ohne `STT_MODEL` → Status `sttModell === 'mistralai/voxtral-mini-3b'`, `sttErreichbar === true`.
  - Ersatzserver antwortet auf `/v1/audio/transcriptions` mit 415 und auf `/chat/completions` mit `{choices:[{message:{content:'Transkript'}}]}` → `/api/transkribieren` liefert `{text:'Transkript'}`.
  - Ersatzserver antwortet im Chat mit 400 und Fehlermeldung, die `context` oder `token` enthält → Antwort 413 mit `fehler` enthält `'zu lang'`.
- [ ] **Step 2:** Run `node --test tests/` → FAIL.
- [ ] **Step 3:** Automatische Voxtral-Erkennung in `status()` und `transkribiere()`; Kontextfehler auf 413 „Die Aufnahme ist zu lang für die Spracherkennung (ca. 30 Minuten). Bitte kürzen oder in Teilen hochladen.“ abbilden; Abbruch-Timeout 15 Minuten.
- [ ] **Step 4:** Run `node --test tests/` → PASS.
- [ ] **Step 5 (am echten Server, sobald Voxtral geladen ist):** kurze Probeaufnahme (WAV, deutsch) über die Seite hochladen → Transkript erscheint. Ergebnis (geht/geht nicht, welcher Weg) im Plan unter „Ergebnis Weg A“ notieren. Geht es nicht: Rückfall Task 4 Einfügefeld bleibt Hauptweg, Weg B wird eigener Plan.
- [ ] **Step 6:** Commit `feat: Voxtral automatisch erkennen, klare Meldung bei zu langer Aufnahme`.

### Task 3: Endpunkt `/api/strukturieren` mit gemeinsamem Streaming

**Files:**
- Modify: `server.js` (Streaming aus `gutachten()` in `streameModell` auslagern; neuer Endpunkt)
- Test: `tests/server.test.js`

**Interfaces:**
- Consumes: `strukturNachricht`, `ANWEISUNG_DATEI` aus Task 1.
- Produces:
  - `streameModell(res, messages: {role,content}[], { logName: string, vorab?: object[] }): Promise<void>` – sendet NDJSON-Ereignisse `denkt` / `text` / `ende {grund}` / `fehler` wie bisher.
  - `POST /api/strukturieren` Body `{ transkript: string, datum: string }` → NDJSON-Stream wie `/api/gutachten`; 400 bei leerem Transkript, 409 wenn Anweisungsdatei fehlt.

- [ ] **Step 1: Failing tests:**
  - Ersatzserver streamt `reasoning_content`, dann `content: '## 1. Angaben'`, `finish_reason:'stop'` → Antwort enthält Ereignis `{art:'text'}` und `{art:'ende',grund:'stop'}`; die an den Ersatzserver gesendete Systemnachricht beginnt mit dem Inhalt der Anweisungsdatei, die Nutzernachricht enthält `Untersuchungsdatum: 20.11.2026`.
  - `finish_reason:'length'` → Ereignis `ende` mit `grund:'length'`.
  - leeres Transkript → 400.
  - Bestehender Gutachten-Test (Ereignisse `text`/`ende`) besteht weiter.
- [ ] **Step 2:** Run `node --test tests/` → FAIL.
- [ ] **Step 3:** Refactoring + Endpunkt; Temperatur wie `LLM_TEMPERATURE`; Log nur `Strukturieren angefordert (N Zeichen)`.
- [ ] **Step 4:** Run `node --test tests/` → PASS.
- [ ] **Step 5:** Commit `feat: Endpunkt zum Strukturieren der Untersuchung`.

### Task 4: Oberfläche – Prüfbereich „Aktuelle Untersuchung“

**Files:**
- Modify: `public/index.html`
- Verification: Browser-Test mit Playwright gegen Ersatzserver (nur Entwicklung, nicht ausgeliefert)

**Interfaces:**
- Consumes: `/api/transkribieren`, `/api/strukturieren`, `/api/status.sttErreichbar`.
- Produces (Dokumentliste): Eintrag `{ art:'untersuchung', name: dokumentName(datum), text, quelle: dateiname }`.

- [ ] **Step 1:** Audiodatei erzeugt statt „Gesprächstranskript“ einen Prüfbereich: Datumsfeld (vorbelegt aus `file.lastModified` nach Regel Task 1, clientseitig gleiche Logik), Rohtranskript (einklappbar, bearbeitbar), Knopf „Strukturieren“, bearbeitbares Ergebnisfeld, Knopf „Übernehmen“. Unter „Gutachten erstellen“ zählt nur ein übernommenes Dokument.
- [ ] **Step 2:** Rückfall: Ist die Spracherkennung nicht erreichbar, zeigt der Bereich „Transkript einfügen (z. B. Diktat aus Bionic)“ mit demselben Ablauf.
- [ ] **Step 3:** „Übernehmen“ ersetzt ein vorhandenes Dokument derselben Aufnahme (kein Duplikat); Übernehmen ist gesperrt, solange Strukturieren läuft oder mit `grund:'length'` endete (Hinweis „unvollständig – bitte prüfen und ggf. erneut strukturieren“; Übernehmen nach Bearbeitung wieder möglich).
- [ ] **Step 4: Browser-Test** (Ersatzserver, Datei mit `lastModified = 20.11.2026`): Datumsfeld zeigt `20.11.2026`; nach Strukturieren und Übernehmen steht genau ein Eintrag `Aktuelle Untersuchung vom 20.11.2026 (Diktat, ärztlich geprüft)`; zweites Übernehmen → weiterhin genau ein Eintrag; ohne Spracherkennung erscheint das Einfügefeld; keine JS-Fehler.
- [ ] **Step 5:** Commit `feat: Prüfbereich Aktuelle Untersuchung in der Oberfläche`.

### Task 5: Anleitung und Auslieferung

**Files:** Modify: `ANLEITUNG.md`, `README.md`, `.env.example`, `ANLEITUNG-FUER-CLAUDE.md`

- [ ] **Step 1:** Abschnitt „Aktuelle Untersuchung per Audio“ (Ablauf, Datum, Prüfen, Rückfall Einfügen, Voxtral laden), `STT_MODEL` darf leer bleiben (automatische Erkennung), Hinweis auf Entwurfsstatus der Strukturier-Anweisung.
- [ ] **Step 2:** Run `node --test tests/` und Browser-Test → PASS; ZIP bauen ohne `.vektoren-*`, `ergebnisse/`, `.git`.
- [ ] **Step 3:** Commit `docs: Audiomodul beschrieben`.

## Ergebnis Weg A
(wird in Task 2 Step 5 eingetragen)
