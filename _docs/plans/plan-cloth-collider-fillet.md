# Plan: Stoff-Kollision bei abgerundeten Körpern

Status: wartet auf Freigabe

## Problem
Beim Default (Würfel 30 cm, Kantenradius 5 cm) sticht der Würfel durch das Tuch.

## Ursache
`blockColliderShapeFromParams` liefert Halbmaße im Rapier-Format: **innerer** Kern, der Radius kommt außen dazu.
Die Stoff-SDF (`sdfRoundBoxLocal`) erwartet die **äußeren** Halbmaße. Das Tuch kollidiert deshalb mit einem zu kleinen Würfel.

| Radius | Würfelfläche liegt außerhalb des Stoff-Colliders |
|---|---|
| 5 mm | 0 mm (Fehler hebt sich mit dem 5-mm-Rand auf) |
| 50 mm | 45 mm |

Zylinder haben denselben Fehler: Bei Kantenradius > 0 bekommt der Stoff nur den inneren Kern, ohne Radius
(`cylinderColliderShapeFromParams` → `build-scene-collider-snapshot.ts`). Das Wheel-Car-Shape ist dabei mitzuprüfen.

## Lösung
1. `src/physics/cloth/build-scene-collider-snapshot.ts`: beim Block den Radius zu den Halbmaßen addieren.
2. Zylinder: Radius und halbe Höhe ebenso auf Außenmaß bringen. Die Kante bleibt für den Stoff scharf (wie in v1).
3. Wheel-Car-Shape prüfen und bei Bedarf gleich behandeln.
4. Rapier (starre Körper) bleibt unverändert.

## Tests
- Collider-Snapshot: Außenmaß = Mesh + 5 mm, bei Radius 0, 5 mm und 50 mm (Block und Zylinder).
- Fall-Test: Tuch auf Würfel mit 50 mm Radius, kein Vertex liegt im Würfel.
- `npx vitest run`, `npm run lint`, `npm run build`, danach Sichtprüfung im Browser.
