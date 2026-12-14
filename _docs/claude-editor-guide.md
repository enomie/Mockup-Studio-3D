# Bedienanleitung für Claude: Editor und Silk-Physik

Zweck: In einer neuen Sitzung ohne Vorwissen ein Seidentuch aufbauen, fallen lassen, backen und exportieren.
Stand 2026-12-10. Wenn sich UI oder Code ändern, diese Datei mitpflegen.

## 1. Grundregeln
- Der Dev-Server läuft beim User auf `http://localhost:4040/`. Keinen eigenen starten.
- Im eingebauten Browser arbeiten, der User schaut zu und greift selbst ein.
- Nur das tun, was verlangt ist. Backen oder Defaults ändern erst auf Ansage.
- Der User will beim Aussehen Ergebnisse sehen, nebeneinander verglichen, keine Theorie.

## 2. Aufbau der Oberfläche
- **Links:** Bibliotheken (Scenes, Environments, Light rigs, Arrangements, Assets, Profiles, Images, Colors, Materials).
- **Rechts:** Objektliste der Szene, daneben die Panels Scene, Environment, Camera, Lighting, Physics, Export, Settings.
- **Scene-Panel** zeigt die Felder des gewählten Objekts (erst in der Objektliste anklicken).
- **Oben:** Ansichten (Persp, Ortho, Front …), Kamera-Slots, Speichern, Export, Teilen; darunter Undo/Redo.
- **Werkzeuge:** `W` Auswählen, `E` Verschieben, `R` Drehen, `T` Skalieren.
- Koordinaten: Y oben, Norden = −Z, Osten = +X. „Hinten rechts“ = +X/−Z.

Klickpunkte hängen von der Fenstergröße ab. Immer erst Screenshot oder `find`, nie alte Koordinaten übernehmen.

## 3. Ablauf Seidentuch
1. **Default-Szene laden:** Arrangements → Clothing. Ein Neuladen der Seite stellt dagegen die zuletzt
   gespeicherte Szene wieder her, nicht die Default-Szene. Undo holt die Szene vor dem Laden zurück.
2. **Motiv:** Images → Bild laden, dann am Tuch unter Scene → Image wählen.
3. **Bordüre:** Scene → Border: Enable, Width `0.0030` (3 mm), Color = häufigste Farbe am Bildrand.
4. **Fallen lassen:** Physics → Start, 6–8 s warten, Freeze. `Reset` setzt das Tuch flach zurück.
5. **Backen:** Physics → Bake. Das gebackene Tuch steht an derselben Stelle (und unten in Assets).
   Aus Assets neu platziert liegt es versetzt.
6. **Export:** Export-Button oben. 1:1 ergibt 3840×3840 PNG (ca. 10 MB). Für Transparenz zusätzlich
   „Contact shadows only“, sonst füllt der Boden das Bild.

Bedienhilfen (Gimbal, Pin-Kugel, Griffe, Raster) werden beim Export ausgeblendet (`src/engine/export-hide-helpers.ts`).

**Falten von Hand (Physics-Panel):** Start → Freeze → Grab (oder `G`) → ziehen (Shift hebt, Alt glättet,
`[` `]` Griffgröße, Cmd+Z) → Bake. Bake setzt das gebackene Tuch an dieselbe Stelle und blendet das lebende
aus; Reset tauscht zurück. Der eingebaute Browser beantwortet `window.confirm` still mit Abbrechen.

## 4. Default-Szene „Clothing“
Definiert in `src/data/builtin-arrangements.ts`:
- Kugel Radius 0,19 m bei x 0,171 / z −0,173.
- Tuch 90×90 cm, Höhe 0,5 m, Material `material-silk`, Fallverhalten `silk`, Bordüre 3 mm.
- 1 gepinnte Ecke (hinten rechts), Anker x 0,282 / y 0,0006 / z −0,34.

## 5. Silk-Physik

### Verfahren
Eigene Verlet-Simulation auf der CPU (`src/physics/cloth/verlet.ts`), nicht Rapier. Rapier bewegt nur die
festen Körper. Pro Frame (1/60 s) 6 Teilschritte: vorhersagen → (Abstände lösen → Kollision) × 5 → Reibung → Pins.

