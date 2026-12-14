# Plan: Silk-Pins im Viewport anwählen und ziehen

## Fehler
Die Pin-Kugeln lassen sich im Viewport nicht anklicken.

## Ursache (aus dem Code gelesen, noch nicht im Browser nachgestellt)
- `SelectionController.pickAt` prüft Patch-Handles, Assets und Lichter, aber keine Pins. Die Pins hängen
  direkt an der Szene und haben keine `entityId`.
- Ein Klick auf eine Kugel trifft deshalb das, was dahinter liegt, oder hebt die Auswahl auf.
- Der Gizmo sitzt immer am „Active pin“. Umschalten geht nur über das Dropdown im Scene-Panel.
- Zusätzlich ist die Kugel klein (Radius 9 mm) und im Werkzeug `W` gibt es keinen Gizmo.

## Änderung
1. **Anklicken:** `pickAt` prüft sichtbare Pins zuerst, mit Fangradius am Bildschirm (ca. 14 px).
   Ein Treffer wählt das Tuch und setzt diesen Pin als aktiv, auch wenn die Kugel hinter Stoff liegt.
2. **Direkt ziehen:** Pin mit der Maus greifen und in der Ebene parallel zum Bild verschieben, in jedem
   Werkzeug außer Grab. Läuft über das vorhandene `applyPinDrag`. Der Gizmo (`E`) bleibt für
   achsgenaues Schieben.
3. **Panel:** „Active pin“ zeigt den Wert der Engine, auch nach einem Klick im Viewport.
4. **Sichtbar:** der aktive Pin bekommt eine eigene Farbe.

Wie bisher gibt es Pins nur während der Simulation und im Freeze.

## Dateien
- `src/engine/fabric-cloth-pins.ts` (Pickables, Farbe)
- `src/engine/selection-controller.ts`, `viewport-input-controller.ts` (Treffer, Ziehen)
- `src/engine/mockup-engine.ts`, `gizmo-interaction-controller.ts` (Verdrahtung)
- `src/ui/panels/entity-fields/FabricClothFields.tsx` (Active pin)

## Prüfen
Tests für Treffer mit Fangradius und Aktiv-Setzen, `npx vitest run`, `npm run lint`, `npm run build`,
danach im Browser: Start, Freeze, jede Ecke anklicken und ziehen.
