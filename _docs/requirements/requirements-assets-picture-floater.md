# Assets — Picture Frame Guggenheim (Schattenfugenrahmen)

`assetKind: picture-floater`, Kategorie `print`, Familie `picture`. Keilrahmen-Leinwand in schlanker Holzleiste mit
umlaufender Schattenfuge. Bild, Seitenverhältnis (nie verzerrt), Referenzbreite 50 cm und Image-Sektion wie bei
[`requirements-assets-picture-framed.md`](./requirements-assets-picture-framed.md).

## Maße bei `sizeScale = 1`
| Teil | Maß |
|---|---|
| Leiste, Ansichtsbreite | 10 mm, einstellbar 5–40 mm (**Frame width**) |
| Schattenfuge | 6 mm, einstellbar 3–20 mm (**Gap**) |
| Leiste, Tiefe | 30 mm |
| Keilrahmen-Tiefe | 20 mm |
| Leinwandfront unter Leistenfront | 4 mm |
| Außenmaß | Leinwand + 2 × (Fuge + Leiste) |

Frame width und Gap sind je Instanz in `floaterParams` gespeichert (`asset-floater-picture.ts`).

## Aufbau (`populate-floater-picture.ts`)
Leiste aus vier Gehrungsleisten (`createExtrudedFrameGeometry`), Fugenboden hinten (6 mm, Frame-Material, UVs in
Metern), Leinwandkörper (`floater-canvas-geometry.ts`) mit **3 mm abgerundeten Kanten um die Bildfläche**. Das Bild liegt auf
**Leinen** (`createImageOnPresetMaterial`, Preset aus Slot `backWallMaterialId`, Default `material-fabric`): ein Mesh für
Front + Rundung (planare UVs, nie verzerrt), ein Mesh für die Seiten. Kein Glas, keine Rückwand. Geometries: **Frame** und
**Canvas sides (linen)**. Frame-Default: `material-wood-porous-beige`.
Keine Image-Oberflächenregler (Gloss, Emissive, Passepartout) — nur die Bildauswahl.

## Offen
- Linen-Farbe der Seiten (Preset ist Jute-beige, Foto zeigt Canvas-Weiß).