- Gitter: Zellen 12,5 mm, höchstens 64 pro Achse (90-cm-Tuch: 64×64). Backen verfeinert ×3 (192×192, 74k Dreiecke).
- Kollision mit Boden, Block, Zylinder, Kugel, Autorad. **Nicht** mit anderen Tüchern, gebackenen Teilen
  oder sich selbst.
- Abstand zur Oberfläche ca. 5 mm. Schermfedern fest mit 0,85, Biegefedern nach Regler.
- Bewegt sich 30 Frames lang nichts, schläft das Tuch; jede Änderung an Reglern, Pins oder Körpern weckt es.

### Regler (`src/config/fabric-physics-presets.ts`)
| Regler | Bereich | Silk | Wirkung bei höherem Wert |
|---|---|---|---|
| Bending stiffness | 0–1 | 0,25 | steifer, weniger und größere Falten |
| Gravity | 1–12 | 4,2 | fällt schneller und schwerer |
| Damping | 0,92–0,995 | 0,985 | behält mehr Schwung (weniger Bremsung) |
| Friction | 0,1–0,98 | 0,88 | rutscht weniger |

Weitere Presets: Satin (5,8 / 0,982 / 0,40 / 0,70), Linen (8,5 / 0,965 / 0,75 / 0,95),
Chiffon (2,2 / 0,992 / 0,08 / 0,60), Reihenfolge Gravity / Damping / Bending / Friction.
Fallverhalten und Oberflächenmaterial sind unabhängig voneinander.

### Pins
- „Pinned corners“ 0–4, Reihenfolge: hinten rechts, hinten links, vorne links, vorne rechts.
- Pin-Kugel anklicken (Fangradius 14 px) wählt sie (orange). Direkt ziehen verschiebt sie parallel zum Bild;
  achsgenau mit `E` und Gizmo. Während Simulation und Freeze; im Freeze fällt das Tuch nach.
- **Klammer:** „Clamp size“ (0–5 cm, 0 = Nadel) hält ein Stück Stoff flach; „Clamp rot X/Y/Z“ oder `R` mit
  Gizmo dreht es. Eine durchscheinende Scheibe zeigt die Lage.
- Pins liegen in `sim.pins` (position, rotation, radiusM), lokal zum Tuch. **Offen:** Größenänderung im Panel verschiebt die Anker nicht mit.
- Tuch drehen oder Höhe ändern: erst Reset, dann wieder Start.

### Den Faltenwurf gestalten
Wirksam sind: Position und Radius des Körpers darunter, Lage der gehängten Ecke, Starthöhe, Drehung des Tuchs.
Die Simulation ist wiederholbar: gleiche Werte ergeben praktisch denselben Wurf, gut für Materialvergleiche.

## 6. Silk-Material
`material-silk` in `src/data/material-presets.ts`, Muster in `src/materials/procedural/silk-fine.ts`.
- Glanz wie Brushed Aluminum: metalness 1, roughness 0,28, anisotropy 0,25. Kein Sheen, kein Clearcoat
  (deren weißer Glanz machte das Motiv milchig, der User hat das mehrfach abgelehnt).
- Bürstung in zwei um 90° gekreuzten Richtungen plus winzige Punkte.

**Falle:** Jedes gespeicherte Projekt hält eine Kopie aller eingebauten Materialien. Geänderte Code-Werte
wirken dort **nicht**, und es gibt keinen Reset-Knopf. Vor jedem Materialvergleich prüfen, welche Werte
wirklich aktiv sind (IndexedDB, Datenbank `mockup-studio-3d`, Store `project`). Aktualisieren in der Seite:

```js
const m = await import('/src/data/material-presets.ts');
const s = await import('/src/ui/store/app-store-materials.ts');
const p = m.MATERIAL_PRESETS.find((x) => x.id === 'material-silk');
// updateMaterial merges: fields the preset no longer has must be cleared explicitly.
s.updateMaterial(p.id, { ...p, sheen: undefined, sheenRoughness: undefined, clearcoat: undefined, clearcoatRoughness: undefined });
```
Nach Hot-Reloads trifft `import('/src/…')` ohne Zeitstempel eine Kopie, nicht die laufende App: die URL mit
`?t=…` aus `performance.getEntriesByType('resource')` nehmen und das Ergebnis in IndexedDB prüfen.
Dasselbe gilt für Licht (`patchLighting` in `app-store-internals.ts`).

Das ändert die Daten des Users: nur tun, wenn die Kopie keine eigenen Anpassungen enthält.

