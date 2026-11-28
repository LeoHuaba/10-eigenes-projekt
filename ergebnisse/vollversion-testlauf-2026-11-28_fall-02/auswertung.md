# Auswertung Testlauf Vollversion – Fall 02 (Luxationsfraktur Schulter)

> Prototyp – nur Testdaten (fiktiver Fall 02, synthetisch). Kein Ersatz für ärztliche Beurteilung.
> Datum: 28.11.2026 · Entwürfe: `lauf1-entwurf.md`, `lauf2-entwurf.md` · Prüfberichte: `lauf1-pruefbericht.txt`, `lauf2-pruefbericht.txt`

## Aufbau

| | Wert |
|---|---|
| Programm | `gutachten-assistent-voll/` (Stand `main` 21d1bdd), über die Oberfläche bedient |
| Modell | `qwen3.8:27b` über Ollama auf RunPod (1× RTX PRO 6000, 96 GB), SSH-Tunnel Port 11435 |
| Spracherkennung | Whisper large-v3 auf demselben Pod, SSH-Tunnel Port 11436 (OpenAI-kompatible Schnittstelle neu in `runpod/whisper_server.py`) |
| Unterlagen | Dok. 1: `akte-fall-02-humerus-luxationsfraktur.pdf` (55 Seiten, Textebene) · Dok. 2: fiktives Untersuchungsdiktat vom 25.11.2026 (2:15 min, macOS-Sprachausgabe „Anna“), umgeschrieben und strukturiert |
| Vorgabe | „Grundlagen der Begutachtung (mit begründetem Bewertungsvorschlag)“ (`anleitung-orthopaedisches-gutachten.md`) |
| Region / Rechtsgebiet | Schulter und Oberarm / Gesetzliche Unfallversicherung – MdE (Module ca. 10.484 Token) |
| Fachliteratur | nicht verfügbar (Ordner `referenz/` fehlt, urheberrechtlich geschützt, nicht im Repo) |
| Nachdenken | bei Gutachten an (Standard der Vollversion) |

## Ergebnisse

| | Lauf 1 | Lauf 2 | Lauf 3 |
|---|---|---|---|
| Akte hochgeladen als | 1 PDF (55 Seiten) | 1 PDF (55 Seiten) | **33 Einzeldokumente (.md)** |
| Dokumente insgesamt (mit Untersuchung) | 2 | 2 | 34 |
| Kontextlänge (`LLM_KONTEXT`) | 65.536 | 131.072 | 131.072 |
| Eingabe laut App-Schätzung / laut Ollama | ca. 49.400 / – | ca. 49.432 / 50.854 Token | ca. 47.188 / 45.950 Token |
| Dauer Akte lesen + Umschrift | ca. 6 s | 6 s | 6 s |
| Dauer Strukturieren | ca. 20 s | ca. 12 s | ca. 7 s |
| Dauer Gutachten | 170 s | 206 s | 221 s |
| Ende | **Kontext erschöpft** („length“), Entwurf unvollständig | regulär („stop“), aber **Text endet mitten im Satz** in Abschnitt 7.2.7 | regulär („stop“), aber **Text endet mitten im Satz** in Abschnitt 7.2.4 |
| Länge Entwurf | 20.997 Zeichen | 34.125 Zeichen | 30.066 Zeichen |
| Prüfbericht: Werte belegt / geprüft | 72 / 304 | 64 / 412 | **487 / 502** |
| Prüfbericht: nicht gefunden | 11 | 7 | 12 (davon 10 Fehlalarme, s. u.) |
| Prüfbericht: „anderes Dokument als angegeben“ | 221 | 340 | 2 |
| Warnungen | 112 | 235 (alle: Verweis auf „Dok. 3“ … „Dok. 33“) | **0** |

Ollama-Protokoll: Lauf 2 endete bei 71.251, Lauf 3 bei 70.235 von 131.072 Token, jeweils `truncated = 0` und ohne gesetzte Ausgabegrenze (`num_predict`). Das Modell hat nach ca. 20.000–24.000 erzeugten Token (Nachdenken + Text) von sich aus aufgehört. Ursache unklar.

### Lauf 3 im Detail (Akte als Einzeldokumente)

