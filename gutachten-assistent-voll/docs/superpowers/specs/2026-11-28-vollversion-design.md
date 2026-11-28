# Vollversion – Design (Kurzfassung)

**Warum:** Der Test auf RunPod soll zeigen, ob ein lokal betreibbares Modell künftig gute Gutachten-Entwürfe erstellt – Grundlage für eine Investitionsentscheidung. Die App muss dafür auf RunPod (Ollama, SSH-Tunnel wie bei Max) genauso laufen wie lokal (LM Studio), echte Akten (mit Einwilligung zur Online-KI-Nutzung) als PDF aufnehmen und die Qualität messbar machen. Zeitrahmen: 1 Stunde.

**Ziele**
1. **Zwei Modell-Server:** LM Studio (OpenAI-Schnittstelle) und Ollama (eigene Schnittstelle `/api/chat` mit `num_ctx`, sonst schneidet Ollama auf 2.048–4.096 Token ab). Erkennung automatisch (`GET <origin>/api/version`), Kontextlänge bei Ollama aus `LLM_KONTEXT` (Standard 65.536).
2. **Kein Nachdenken bei Hilfsschritten** (Strukturieren, PDF ablesen): LM Studio `reasoning_effort: "none"` (getestet: 0 Denk-Token), Ollama `think: false`. Gutachten weiter mit Nachdenken.
3. **PDF → Text:** pdf.js (Mozilla, als Datei im Projekt, kein npm zur Laufzeit). Seiten mit Textebene direkt; Scan-Seiten als Bild an das Bild-Sprach-Modell (`VISION_MODEL`, Standard = `LLM_MODEL`; qwen3.5-9b getestet: nimmt Bilder an). Ergebnis in einen Prüfbereich, erst nach „Übernehmen“ Dokument.
4. **Prüfbericht** (aus Max' Version übernommen, Programmprüfung, kein medizinischer Inhalt): Jede Zahl, jedes Datum, jeder ICD-Code und Neutral-Null-Wert des Entwurfs wird wörtlich in den Akten gesucht; Werte aus den zugeschalteten Orientierungswerten/Fachliteratur gelten als „aus Referenz“; Verweise auf nicht vorhandene Dokumente und Denktext werden gemeldet.
5. **Hinweis**, wenn keine Körperregion gewählt ist (dann kein Zahlenvorschlag möglich).

**Nicht-Ziele (diese Stunde):** vollständige Zusammenführung von Max' Oberfläche und Testlauf-Skript, Sprechertrennung, kleine aufgeschobene Punkte.

**Anti-Ziele:** Medizinische Vorgaben ändern; echte Daten ins Repository; Prüfbericht als „Freigabe“ darstellen.

**Ansätze**
- A: Max' kern.js komplett übernehmen und unsere Funktionen einbauen – zu groß für 1 h, Ollama-only.
- B (gewählt): Unsere Version als Basis, Ollama-Anbindung und Prüfbericht gezielt einbauen – kleinster Schritt zum RunPod-Test.
- C: Nur LM Studio auf RunPod – würde Max' vorhandene RunPod-Einrichtung nicht nutzen.

**Dem Umsetzer überlassen:** Gestaltung von Prüfbericht und PDF-Prüfbereich in der Oberfläche.