## 7. Helfer für den Browser (nur zum Bedienen und Prüfen)

**Job-Bild laden** (Bilder in `public/jobs/silk-webshop-images-flat/`, nicht im Git): auf dem Images-Panel
```js
const blob = await (await fetch('/jobs/silk-webshop-images-flat/<file>.jpg')).blob();
const input = document.querySelector('input[type=file]');
const dt = new DataTransfer();
dt.items.add(new File([blob], '<file>.jpg', { type: blob.type }));
input.files = dt.files;
input.dispatchEvent(new Event('change', { bubbles: true }));
```

**Select setzen** (z. B. Material):
```js
const sel = [...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === 'material-silk'));
Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, 'material-silk');
sel.dispatchEvent(new Event('change', { bubbles: true }));
```

**Export ansehen:** `~/Downloads` ist für die Shell gesperrt. Stattdessen vor dem Export
`HTMLAnchorElement.prototype.click` überschreiben, bei `this.download` das Blob über `fetch(this.href)` holen,
verkleinert anzeigen, danach das Original wiederherstellen und eingeblendete Overlays entfernen.

**Szenenwerte übernehmen** („übernimm“): Store `project` in IndexedDB lesen. Er enthält mehrere Szenen;
die aktuelle über die Objekt-IDs bzw. den letzten Eintrag bestimmen und gegen die Anzeige prüfen.
Relevant: `transform`, `sphereParams`, `fabricClothParams` (physics, sim.pins, border), `materials`.

## 8. Nach Codeänderungen
Regeln in `AGENTS.md`: `npx vitest run`, `npm run lint`, `npm run build`, auf `main` committen und pushen.
Beim Ersetzen in `builtin-arrangements.ts` gezielt arbeiten: dieselben Material-IDs kommen auch in „Car“ vor.

## 9. Serie: viele Motive im selben Faltenwurf
1. Eingefrorenes Tuch backen (192×192, viel feiner als die 64×64-Simulation).
2. Bake setzt das gebackene Teil selbst deckungsgleich ein.
3. `addScene('…')` (Kopie, das Original bleibt).
4. Je Motiv: `setAssetScreenImage`, `setKindParams('fabricCloth', id, { borderColor })`, `exportViewportImage()`.
   Randfarbe = häufigste Farbe der äußeren 1,5 %; bei bunten Rändern das Bild ansehen und selbst wählen.
5. In einen Ordner speichern: kurzlebiger Empfänger auf 127.0.0.1 (nur Origin `localhost:4040`), Export-Blob
   per POST schicken, Empfänger danach beenden. Ausgabe: `public/jobs/<job>-3d/`.

## 10. Serie „von oben“: jedes Motiv mit eigenem Faltenwurf
Ergebnis vom 2026-12-10: `public/jobs/silk-webshop-images-top/`.
- Szene nur mit dem Tuch: 0 Pins, Höhe 0,03 m, je Bild leicht um Y gedreht, Bending 0,6, weißer Papierboden,
  Ansicht Top, Ziel (0,0,0), Abstand 1,34–1,5, Export 1:1.
- Material „Silk Medium“: Kopie von `material-silk` mit roughness 0,36 / metalness 0,82.
- Falten: Start, nach 2,5 s Freeze, dann 8–11 Züge über `fabricClothSimulation`
  (`beginGrab` Radius 0,02 → `moveGrab` 4–11 cm zur Mitte, 1–3 cm hoch → 25× `stepGrab` → `releaseGrab`
  → 62× `stepGrab`), Zufall mit festem Seed je Motiv, danach Bake und Export.
- **Je Aufruf ein Bild.** Das Browser-Skript bricht nach 45 s ab, läuft in der Seite aber weiter; ein zweiter
  Aufruf überlappt und verdirbt beide.
- Jedes Bild ansehen: Ecken im Rahmen, Motivmitte nicht von einer Falte verdeckt.

## 11. Projekt sichern
Settings → Export project… / Import project… (`.mockup.json` mit Szenen, Bibliotheken, Bildern, Gebackenem).
Am 2026-12-10 war der Speicher des eingebauten Browsers einmal komplett leer (Ursache unbekannt): nach
größeren Arbeiten exportieren. Kopie: `public/jobs/silk-projekt.mockup.json` (nicht im Git).