- Dokumentnummern stimmen jetzt: „Dok. 2“ = Unfallanzeige … „Dok. 33“ = Hausarzt, „Dok. 34“ = eigene Untersuchung. Keine Warnungen mehr.
- **Echte Regelverstöße (selbst gerechnet):** „Abweichung von bis zu 45 Minuten“ (Unfallzeit), „der 57-jährige Dachdecker“ (Alter).
- **Fehlalarme der Prüfung der Vollversion (`gutachten-assistent-voll/pruefung.js`):** 9× Untersuchungsdatum „25.11.2026“ (im Diktat „25. November 2026“ – die Regel für gleichwertige Schreibweisen aus `kern.js` fehlt hier), 3× Abschnittsverweis „2.1“, 1× Tabellenzeilen-Nummer „13“.
- Neu erkannter Widerspruch: AC-Gelenkarthrose „gering“ (2019/2024) gegenüber „mäßig“ (MRT 2025, Röntgen 2026).
- Wieder nicht erkannt: Seitenangabe „Schulter links“ im Röntgen 24.09.2026; die verschwiegene Vorerkrankung steht diesmal nicht in der Widerspruchstabelle.
- Die strukturierte Untersuchung übernimmt Bewegungsmaße in Diktat-Schreibweise („60, 0, 30“), teils mit „[a/p nicht getrennt]“.

## Ursache des vorzeitigen Endes und Lösung (Lauf 4)

Mitschnitt der Rohantwort von Ollama (Lauf 3b) und direkte Wiederholungen derselben Anfrage:

| Test | Erzeugte Token | Ende |
|---|---|---|
| wie Lauf 3 (Nachdenken Standard) | 20.731 | mitten im Wort („begin…“) |
| ohne spekulatives Dekodieren (`draft_num_predict: 0`) | 21.491 | mitten im Wort |
| Nachdenken „low“ | 20.758 | mitten im Wort |
| Ausgabegrenze ausdrücklich `num_predict: 60000` | 21.480 | mitten im Wort |
| **ohne Nachdenken (`think: false`)** | **5.859** | **vollständig** (bis Unterschrift), 57 s |

- Es geht kein Text verloren: Alle erzeugten Token kommen als Text oder Nachdenken an.
- `qwen3.8:27b` beendet über Ollama sehr lange Antworten nach ca. 20.000–21.500 erzeugten Token ohne Hinweis („stop“), unabhängig von Kontextlänge, Ausgabegrenze und spekulativem Dekodieren. Das Nachdenken verbraucht davon 6.000–9.000 Token.
- **Lösung in der Vollversion:** neue Einstellung `GUTACHTEN_DENKEN=aus` (Standard bleibt `an`) und eine Warnung auf der Seite, wenn ein Entwurf mitten im Satz endet. 3 neue automatische Tests, alle 41 Tests bestanden.

### Lauf 4 (Einzeldokumente, `GUTACHTEN_DENKEN=aus`)

| | Wert |
|---|---|
| Dauer Gutachten | **38 s** (vorher 3–4 min) |
| Ende | **vollständig**: Abschnitte 1–9, Beantwortung aller 9 Beweisfragen, MdE-Vorschlag 30–40 v. H. mit Auseinandersetzung mit Reha (25) und D-Arzt (30), Unterschriftsfeld |
| Länge | 16.447 Zeichen (Läufe mit Nachdenken: 30.000–43.000, aber unvollständig) |
| Prüfbericht | 162/172 belegt · 10 nicht gefunden · 0 andere Quelle · 0 Warnungen · Marker FEHLT/UNKLAR/TABELLENWERT 1/0/1 |
| Echte Fehler | ICD-Code „M19.0“ (2×) ohne Quelle in den Akten; Reha-Bericht falsch datiert („25.03.2026“ statt 30.03.2026) |
| Fehlalarme | 7× Diktat-Schreibweise (25.11.2026, 60-0-30, 95-0-30) |
| Preis dafür | deutlich knapper: Widerspruchsliste nur mit Hergang, Händigkeit und Bewegungsverlauf (Unfallzeit, Sturzhöhe, Vorerkrankung, übersehene Luxation fehlen); Antworten auf die Beweisfragen kurz |
| Word-Datei | [`lauf4-entwurf.docx`](lauf4-entwurf.docx) – derselbe Entwurf, erzeugt mit der Word-Ausgabe der Vollversion (`word.js`, wie der Word-Knopf der App), mit KI-Hinweis am Anfang |

