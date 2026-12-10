# Plan: „Fabric Silk“ so schön wie Brushed Aluminum

Status: wartet auf Freigabe
Ergänzt `plan-silk-streaks.md` (Streifenstruktur, umgesetzt).

## Befund (2026-12-10)
Am Motiv „Pariser Impressionen“ wirkt Brushed Aluminum klar besser: satte Farben, Glanz in Motivfarbe, tiefe Falten.
Fabric Silk wirkt milchig und wie Plastik.

| Wert | Fabric Silk | Brushed Aluminum |
|---|---|---|
| metalness | 0 | 1 |
| roughness | 0,18 | 0,28 |
| anisotropy | 0,85 | 0,25 |
| clearcoat | 0,3 | – |
| sheen | 1 | – |

Vermutete Gründe: Clearcoat und der Glanz eines Nicht-Metalls sind **weiß** und legen sich über das Motiv,
dazu hellt Sheen die Falten auf. Beim Metall ist der Glanz in der **Bildfarbe** getönt.

## Ziel
Fabric Silk bekommt diesen Charakter, bleibt aber Stoff (nicht spiegelnd wie Folie). Ohne Bild sieht es wie
helle Seide aus, nicht silbern.

## Umsetzung (`material-silk` in `src/data/material-presets.ts`)
Startwerte, per Augenschein zu justieren:
- `clearcoat` entfällt.
- `sheen` 1 → 0,3.
- `metalness` 0 → 0,6 (Glanz nimmt die Motivfarbe an).
- `roughness` 0,18 → 0,3.
- `anisotropy` 0,85 → 0,3.
- Streifen (`silk-fine`) bleiben unverändert.

`src/materials/material-spec.ts` und die betroffenen Tests ziehen mit.

## Vergleich vor dem Festlegen
Gleiche gebackene Pose, gleiche Kamera, im Browser: Aluminium, Silk alt, Silk neu mit
`metalness` 0,4 / 0,6 / 0,8. Du wählst den Wert. Zusätzlich ein helles Motiv und „ohne Bild“ prüfen.

## Danach
- Default-Szene wieder auf `material-silk` stellen.
- Entscheidung ins Tagebuch, diesen Plan löschen.
- Vor dem Push: `npx vitest run`, `npm run lint`, `npm run build`.
