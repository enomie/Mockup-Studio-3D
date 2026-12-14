# Plan: Asset „Picture Frame Guggenheim“ (Schattenfugenrahmen)

## Ziel
Neues Asset neben `picture`: Keilrahmen-Leinwand in einer schlanken Holzleiste mit umlaufender Schattenfuge
(Referenz: Foto der Ecke, helles poriges Holz). Das Bild füllt die Leinwandfront randlos.

- `assetKind`: `picture-floater`
- UI-Label (Code ist Englisch-only): **Picture Frame Guggenheim**, Kategorie `print`

## Maße bei `sizeScale = 1` (Schätzung aus dem Foto, bitte bestätigen)
| Teil | Maß |
|---|---|
| Leinwand (Bildfläche) | Breite 500 mm, Höhe aus Bild-Seitenverhältnis (ohne Bild 50 × 60) |
| Keilrahmen-Tiefe | 20 mm, Kanten mit 2 mm Radius |
| Schattenfuge | 8 mm rundum (einstellbar) |
| Leiste, Breite von vorne | 15 mm (einstellbar) |
| Leiste, Tiefe | 30 mm |
| Leinwandfront unter Leistenfront | 4 mm |
| Außenmaß | Leinwand + 2 × (Fuge + Leiste) = + 2 × 23 mm |

## Einstellbar (Panel)
**Frame width** (Default 15 mm, 5–40 mm) und **Gap** (Default 8 mm, 3–20 mm), je Instanz, über die Scene-API;
Änderung baut die Geometrie neu. Tiefen bleiben fest und skalieren mit `sizeScale`.

## Aufbau
1. **Leiste:** `createExtrudedFrameGeometry` (vier Gehrungsleisten, UVs in Metern, Maserung läuft je Leiste längs).
2. **Fugenboden:** Die Leiste ist ein L-Profil: eine Holzplatte hinten schließt die Fuge, die Leinwand liegt darauf.
   Umgesetzt als flacher Boden (3 mm) im Frame-Material, so sieht man in der Fuge Holz und Schatten.
3. **Leinwand:** Box mit leicht gerundeten Kanten. Front = Bild (Cover, nie verzerrt, kein Passepartout-Default).
   Seiten = unbedrucktes Canvas-Weiß (wie im Foto).
4. **Kein Glas, keine sichtbare Rückwand.**

## Material
- Neues Preset **Wood Porous Beige** (`material-wood-porous-beige`): Profil `wood-porous` (unser Wood),
  helles Beige ca. `rgb(0.82, 0.72, 0.56)`, `roughness` 0.55. Default für die Leiste.
- Seiten der Leinwand: `material-paper`.
- Gewebestruktur auf der Bildfläche (im Foto gut sichtbar): **nicht in diesem Schritt**, eigener Folgeschritt.

## Geometries-Panel
`Frame` (inkl. Fugenboden) und `Canvas sides`, je Sichtbarkeit + Material. Bild wie bei `picture` über die Image-Sektion.

## Betroffene Dateien
- `src/scene/`: `asset-kind.ts`, `asset-kind-registry.ts`, `asset-faces.ts` (`isPictureAssetKind`), `asset-sizing.ts`,
  `geometry-parts-catalog.ts`, `geometry-visibility.ts`, `image-surface.ts`, `material-ids.ts`
- `src/data/`: `asset-catalog.ts`, `material-presets.ts`
- `src/engine/`: `asset-meshes/` (`addFloaterPicture`, Maße in `shared.ts`, Dispatch), `asset-system.ts`,
  `asset-system-rebuild.ts`; Collider in `src/physics/` = Außenquader
- `_docs/requirements/requirements-assets-picture-floater.md` (neu)

## Tests
Außenmaß und Bodenkontakt, Fugenbreite, Leinwand-Rücksprung, Seitenverhältnis mit Bild, Registry-Eintrag.
Danach `npx vitest run`, `npm run lint`, `npm run build` und Sichtprüfung im Browser (Port 4040) mit Ecken-Nahaufnahme.
