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
- Sie enthalten keine Wertetabellen (keine Gliedertaxe-, GdB- oder GdS-Werte). Orientierungswerte stehen in eigenen Dateien: `mde-` (gesetzliche Unfallversicherung), `gliedertaxe-` (private Unfallversicherung), `gdb-` (Schwerbehindertenrecht).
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
- Das Modell legt keine MdE fest. Es zitiert höchstens einen Wert wörtlich mit Quelle und Stand und schreibt danach `[gutachterliche Festlegung erforderlich]`. Seit 28.11.2026 macht es daraus einen gekennzeichneten Vorschlag („Vorschlag (keine Festlegung): …“, Regel 22 des Grund-Prompts); die Festlegung bleibt beim Menschen.
- Je Zeile stehen alle Quellen nebeneinander. Bei abweichenden Zahlen steht `Quellenkonflikt:`.
- Kürzel: DGUV 2025 = DGUV-Konsens 12/2025 (Neufälle ab 01.01.2026), DGUV 2019 = DGUV-Konsens 10/2019, DGOU 2021 = Fachgesellschaft, GK14 = Weise/Schiltenwolf 2014, GK08 = Weise/Schiltenwolf 2008, LUD25 = Ludolph 2025 (kennt den DGUV-Konsens 12/2025 nicht).
- Zeilen aus der Warnliste (Teil W der Hauptdatei) und der Offen-Liste (Teil G) sind nicht enthalten.
- Die Werte gelten nicht für private Unfallversicherung, GdB oder Rentenversicherung.

## Orientierungswerte Invalidität (nur private Unfallversicherung)

| Datei | Inhalt | Teil der Hauptdatei |
|---|---|---|
| `gliedertaxe-allgemein.md` | Musterwerte der Gliedertaxe (AUB 2020 neben AUB 88), Beinlängendifferenz, Achsabweichung, Endoprothese, Thrombosefolgen | R2 Gliedertaxe, R2-INV-ALLG |
| `gliedertaxe-schulter.md` | Schulter und Oberarm (beide Lesarten) | R2-INV-SCH |
| `gliedertaxe-ellenbogen.md` | Ellenbogen und Unterarm | R2-INV-ELL |
| `gliedertaxe-hand.md` | Handgelenk, Hand und Finger | R2-INV-HAN |
| `gliedertaxe-huefte.md` | Hüfte und Oberschenkel | R2-INV-HUE |
| `gliedertaxe-knie.md` | Knie und Unterschenkel | R2-INV-KNI |
| `gliedertaxe-fuss.md` | Sprunggelenk, Fuß und Zehen | R2-INV-FUS |
| `gliedertaxe-wirbelsaeule.md` | Becken, Brustkorb, Bauchdecke (außerhalb der Gliedertaxe, Prozent); für die Wirbelsäule selbst bewusst kein Wert | R2-INV-WS |

Regeln für diese Module:
- Das Modell legt keinen Invaliditätsgrad fest. Es zitiert höchstens eine Zeile wörtlich mit Quelle und Stand und schreibt danach `[gutachterliche Festlegung erforderlich]`. Seit 28.11.2026 macht es daraus einen gekennzeichneten Vorschlag („Vorschlag (keine Festlegung): …“, Regel 22 des Grund-Prompts); die Festlegung bleibt beim Menschen.
- Die Werte sind Bruchteile (Zwanzigstel) des Arm-, Hand-, Bein- oder Fußwerts. Das Modell rechnet sie nicht in Prozent um, denn der Prozentwert hängt vom Vertrag ab.
- Die Musterwerte der Gliedertaxe sind unverbindlich. Maßgeblich ist der Versicherungsschein.
- Kürzel: FGIMB 2024 = Bemessungsempfehlungen der Fachgesellschaft, Stand 09/2024. LUD25 = Ludolph 2025 (Abdruck der FGIMB-Empfehlungen „Stand 04/2024“). GK14 = zurückgenommene ältere Empfehlungen, in den Zeilen als „älterer Tabellenstand“ gekennzeichnet.
- Aus Platzgründen fehlen fast alle Angaben aus GK08 und einige seltene Zeilen (z. B. Sensibilitätsverluste der Finger, Meniskus, Krallenzehen, Klump- und Hohlfuß). Dadurch fehlt an wenigen Zeilen der Vermerk `Quellenkonflikt:`, obwohl die Hauptdatei dort einen abweichenden älteren Wert nennt.
- Kein Modul für Nervenausfälle: Die Hauptdatei gibt vor, dass dort kein Wert genannt und auf das neurologische Zusatzgutachten verwiesen wird.
- Schulter: Die Prozentwerte „außerhalb der Gliedertaxe“ stammen aus einem einzigen Lehrbuch (LUD25 Tab. 5.19); der Abgleich mit der Zeitschriftenfassung ist in der Hauptdatei noch offen.

