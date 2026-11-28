# Auswertung Messlauf 27.11.2026 – qwen3.8:27b auf RunPod

> Prototyp – nur Testdaten (fiktiver Fall 01). Kein Ersatz für ärztliche Beurteilung.
> Der zugehörige Entwurf liegt in `gutachten-entwurf.md`.

## Aufbau

| | Wert |
|---|---|
| Datum | 27.11.2026 |
| Testfall | `daten/fall-01/` (fiktiv: distale Radiusfraktur rechts) |
| Dokumente | `01-erstbericht-fiktiv.md` (1.175 Zeichen), `02-op-und-verlauf-fiktiv.md` (1.040 Zeichen) |
| Modell | `qwen3.8:27b` (27,3 Mrd. Parameter, Q4_K_M, 17 GB) |
| Server | RunPod, 1× NVIDIA RTX PRO 6000 Blackwell (96 GB), Ollama 0.40.18 |
| Verbindung | SSH-Tunnel vom Mac (`http://127.0.0.1:11435`), Ollama auf dem Pod nur intern erreichbar |
| Systemprompt | `gutachten-vorgabe.md` wortgetreu, Prompt-Stand `5c9c9da00910` (SHA-256, erste 12 Zeichen) |
| Zusatzregeln A6 | aus |
| Kontextfenster | 65.536 Tokens |
| Nachdenken (Thinking) | aus (`think: false`) |
| Temperatur | Modellstandard |
| Ablauf | derselbe Kern wie die App (`kern.js`: Prompt bauen, Modell aufrufen, Prüfung im Programm) |

## Laufzeit und Tokens

| Messgröße | Wert |
|---|---|
| Gesamtdauer (Wanduhr, inkl. Tunnel) | 21,7 s |
| Bis zum ersten Text | 0,4 s |
| Modell laden | 0 s (war bereits geladen; nach Pod-Neustart ca. 39 s zusätzlich beim ersten Aufruf) |
| Akten einlesen | 0,17 s |
| Entwurf schreiben | 21,27 s |
| Tokens gelesen (Prompt) | 1.776 |
| Tokens geschrieben (Antwort) | 1.748 |
| Tokens gesamt | 3.524 |
| Schreibgeschwindigkeit | 82 Tokens/s |
| Auslastung Kontextfenster | 1.776 von 65.536 (unter 3 %) – nicht abgeschnitten |
| Ende der Antwort | regulär (`stop`) |
| Denktext | 0 Zeichen |
| Länge des Entwurfs | 4.772 Zeichen |

## Kosten

| | Wert |
|---|---|
| Abrechnung RunPod | nach Laufzeit des Pods, nicht nach Tokens: 2,70 $/Stunde |
| Rechenzeit dieses Entwurfs | ca. 22 s ≈ 0,016 $ |
| Hinweis | Der Pod kostet 2,70 $/Stunde auch im Leerlauf. Bei Dauerbetrieb wären rechnerisch etwa 165 Entwürfe pro Stunde möglich (nacheinander). |

## Automatischer Prüfbericht (Programm)

| Prüfung | Ergebnis |
|---|---|
| Abschnitte vorhanden | 13 von 13 |
| Werte geprüft (Daten, ICD-Codes, Neutral-Null-Werte, Uhrzeiten, Zahlen) | 35 |
| davon wörtlich in den Akten belegt | 35 |
| nicht in den Akten gefunden | 0 |
| in anderem Dokument als angegeben | 0 |
| Warnungen (gesperrte Bewertungsfelder, zerlegte Neutral-Null-Werte, Form) | 0 |
| Platzhalter „[fehlt in den Unterlagen]“ | 1 |
| Platzhalter „[gutachterliche Festlegung erforderlich]“ | 2 |
| Platzhalter „[vom Gutachter zu ergänzen]“ | 1 |
| „Widerspruch:“ | 0 |

## Stellen für die ärztliche Durchsicht

Die automatische Prüfung erkennt nur Werte, die nicht in den Akten stehen. Schlussfolgerungen aus vorhandenen Werten erkennt sie nicht. Diese Stellen sind beim Lesen aufgefallen und vom Medizin-Team zu bewerten:

| Abschnitt | Entwurf | Akte |
|---|---|---|
| 7 (Tabelle) | Gegenseite Unterarmdrehung „80-0-80 (seitengleich)“ | Dok. 2: „Unterarmdrehung aus-/einwärts 80-0-80 (seitengleich)“ – ein Wert für die Gegenseite steht nicht ausdrücklich da |
| 11 | „Arbeitsunfähigkeit: Ab 14.03.2026 (Unfalltag) bis 09.06.2026“ | Dok. 1: „Ab Unfalltag“; Dok. 2: „Wiederaufnahme der Arbeit am 09.06.2026“ |
| 11 | „Behandlung und Physiotherapie bis mindestens 02.06.2026 dokumentiert“ | Dok. 2: Physiotherapie „ab 28.03.2026“, ohne Enddatum |

## Einordnung

- Ein einzelner Lauf an einem Fall mit zwei kurzen Dokumenten. Keine Aussage über andere Fälle oder längere Akten.
- In einem vorherigen Testlauf (`ergebnisse/lauf-2026-11-27_1744/`, 3 Wiederholungen desselben Falls) enthielten 2 von 3 Entwürfen selbst errechnete Werte („bis 08.06.2026“, „Defizit von 5 Grad“). Die Läufe sind also nicht stabil; einzelne Läufe können sauber sein.

## Bewertung durch das Medizin-Team

| Kriterium | Bewertung | Name, Datum |
|---|---|---|
| Inhaltlich korrekt übernommen | | |
| Vollständig | | |
| Verwendbar als Entwurf | | |
| Bemerkungen | | |
