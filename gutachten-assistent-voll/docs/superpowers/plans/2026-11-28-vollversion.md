# Vollversion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Gutachten-Assistent läuft mit LM Studio und Ollama (RunPod), liest PDFs (Text und Scan) und prüft Entwürfe automatisch.
**Architecture:** server.js bekommt eine Backend-Schicht (OpenAI vs. Ollama-nativ) in `streameModell`/neuer `fragModell`; neue Datei `pruefung.js`; pdf.js als statische Dateien unter `public/vendor/`; Oberfläche erweitert.
**Tech Stack:** Node ≥ 20 ohne Laufzeit-Pakete, node:test, pdf.js (statisch), Playwright für UI-Tests.
**Spec:** docs/superpowers/specs/2026-11-28-vollversion-design.md

## Global Constraints
- Keine npm-Pakete zur Laufzeit; Start weiterhin `node --env-file=.env server.js`.
- Inhalte von Texten/Audio/Bildern nie loggen, nur Größen/Anzahl.
- Medizinische Vorgaben unverändert; neue Ablese-Anweisung `grundlagen/hilfen/pdf-seite-ablesen.md` als ENTWURF gekennzeichnet.
- Hinweis „Prototyp – nur Testdaten. Kein Ersatz für ärztliche Beurteilung.“ bleibt.
- Testbefehl: `node --test "tests/*.test.js"`.

## Review Focus
1. Ollama ohne `num_ctx` schneidet still ab – jeder Ollama-Aufruf muss `options.num_ctx` tragen.
2. PDF mit gemischten Seiten (Text + Scan) – Reihenfolge der Seiten muss erhalten bleiben.
3. Sehr großes Scan-PDF – pro Seite eigene Anfrage, Abbruch möglich, kein Riesen-Request.
4. Prüfbericht darf Werte aus Orientierungswerten nicht als „erfunden“ melden.
5. Denkinhalte (Ollama `thinking`) dürfen nicht in den Text gelangen.

### Task 1: Ollama-Anbindung und Nachdenken abschaltbar
**Files:** Modify `server.js`; Test `tests/server.test.js`
**Produces:** `backendArt()` → `'ollama'|'openai'`; `streameModell(res, messages, {logName, vorab, denken=true})`; `fragModell(messages, {denken, modell})` → Text (nicht gestreamt).
- [ ] Tests: (a) Ollama-Ersatzserver (`/api/version`, `/api/chat` NDJSON mit `message.thinking`/`message.content`, `done_reason`) → Gutachten-Stream liefert Text, `ende.grund` = `stop`, Anfrage enthält `options.num_ctx` = 65536 und `stream:true`; (b) Strukturieren an Ollama sendet `think:false`; (c) Strukturieren an OpenAI sendet `reasoning_effort:"none"`; (d) Status meldet bei Ollama `kontext` = `LLM_KONTEXT`.
- [ ] RED, implementieren, GREEN, Commit.

### Task 2: Prüfbericht
**Files:** Create `pruefung.js`; Modify `server.js` (`POST /api/pruefen`); Test `tests/pruefung.test.js`
**Produces:** `pruefeEntwurf(entwurf, befunde, {referenzText, bewertungGesperrt}) → {zusammenfassung, nichtGefunden, ausReferenz, andereQuelle, warnungen, hinweis}`
- [ ] Tests: Wert aus Dok. 2 mit Verweis „(Dok. 2)“ → belegt; erfundener ICD „S93.2R“/„S93.2“ → nicht gefunden; „1/7 Beinwert“-Zahl nur im Referenztext → ausReferenz; „Dok. 5“ bei 2 Dokumenten → Warnung; `<think>` → Warnung; Neutral-Null „10-0-30“ gegen „10 - 0 - 30“ → belegt.
- [ ] RED, implementieren (Logik aus Max' kern.js, an unsere Vorgaben angepasst), GREEN, Commit.

### Task 3: PDF → Text
**Files:** Add `public/vendor/pdf.min.mjs`, `public/vendor/pdf.worker.min.mjs`; Create `grundlagen/hilfen/pdf-seite-ablesen.md`; Modify `server.js` (`GET /vendor/*`, `POST /api/pdf-seite`), `public/index.html`; Tests `tests/server.test.js`, `tests/entwicklung/ui_untersuchung_test.py`
- [ ] Server-Tests: `/api/pdf-seite` mit `{bild:"data:image/jpeg;base64,…", seite:1}` schickt an OpenAI ein `image_url` und `reasoning_effort:"none"`, an Ollama `images:[base64]` und `think:false`; Antwort `{text}`; 400 ohne Bild; `/vendor/pdf.min.mjs` liefert `text/javascript`, `/vendor/../server.js` → 404.
- [ ] UI-Test: Text-PDF (mit Textebene) erzeugt Prüfbereich mit Seitentext; Übernehmen → Dokument bereit.
- [ ] RED, implementieren, GREEN, Commit.

### Task 4: Prüfbericht und Regionshinweis in der Oberfläche, Doku
**Files:** Modify `public/index.html`, `DOKUMENTATION.md`, `ANLEITUNG.md`, `.env.example`
- [ ] UI-Test: nach Gutachten erscheint Prüfbericht-Kasten mit Kennzahlen; ohne Region erscheint Hinweis.
- [ ] RED, implementieren, GREEN, Doku (RunPod-Abschnitt), Commit.