## Orientierungswerte GdB (Schwerbehindertenrecht; der amtliche Text sagt „GdS“)

| Datei | Inhalt | Teil der Hauptdatei |
|---|---|---|
| `gdb-allgemein.md` | Endoprothesen (Mindestwerte), aseptische Nekrosen, Arm- und Beinverkürzung | R5-GdB-ALLG |
| `gdb-verluste.md` | Verluste an Arm und Bein | R5-GdB-ALLG |
| `gdb-nerven.md` | vollständige Nervenausfälle an Arm und Bein | R5-GdB-ALLG |
| `gdb-schulter.md` | Schulter und Oberarm | R5-GdB-SCH |
| `gdb-ellenbogen.md` | Ellenbogen und Unterarm | R5-GdB-ELL |
| `gdb-hand.md` | Handgelenk, Hand und Finger | R5-GdB-HAN |
| `gdb-huefte.md` | Hüfte, Oberschenkel und Becken | R5-GdB-HUE |
| `gdb-knie.md` | Knie und Unterschenkel | R5-GdB-KNI |
| `gdb-fuss.md` | Sprunggelenk, Fuß und Zehen | R5-GdB-FUS |
| `gdb-wirbelsaeule.md` | Wirbelsäule | R5-GdB-WS |

Regeln für diese Module:
- Das Modell legt keinen GdB fest und bildet keinen Gesamt-GdB. Es zitiert höchstens eine Zeile wörtlich und schreibt danach `[gutachterliche Festlegung erforderlich]`. Seit 28.11.2026 macht es daraus einen gekennzeichneten Vorschlag („Vorschlag (keine Festlegung): …“, Regel 22 des Grund-Prompts); die Festlegung bleibt beim Menschen.
- Enthalten sind nur die amtlichen Zeilen der Versorgungsmedizin-Verordnung (Teil B Nr. 18, Stand laut Hauptdatei: zuletzt geändert 29.09.2025, abgerufen 27.11.2026). Lehrbuchwerte fehlen bewusst: Die Hauptdatei gibt vor, dass nur die amtliche Zeile ausgegeben wird.
- Nicht enthalten: chronische Osteomyelitis (in der Hauptdatei noch am amtlichen Text zu prüfen), die Schmerz-Sätze (dort Quellenkonflikt), Klumpfuß und Zehenverkrümmungen (Platz).
- In `gdb-fuss.md` sind einige Befundtexte gekürzt („OSG/USG“, „wie vor“); die Werte sind unverändert.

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
| Knieverletzung, private Unfallversicherung | `recht-puv.md`, `region-knie.md`, bei Bedarf `gliedertaxe-knie.md` |
| Hüftprothese, Antrag beim Versorgungsamt | `recht-schwerbehinderung.md`, `region-huefte.md`, bei Bedarf `gdb-allgemein.md` |

## Stand der Prüfung

- Die Zahlen jeder Datei wurden beim Schreiben Zeile für Zeile gegen die Hauptdatei nachgewiesen.
- Zusätzlich unabhängig gegengelesen: `mde-schulter.md` vollständig, `mde-hand.md` (Handgelenk, Unterarmdrehung, Daumen, Finger-Versteifungen), `mde-nerven.md` vollständig.
- Bei allen `bild-`Dateien wurden Quellenkürzel und Zahlen mit Einheit per Programm im zugehörigen Abschnitt der Hauptdatei wiedergefunden. Ob jede Zeile in der richtigen Spalte (für/gegen) steht, ist nicht unabhängig gegengelesen.
- Bei allen `recht-`Dateien (außer `recht-guv.md`, früher geprüft) wurden Quellenkürzel, Paragrafen und Zahlen per Programm im zugehörigen Abschnitt der Hauptdatei wiedergefunden. Eine juristische Gegenlesung gibt es nicht.
- Bei allen `gliedertaxe-` und `gdb-`Dateien wurde jede Tabellenzeile beim Schreiben per Programm gegen die Hauptdatei geprüft und danach ein zweites Mal unabhängig (Zahlen je Zeile). Die Schulter-Prozentwerte und die Musterwerte der Gliedertaxe wurden von Hand verglichen.
- Getestet am 28.11.2026 mit `qwen3.8:27b` auf RunPod (je ein Lauf, vier Fälle, Programm `prompt/modultest/modultest.js`, Ergebnisse in `ergebnisse/modultest-…`). GdB- und Gliedertaxe-Vorschläge kamen in der richtigen Form. Beim MdE-Vorschlag fürs Handgelenk wurde eine nicht passende Tabellenzeile gewählt; im Schulterfall standen Überlegungen des Modells im Entwurf. Mit dem kleinen Modell auf dem Mac sind die Module nicht getestet.
- Vor jeder echten Nutzung muss das Medizin-Team die Werte am Original bestätigen.
