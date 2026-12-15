# Plan: Guggenheim-Rahmen — Bild auf Leinen, vordere Kanten 3 mm abgerundet

## Ziel
- Das Bild liegt auf **Leinwand-Gewebe** (Leinen), nicht auf glattem Papier.
- Die **vorderen Kanten** der Leinwand (Umlauf der Bildfläche) sind mit **3 mm** Radius abgerundet. Das Bild läuft über die Rundung.

## Heute
`populate-floater-picture.ts`: Leinwandkörper = scharfkantige Box (Material `backWallMaterialId`, Paper), darauf eine flache Bild-Plane
(`createPassepartoutDisplayMeshes`, Papier-Finish mit Gloss-Regler, Passepartout).

## Umsetzung
1. **Leinwandkörper mit gerundeter Vorderkante:** Eigene Geometrie (Box, nur die vier vorderen Kanten mit 3 mm Radius,
   Rückkanten scharf), Front-UVs planar über die ganze Vorderfläche. Die Rundung bekommt das Randpixel des Bildes
   (kein Verzerren der Bildfläche, nur die 3 mm Rundung ist gestaucht).
2. **Bild auf Leinen:** Das Bild wird mit `createImageOnPresetMaterial` auf das Preset `material-fabric` (Leinen) gelegt,
   Gewebestruktur als Relief und Rauheit, Bild als Farbe. Der Körper hat damit Bild und Gewebe in **einem** Mesh,
   die flache Bild-Plane entfällt. Die Seiten der Leinwand bekommen dasselbe Leinen ohne Bild (Farbe Canvas-Weiß).
3. **Material-Slot:** Der Slot „Canvas sides“ steuert das Leinen-Preset (Default `material-fabric`), sodass es austauschbar bleibt.
4. Tests: Geometrie (Radius, Außenmaße unverändert, Front bleibt bei z = −4 mm), Material-Default.
5. Doku: `requirements-assets-picture-floater.md` (Offen-Liste: gerundete Kanten und Gewebe abhaken), Diary.

## Nebenwirkung
Der Floater hat danach **keine Bild-Oberfläche mehr aus der Image-Sektion** (Gloss, Emissive, Passepartout),
weil Bild und Leinen im selben Material liegen. Der Glanz kommt dann aus dem Leinen-Preset, nicht aus einem Gloss-Regler.

## Offene Fragen
1. „Vordere Ecken abgerundet“ = die vier **Kanten um die Bildfläche** (Umlauf, 3 mm). Oder nur die vier **Ecken** im Grundriss?
2. Ist es in Ordnung, dass die Image-Regler (Gloss, Emissive, Passepartout) beim Guggenheim-Rahmen entfallen?
