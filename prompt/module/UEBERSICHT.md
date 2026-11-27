# Übersicht der Wissensmodule

> Prototyp – nur Testdaten. Kein Ersatz für ärztliche Beurteilung.

Diese Datei ist für Menschen und für das Programm gedacht, nicht für den Prompt.
Sie sagt, welche Kurzfassung zu welchem Fall gehört.

## So werden die Module benutzt

1. Grund-Prompt: `prompt/gutachten-prompt-kurz.md` (gilt immer).
2. Am Ende des Grund-Prompts steht der Platz `## Wissensmodul`. Dort werden die passenden Dateien aus diesem Ordner angehängt und der Satz „(keines zugeschaltet)“ entfernt.
3. So wenige Module wie möglich. Faustregel: ein Rechtsmodul, die Messgrößen der betroffenen Region, höchstens ein Modul mit Orientierungswerten, höchstens ein Verletzungsbild.
4. Ohne angehängtes Modul darf das Modell keine Tabellenwerte, Normalwerte oder Literatur nennen (Regel 17 des Grund-Prompts).

Jede Datei bleibt unter 4.000 Zeichen. Die ausführliche Fassung mit allen Quellen steht in
`reports/Framework Gutachten Agent Lehrbuchabgleich.md`.

## Rechtsgebiet

| Datei | Wann zuschalten | Teil der Hauptdatei |
|---|---|---|
| `recht-guv.md` | Auftraggeber ist Berufsgenossenschaft oder Unfallkasse (Arbeits- oder Wegeunfall) | Modul R1 |

Für private Unfallversicherung, Haftpflicht, Schwerbehindertenrecht, Rentenversicherung und Beamtenrecht gibt es noch keine Kurzfassung (Module R2 bis R9 der Hauptdatei).

## Körperregion: Messgrößen

| Datei | Region | Teil der Hauptdatei |
|---|---|---|
| `region-allgemein.md` | Regeln für alle Regionen (Neutral-Null-Methode, Umfangmaße, Befundarten) | Modul K-0 |
| `region-schulter.md` | Schulter und Oberarm | Modul K-SCH |
| `region-ellenbogen.md` | Ellenbogen und Unterarm | Modul K-ELL |
| `region-hand.md` | Handgelenk, Hand und Finger | Modul K-HAN |
| `region-huefte.md` | Hüfte und Oberschenkel | Modul K-HUE |
| `region-knie.md` | Knie und Unterschenkel | Modul K-KNI |
| `region-fuss.md` | Sprunggelenk, Fuß und Zehen | Modul K-FUS |
| `region-wirbelsaeule.md` | Wirbelsäule | Modul K-WS |

Diese Module enthalten bewusst keine Normalwerte der Beweglichkeit. Die Werte der DGUV-Messblätter sind in der Hauptdatei nur aus Abbildungen abgelesen und noch nicht am Original bestätigt.

## Orientierungswerte MdE (nur gesetzliche Unfallversicherung)

| Datei | Inhalt | Teil der Hauptdatei |
|---|---|---|
| `mde-schulter.md` | Schulter und Oberarm | R1-MdE-SCH |
| `mde-ellenbogen.md` | Ellenbogen und Unterarm | R1-MdE-ELL |
| `mde-hand.md` | Handgelenk, Hand und Finger | R1-MdE-HAN |
| `mde-huefte.md` | Hüfte und Oberschenkel | R1-MdE-HUE |
| `mde-knie.md` | Knie und Unterschenkel | R1-MdE-KNI |
| `mde-fuss.md` | Sprunggelenk, Fuß und Zehen | R1-MdE-FUS |
| `mde-wirbelsaeule.md` | Wirbelsäule und Becken | R1-MdE-WS |
| `mde-nerven.md` | einseitige vollständige Nervenausfälle an Arm und Bein | R1-MdE-ALLG |
| `mde-allgemein.md` | Endoprothesen, Beinverkürzung, Pseudarthrosen, Osteomyelitis, Achsenfehler, große Gliedmaßenverluste | R1-MdE-ALLG |

Regeln für diese Module:
- Das Modell legt keine MdE fest. Es zitiert höchstens einen Wert wörtlich mit Quelle und Stand und schreibt danach `[gutachterliche Festlegung erforderlich]`.
- Je Zeile stehen alle Quellen nebeneinander. Bei abweichenden Zahlen steht `Quellenkonflikt:`.
- Kürzel: DGUV 2025 = DGUV-Konsens 12/2025 (Neufälle ab 01.01.2026), DGUV 2019 = DGUV-Konsens 10/2019, DGOU 2021 = Fachgesellschaft, GK14 = Weise/Schiltenwolf 2014, GK08 = Weise/Schiltenwolf 2008, LUD25 = Ludolph 2025 (kennt den DGUV-Konsens 12/2025 nicht).
- Zeilen aus der Warnliste (Teil W der Hauptdatei) und der Offen-Liste (Teil G) sind nicht enthalten.
- Die Werte gelten nicht für private Unfallversicherung, GdB oder Rentenversicherung.

## Verletzungsbild: Kriterien für die Zusammenhangsfrage

| Datei | Verletzungsbild | Teil der Hauptdatei |
|---|---|---|
| `bild-rotatorenmanschette.md` | Rotatorenmanschettenruptur | Modul V-RM |

Für die übrigen 20 Verletzungsbilder (z. B. Meniskus, Bandscheibe, Achillessehne, Halswirbelsäule) gibt es noch keine Kurzfassung (Teil D der Hauptdatei).

## Beispiele

| Fall | Module |
|---|---|
| Distale Radiusfraktur, Auftrag der Berufsgenossenschaft | `recht-guv.md`, `region-hand.md`, bei Bedarf `mde-hand.md` |
| Schultersturz mit strittiger Sehnenruptur, Berufsgenossenschaft | `recht-guv.md`, `region-schulter.md`, `bild-rotatorenmanschette.md` |
| Unterschenkelbruch mit Peroneuslähmung, Berufsgenossenschaft | `recht-guv.md`, `region-knie.md`, `mde-nerven.md` |

## Stand der Prüfung

- Die Zahlen jeder Datei wurden beim Schreiben Zeile für Zeile gegen die Hauptdatei nachgewiesen.
- Zusätzlich unabhängig gegengelesen: `mde-schulter.md` vollständig, `mde-hand.md` (Handgelenk, Unterarmdrehung, Daumen, Finger-Versteifungen), `mde-nerven.md` vollständig.
- Mit dem lokalen Modell getestet ist bisher nur der Grund-Prompt ohne Modul. Die Module selbst sind noch nicht getestet.
- Vor jeder echten Nutzung muss das Medizin-Team die Werte am Original bestätigen.
