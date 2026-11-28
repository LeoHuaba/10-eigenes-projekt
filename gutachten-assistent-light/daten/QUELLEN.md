# Datenquellen

| Datei oder Ordner | Inhalt | Herkunft und Lizenz |
|---|---|---|
| `beispiel-befunde/` | Testfall 1: distale Radiusfraktur rechts, 2 Dokumente (Erstbericht, OP und Verlauf) | Frei erfunden vom Team, medizinisch nicht geprüft |
| `beispiel-befunde-spg/` | Testfall 2: Sprunggelenksfraktur Weber B rechts, 3 Dokumente (Anamnese, Untersuchung, Röntgen), mit eingebautem Widerspruch beim Unfalltag | Frei erfunden (Max), medizinisch nicht geprüft |
| `beispiel-gutachten-entwurf-fiktiv.md` | Mit Qwen 3.5 9B erzeugter Entwurf zu Testfall 1, zum Vergleich | KI-Ausgabe aus erfundenen Daten |
| `privat/` | Echte, anonymisierte Unterlagen nur zum lokalen Test | **Nur lokal. Steht in `.gitignore`, wird nie hochgeladen.** |

## Regeln
- Im Repository nur erfundene oder offen lizenzierte Daten. Niemals echte Patientendaten.
- Echte (auch anonymisierte) Unterlagen nur in `daten/privat/` und nur mit dem lokalen Modell verwenden.
- Die Lizenz vor dem Herunterladen prüfen und hier notieren. CC BY verlangt die Namensnennung.