## Was gut funktioniert hat

- **Ganze Kette läuft:** PDF (55 Seiten) → Text, Audio → Whisper → Strukturieren → Übernehmen → Region/Rechtsgebiet → Gutachten → Prüfbericht, alles über RunPod.
- **Widersprüche erkannt** (Lauf 2, Abschnitt 2.1): Händigkeit (Linkshänder im Reha-Bericht), Unfallmechanismus (drei Versionen), Sturzhöhe (2 / 2,5 / 3 m), Unfallzeit (10:30 / kurz nach 10 / 11:15), übersehene Luxation trotz Radiologie-Empfehlung, verschwiegene Vorerkrankung 2019, fehlende N.-axillaris-Prüfung in der Notaufnahme.
- **Zusammenhangsprüfung** nach den Beweisfragen aufgebaut: Erstschaden im Vollbeweis, Eignung des Mechanismus, frisch vs. degenerativ, zeitlicher Verlauf, Vorschaden/Schadensanlage, Abwägung.
- Beide MdE-Schätzungen der Behandler (25 v. H. Reha, 30 v. H. D-Arzt) sind in der Chronologie mit Quelle aufgeführt.
- Strukturierte Untersuchung: Messwerte als Tabelle, fehlender Wert korrekt als „[fehlt]“.

## Probleme und Ursachen

1. **Entwurf unvollständig (beide Läufe).** Lauf 1: Kontextfenster zu klein. Lauf 2: Abbruch mitten in Abschnitt 7.2.7 ohne Kontextproblem. Es fehlen dadurch die Antworten auf die Beweisfragen, die Bewertung und der MdE-Vorschlag.
2. **Dokumentnummern passen nicht.** Die ganze PDF-Akte ist für den Assistenten **ein** Dokument (Dok. 1). Das Modell übernimmt aber die Nummern aus dem Inhaltsverzeichnis der Akte („Dok. 3“ … „Dok. 33“). Dadurch sind 235 Warnungen und 340 „anderes Dokument“-Treffer im Prüfbericht Folgefehler. Der Prüfbericht ist für PDF-Akten so kaum aussagekräftig.
3. **Seitenangabe nicht erkannt:** Der Seitenfehler im Röntgen vom 24.09.2026 („Schulter links“, Befund rechts) taucht in der Widerspruchstabelle nicht auf.
4. **Hörfehler aus der Umschrift wandern mit:** „Kurzschulterbeschwerden“, „Narbe-Delto-Pektoral“, „Nackenriff“. Die ärztliche Prüfung vor „Übernehmen“ ist nötig.
5. **Oberfläche sagt „Das Modell läuft lokal, es verlassen keine Daten diesen Rechner“** – mit RunPod stimmt das nicht.
6. Die PDF-Textebene enthält Kopf- und Fußzeilen jeder Seite („Blatt x von 55“, „FIKTIV …“) – zusätzliche Tokens ohne Inhalt.

## Mögliche nächste Schritte (Entscheidung des Teams)

- **Bestätigt durch Lauf 3:** Akten als Einzeldokumente hochladen. Für PDF-Akten bräuchte die Vollversion eine Trennung nach Dokumenten (z. B. anhand des Inhaltsverzeichnisses oder der Dokumentköpfe).
- `LLM_KONTEXT=131072` für RunPod beibehalten.
- **Vorzeitiges Ende:** gelöst mit `GUTACHTEN_DENKEN=aus` (Lauf 4). Wer die Gründlichkeit des Nachdenkens behalten will, müsste das Gutachten abschnittsweise erzeugen lassen (z. B. Teil 1–6 und Teil 7–9 in getrennten Anfragen) – Entscheidung des Teams.
- Prüfung der Vollversion angleichen: gleichwertige Schreibweisen (Diktat), Abschnittsverweise und Tabellenzeilen-Nummern ausblenden.
- Hinweistext „läuft lokal“ abhängig vom Modell-Server anzeigen.

## Bewertung durch das Medizin-Team

| Kriterium | Bewertung | Name, Datum |
|---|---|---|
| Inhaltlich korrekt übernommen | | |
| Widersprüche vollständig erkannt | | |
| Zusammenhangsprüfung nachvollziehbar | | |
| Verwendbar als Entwurf | | |
| Bemerkungen | | |
