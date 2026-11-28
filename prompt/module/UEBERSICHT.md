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
| `recht-grundlagen.md` | Rechtsgebiet ist unklar oder es passt kein eigenes Rechtsmodul | Modul R0 |
| `recht-guv.md` | Auftraggeber ist Berufsgenossenschaft oder Unfallkasse (Arbeits- oder Wegeunfall) | Modul R1 |
| `recht-puv.md` | Private Unfallversicherung (Invalidität, Gliedertaxe) | Modul R2 |
| `recht-haftpflicht.md` | Haftpflichtversicherer oder Zivilgericht (Schadensersatz, Schmerzensgeld) | Modul R3 |
| `recht-entschaedigung.md` | Soziales Entschädigungsrecht, Soldatenentschädigung (GdS) | Modul R4 |
| `recht-schwerbehinderung.md` | Versorgungsamt oder Sozialgericht, Feststellung des GdB, Merkzeichen | Modul R5 |
| `recht-rentenversicherung.md` | Deutsche Rentenversicherung (Erwerbsminderung, Leistungsvermögen) | Modul R6 |
| `recht-dienstunfall.md` | Dienstherr, Dienstunfall von Beamten | Modul R7 |
| `recht-berufsunfaehigkeit.md` | Private Berufsunfähigkeitsversicherung, Frage der Arbeitsunfähigkeit | Modul R8 |
| `recht-kranken-pflege.md` | Krankenkasse, Krankentagegeld, private Krankenversicherung, Pflegeversicherung | Modul R9 |

Hinweise zu den Rechtsmodulen:
- Sie enthalten keine Wertetabellen (keine Gliedertaxe-, GdB- oder GdS-Werte). Orientierungswerte gibt es als Kurzfassung bisher nur für die gesetzliche Unfallversicherung (`mde-`Dateien).
- Aufgenommen ist nur, was die Hauptdatei als belegt führt. Fristen und Schwellen, die dort als offen oder nur aus zweiter Hand belegt gelten, fehlen bewusst.
- `recht-kranken-pflege.md` stützt sich laut Hauptdatei auf ein einziges Lehrbuch (LUD25); Gesetze und Urteile sind dort nicht am Original geprüft.
- `recht-grundlagen.md`: Die Erkennungsmerkmale sind aus Begriffen und Paragrafen des Moduls R0 zusammengestellt, nicht wörtlich aus einer Liste übernommen.
- Musterfristen der privaten Unfallversicherung stehen nur „zum Einordnen“ im Modul. Maßgeblich ist immer der Vertrag.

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
| `bild-allgemein.md` | Allgemeines Schema der Zusammenhangsfrage (wenn kein eigenes Bild passt) | Modul V-0 |
| `bild-rotatorenmanschette.md` | Rotatorenmanschettenruptur | Modul V-RM |
| `bild-bizepssehne.md` | Bizeps- und Trizepssehne | Modul V-BIZ |
| `bild-schulterluxation.md` | Schulterluxation, Rezidive, SLAP-Läsion | Modul V-SLUX |
| `bild-ac-gelenk.md` | AC-Gelenk-Sprengung | Modul V-AC |
| `bild-meniskus.md` | Meniskusschaden | Modul V-MEN |
| `bild-knie-baender.md` | Kreuzbänder, Seitenbänder, Knorpel, Patellaluxation, Quadrizeps-/Patellarsehne | Modul V-KNIE |
| `bild-sprunggelenk.md` | Chronische Sprunggelenksinstabilität nach Außenbandverletzung | Modul V-SPG |
| `bild-achillessehne.md` | Achillessehnenruptur | Modul V-ACH |
| `bild-bandscheibe.md` | Bandscheibenvorfall nach Unfall | Modul V-BSV |
| `bild-hws.md` | HWS-Distorsion | Modul V-HWS |
| `bild-wirbelkoerperfraktur.md` | Wirbelkörperfraktur | Modul V-WKF |
| `bild-osteoporose-fraktur.md` | Fraktur bei Osteoporose, pathologische Fraktur, Ermüdungsfraktur | Modul V-OST |
| `bild-handgelenk.md` | Kahnbein, SL-Band, TFCC, Lunatumnekrose | Modul V-HG |
| `bild-arthrose.md` | Posttraumatische Arthrose | Modul V-ARTH |
| `bild-eigenkraft.md` | Schäden durch Eigenkraft (u. a. Bursitis, Muskel-/Sehnenriss), Abgrenzung zur Berufskrankheit | Modul V-EIG |
| `bild-weichteile.md` | Kompartmentsyndrom, schwere Weichteilverletzung, Verbrennungsfolgen | Modul V-WEICH |
| `bild-mittelbare-folgen.md` | Mittelbare Unfallfolgen (CRPS, Thrombose, Infekt, Refraktur, Folgesturz, Behandlungsfolgen) | Modul V-MITT |
| `bild-hueftkopfnekrose.md` | Hüftkopfnekrose, Schenkelhalsfraktur, Koxarthrose nach Azetabulumfraktur | Modul V-HKN |
| `bild-berufskrankheiten.md` | Berufskrankheiten als Abgrenzung (nur erkennen und melden) | Modul V-BK |

