# Job: Kunstdrucke gerahmt

Arbeitsdokument. Der Auftrag steht hier, die Schritte kommen auf Ansage.

## Material
- Ordner: `public/jobs/kunstdrucke-gerahmt/` (10 Kunstdrucke als JPG, Maße im Dateinamen: 50×60 und 60×50 cm)
- Rahmen: Asset **Picture Frame Guggenheim** (`picture-floater`)

## Vorgaben vom User
- Zwei neue **Built-in-Arrangements** (Presets in `src/data/builtin-arrangements.ts`, Default = mitgeliefert).
- **Arrangement 1:** Wand mit Guggenheim-Rahmen, Hochformat 50 × 60 cm, Rahmen hängt an der Wand.
- Arrangement 2: _(folgt)_

## Schritte
### Arrangement 1: Wand + Guggenheim-Rahmen
- Neuer Eintrag `builtin-arrangement-wall-frame` (Name z. B. „Framed print“) in `ARRANGEMENT_PRESETS`.
- `ArrangementSpawn` kann bisher keine Wand-Maße, kein Bild und keine Höhe über dem Boden für Mittel-Pivot-Assets
  (`positionY` gilt nur für Foot-Pivot). Erweitern um `wallParams`; `positionY` auch für den Rahmen (Mittelpunkt).
- Wand: `wall`, Default-Maße 4 × 4 m, 0,4 m dick; Rahmen vor der Wandfront (Wandvorderseite zeigt nach +Z,
  Rahmenrückseite bündig an der Wand, kein Spalt).
- Rahmen: `picture-floater`, Bild 50 × 60 (Hochformat), Mitte auf Augenhöhe ca. 1,5 m.
- Test: Preset spawnt beide Assets, Rahmenrückseite liegt auf der Wandfront.

### Offene Fragen
1. Welches der 10 Bilder (die 50×60-Hochformat-Drucke sind: auf dem Weg ins Kino, Stadtbahn, bevor der Tag kommt,
   Stadtplatz, beste Freunde, Traumwege)? Die Bilder liegen in `public/jobs/`, nicht in der Images-Bibliothek,
   ein Built-in-Arrangement braucht aber ein eingebautes Bild (`generate-builtin-images.ts`) oder bleibt ohne Bild.
2. Wandgröße und Hänghöhe so übernehmen?
3. Soll eines der neuen Arrangements die App-Start-Szene werden (heute „Clothing“)?
4. Arrangement 2: was ist es?
