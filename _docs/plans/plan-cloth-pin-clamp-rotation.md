# Plan: Silk-Pins als drehbare Klammer

## Ziel
Ein Pin soll auch gedreht werden können. Die Drehung bestimmt, in welche Richtung die gehaltene Ecke zeigt.

## Heute
Ein Pin hält genau einen Gitterpunkt (`pinnedFlags`, `verlet.ts`). Der Stoff dreht sich frei darum,
eine Drehung des Pins hätte keine Wirkung.

## Modell
- Pro Pin zusätzlich zur Position (`sim.pinCorners`):
  - `rotation`: Drehung im Entity-Lokalraum, Start 0.
  - `radiusM`: Klammergröße 0–0,05 m, Start **0** (Nadel wie heute).
- Alle vier Pins werden in `sim.pins[4] = { position, rotation, radiusM }` zusammengefasst; `pinCorners`
  entfällt (keine Migration, siehe `AGENTS.md`).

## Verhalten
- Die Klammer hält alle Gitterpunkte, deren Abstand zur Ecke **im flachen Tuch** höchstens `radiusM` ist.
- Zielposition je Punkt: Pinposition + Pindrehung × (flacher Versatz zur Ecke). Bei Drehung 0 liegt das
  gehaltene Stück also flach und waagrecht in Tuchrichtung.
- Kein Sprung: Ändert sich Position oder Drehung, wandert das Stück in kleinen Schritten zum Ziel
  (wie `GRIP_MAX_STEP_M` beim Grab-Werkzeug).
- Im Freeze fällt das Tuch nach, wie beim Verschieben. Dabei können sich von Hand geformte Falten glätten.
- Wird die Klammergröße von 0 erhöht, biegt sich die Ecke in die flache Lage.

## Bedienung
- Scene-Panel, „Fabric simulation“: für den aktiven Pin „Clamp size“ (m) und Rotation X/Y/Z (Grad).
- `R` zeigt am aktiven Pin den Dreh-Gizmo (nur bei Klammergröße > 0).
- Viewport: Die Klammer wird als flache Scheibe in Pinfarbe gezeigt, damit man die Lage sieht.
  Sie ist eine Bedienhilfe und wird beim Export ausgeblendet.
- Anklicken und Ziehen bleibt unverändert.

## Schritte
1. Modell: `asset-fabric-cloth.ts`, Arrangement „Clothing“ (`pinAnchors` in `asset-system.ts`).
2. Simulation: Zielpositionen aller gehaltenen Punkte statt eines Punkts je Ecke
   (`fabric-cloth-verlet-session.ts`, `verlet.ts`, `types.ts`); Drehung und Radius in die Weck-Signatur.
3. Gizmo und Scheibe: `fabric-cloth-pins.ts`, `gizmo-interaction-controller.ts`.
4. Panel: `FabricClothFields.tsx`, Aufruf über `SceneApi`.
5. Bedienanleitung und Diary nachführen.

## Prüfen
Tests: gehaltene Punkte und Zielpositionen bei Drehung; Radius 0 ergibt dasselbe wie heute. Dann
`npx vitest run`, `npm run lint`, `npm run build` und im Browser an einer Szenenkopie drehen.

## Grenzen
- Wirkung vor allem nahe der Ecke; weiter weg bestimmen Schwerkraft und Körper den Wurf.
- Keine Selbstkollision: Starkes Verdrehen kann den Stoff durch sich selbst führen.
