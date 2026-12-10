# Plan: Keine Bedienhilfen im Export

Status: wartet auf Freigabe

## Befund (2026-12-10)
`captureViewportImageFromEngine` (`src/engine/mockup-engine-capture.ts`) blendet nur die Physik-Testobjekte aus.
Alles andere, was in der Hauptszene liegt, wird mitfotografiert:
- Transform-Gimbal (`GizmoController.getHelper()`),
- Pin-Kugeln des Tuchs (`FabricClothPinSet`),
- vermutlich die Punkt-Griffe der Patches (`TrianglePatchGizmoController`).

## Umsetzung
- Ein Push/Pop `ExportHideHelpers` im Capture-Host: merkt sich die Sichtbarkeit dieser drei, blendet sie aus
  und stellt sie im `finally` wieder her. Auswahl und Werkzeug bleiben unverändert.
- Test: während des Renderns unsichtbar, danach wie vorher (auch bei Fehler).
- Prüfen: Export mit aktivem Gimbal und gepinnter Ecke.

Vor dem Push: `npx vitest run`, `npm run lint`, `npm run build`.
Hinweis: Die Codeänderung lädt die offene Seite neu; erst umsetzen, wenn der Bildschirm frei ist.
