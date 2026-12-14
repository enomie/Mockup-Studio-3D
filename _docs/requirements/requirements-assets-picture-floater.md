# Assets — Picture Frame Guggenheim (Schattenfugenrahmen)

`assetKind: picture-floater`, Kategorie `print`, Familie `picture`. Keilrahmen-Leinwand in schlanker Holzleiste mit
umlaufender Schattenfuge. Bild, Seitenverhältnis (nie verzerrt), Referenzbreite 50 cm und Image-Sektion wie bei
[`requirements-assets-picture-framed.md`](./requirements-assets-picture-framed.md).

## Maße bei `sizeScale = 1`
| Teil | Maß |
|---|---|
| Leiste, Ansichtsbreite | 10 mm, einstellbar 5–40 mm (**Frame width**) |
| Schattenfuge | 8 mm, einstellbar 3–20 mm (**Gap**) |
| Leiste, Tiefe | 30 mm |
| Keilrahmen-Tiefe | 20 mm |
| Leinwandfront unter Leistenfront | 4 mm |
| Außenmaß | Leinwand + 2 × (Fuge + Leiste) |

Frame width und Gap sind je Instanz in `floaterParams` gespeichert (`asset-floater-picture.ts`).

## Aufbau (`populate-floater-picture.ts`)
Leiste aus vier Gehrungsleisten (`createExtrudedFrameGeometry`), Fugenboden hinten (6 mm, Frame-Material, UVs in
Metern), Leinwandkörper als Box, Bild auf der Front. Kein Glas, keine Rückwand. Geometries: **Frame** und
**Canvas sides**. Defaults: `material-wood-porous-beige`, Seiten `material-paper`.

## Offen
- Gerundete Leinwandkanten (die Bildfläche ist eine ebene Plane, daher vorerst scharfe Kanten).
- Gewebestruktur auf der Bildfläche.
