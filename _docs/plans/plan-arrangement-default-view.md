# Plan: Ansicht als Default eines Built-in-Arrangements

## Ziel
Beim Laden von **Framed print** steht die Kamera in der Ansicht, die der User gerade im Viewport eingestellt hat (nicht in der allgemeinen Default-Ansicht).

## Heute
Arrangements enthalten **keine Kamera** (`requirements-arrangements-and-persistence.md`): Laden lässt die Kamera unverändert. Die Taste **Default (1)** geht auf die feste Scene-Default-Ansicht (`src/data/camera-views.ts`).

## Umsetzung
1. `ArrangementPreset` bekommt ein optionales Feld `cameraView` (position, target, fov; ohne Projection, wie bei den Slots).
2. Laden eines Arrangements mit `cameraView` setzt das Framing der Kamera darauf. Ohne Feld bleibt alles wie heute (Clothing, Devices, Beverages, Car ändern sich nicht).
3. **Default (1)** verwendet bei so einem Arrangement ebenfalls diese Ansicht (aktives Arrangement → eigener Default).
4. Die aktuelle Kameralage lese ich aus der laufenden App aus und trage sie in `builtin-arrangements.ts` für **Framed print** ein.
5. Tests: Preset hat `cameraView`, Laden setzt das Framing, andere Arrangements unverändert. Doku: Arrangements-Doc und Camera-Doc.

## Nicht enthalten
Licht (Key links, Fill rechts oben) und Environment bleiben unverändert, sie sind kein Teil von Arrangements.