Damit gibt es zu jedem Verletzungsbild aus Teil D der Hauptdatei eine Kurzfassung.

Hinweise zu diesen Modulen:
- Aufgenommen ist nur, was die Hauptdatei als belegt führt. Alles, was dort als offen, ungeprüft oder als Warnung markiert ist, fehlt bewusst.
- Einige Bilder haben laut Hauptdatei keinen konsentierten Kriterienkatalog (z. B. AC-Gelenk, Schulterluxation, Arthrose, Sprunggelenk, Weichteile). Das steht dann im Kopf der Datei; die Zeilen sind Lehrbuchstand.
- Die Module sagen dem Modell „rechne keinen Abstand und keine Seitendifferenz“. Die Hauptdatei erlaubt das an einzelnen Stellen oder überlässt es dem Programm. Die strengere Regel des Grund-Prompts (Regel 14) wurde beibehalten.
- Die Listen „als fehlend zu nennen“ sind zum Teil Arbeitsregeln der Hauptdatei, keine Aussage einer Quelle.

## Beispiele

| Fall | Module |
|---|---|
| Distale Radiusfraktur, Auftrag der Berufsgenossenschaft | `recht-guv.md`, `region-hand.md`, bei Bedarf `mde-hand.md` |
| Schultersturz mit strittiger Sehnenruptur, Berufsgenossenschaft | `recht-guv.md`, `region-schulter.md`, `bild-rotatorenmanschette.md` |
| Unterschenkelbruch mit Peroneuslähmung, Berufsgenossenschaft | `recht-guv.md`, `region-knie.md`, `mde-nerven.md` |

## Stand der Prüfung

- Die Zahlen jeder Datei wurden beim Schreiben Zeile für Zeile gegen die Hauptdatei nachgewiesen.
- Zusätzlich unabhängig gegengelesen: `mde-schulter.md` vollständig, `mde-hand.md` (Handgelenk, Unterarmdrehung, Daumen, Finger-Versteifungen), `mde-nerven.md` vollständig.
- Bei allen `bild-`Dateien wurden Quellenkürzel und Zahlen mit Einheit per Programm im zugehörigen Abschnitt der Hauptdatei wiedergefunden. Ob jede Zeile in der richtigen Spalte (für/gegen) steht, ist nicht unabhängig gegengelesen.
- Bei allen `recht-`Dateien (außer `recht-guv.md`, früher geprüft) wurden Quellenkürzel, Paragrafen und Zahlen per Programm im zugehörigen Abschnitt der Hauptdatei wiedergefunden. Eine juristische Gegenlesung gibt es nicht.
- Mit dem lokalen Modell getestet ist bisher nur der Grund-Prompt ohne Modul. Die Module selbst sind noch nicht getestet.
- Vor jeder echten Nutzung muss das Medizin-Team die Werte am Original bestätigen.
