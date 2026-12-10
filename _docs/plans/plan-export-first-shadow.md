# Plan: Falscher Schatten beim ersten Export

Status: wartet auf Freigabe

## Problem
Der erste PNG-Export nach dem Laden der Seite zeigt statt des weichen Schattens eine große graue Fläche
mit harten Kanten über dem Boden. Weitere Exporte ohne Neuladen sind korrekt.
Nachgestellt am 2026-12-10 (1:1, 3840 px, Default-Szene mit gefallenem Tuch).

## Vermutete Ursache (noch nicht bewiesen)
`captureViewportImageFromEngine` hebt die Shadow-Map für den Export von 4096 auf 8192 an
(`pushExportShadowQuality` → `applyShadowMapQuality` verwirft `shadow.map`) und rendert danach nur **einen**
Frame. Beim ersten Mal dürfte die neue Map in diesem Frame noch nicht gültig sein.

## Vorgehen
1. Ursache bestätigen: Export testweise ohne Anheben der Map-Größe; der erste Export muss dann korrekt sein.
2. Beheben, bevorzugt in dieser Reihenfolge:
   - Map nicht selbst verwerfen, sondern nur `mapSize` ändern und Three.js die Größe anpassen lassen.
   - Falls das nicht reicht: nach dem Umschalten einen Vorlauf-Frame rendern, dann erfassen.
3. `mockup-engine-capture.test.ts` (oder neu) für die Reihenfolge der Render-Aufrufe.

## Abnahme
Seite neu laden, **erster** Export hat denselben Schatten wie der Viewport.
`npx vitest run`, `npm run lint`, `npm run build`.
