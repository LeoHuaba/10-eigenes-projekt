# Audiomodul „Aktuelle Untersuchung“ – Entwurf (freigegeben 27.11.2026)

## Absicht
Die Ärztin oder der Arzt nimmt die Untersuchung auf: Gespräch mit der untersuchten Person **und** diktierte Untersuchungsbefunde einschließlich Messwerten. Aus der Audiodatei soll ein geprüftes Dokument „Aktuelle Untersuchung“ werden, das als ärztlicher Befund ins Gutachten eingeht. Es ersetzt den bisher getippten Untersuchungsbefund.

## Ziele
- Audiodatei hochladen → Transkript (lokal, Voxtral) → strukturierte Übersicht → ärztliche Prüfung → Dokument in der Dokumentliste.
- Strukturierung in vier Teile: Angaben der untersuchten Person · ärztliche Befunde · Messwerte (Tabelle, Zahlen wörtlich wie diktiert) · unklare Stellen (`[UNKLAR: …]`).
- Untersuchungsdatum: **Datum der Audiodatei**, wenn verfügbar, sonst heute; änderbar.
- Erst nach „Übernehmen“ geht der (ggf. korrigierte) Text als „Aktuelle Untersuchung vom TT.MM.JJJJ (Diktat, ärztlich geprüft)“ in die Dokumentliste.

## Nicht-Ziele
Sprechertrennung, Aufnahme direkt im Browser, Speichern der Audiodatei, Aufteilen sehr langer Aufnahmen (> ca. 30 Min.).

## Darf nie passieren
- Zahlen werden still „korrigiert“ oder geglättet.
- Audio oder Transkript verlässt den Rechner.
- Unstrukturiertes, ungeprüftes Transkript geht automatisch ins Gutachten.

## Rahmen
- Modell-Server: Bionic/LM Studio unter `http://localhost:1235/v1`. Transkription über Voxtral Mini (3B) – Weg A: Audio über die Chat-Schnittstelle (`input_audio`); die App versucht zusätzlich `/v1/audio/transcriptions`.
- Strukturieren mit dem eingestellten Sprachmodell (Qwen 3.5 9B).
- Die Anweisung für den Strukturier-Schritt ist medizinischer Inhalt: Entwurf durch Claude in einer eigenen Datei, Prüfung und Freigabe durch das Team.

## Wege (Auswahl)
| Weg | Kurz | Entscheidung |
|---|---|---|
| A | Voxtral im vorhandenen Modell-Server laden | **gewählt, zuerst testen** |
| B | Eigenes Spracherkennungsprogramm (whisper.cpp / llama.cpp mit Voxtral) | Ausweichweg, falls A nicht klappt |
| C | Diktat über Bionic, Text einfügen | Ausweichweg; Feld zum Einfügen wird als Rückfall mit eingebaut (Entscheidung Claude) |

Zwischenschritt (Strukturieren + ärztliche Prüfung): **ja**, vom Nutzer bestätigt.

## Dem Entwickler überlassen
Gestaltung der Oberfläche im bestehenden Stil, Fehlermeldungen, technische Prüfung der Voxtral-Anbindung.
