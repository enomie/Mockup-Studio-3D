# Arrangements, Persistenz & Reset

## Arrangements (Left Main Panel → „Arrangements“)

- Ein Arrangement ist eine **Vorlage** (ein Klick öffnet sie in einer neuen Scene) und eine gespeicherte Zusammenstellung von **Szenen-Assets**: Typ, Position, Rotation, Größe, Material, Bilder und alle Kind-Parameter. **Nicht** enthalten: Environment, Licht, Kamera (eigene Presets).
- **Built-ins** (`src/data/builtin-arrangements.ts`), als Spawn-Regeln (`kind: 'spawn'`, Kind-Defaults + Position/Rotation/Material):
  - **Clothing**: Block + Silk-Fabric-Cloth (0,5 m hoch). **Start-Szene** der App.
  - **Devices**: Monitor, Tablet, Smartphone
  - **Beverages**: 2 Dosen, 2 Weinflaschen
  - **Car**: 4 Wheel Car, Sportwagen-Maße (Porsche 911 / 992): Radstand 2450 mm, Spur vorne 1589 mm, hinten 1557 mm; Norden (−Z) = Fahrtrichtung
- **Add new** speichert die aktuellen Szenen-Entities als User-Arrangement (`kind: 'entities'`, vollständige Entity-Snapshots). Name „My arrangement“, „My arrangement 2“ usw.
- **Laden ersetzt** alle Assets der Szene. Das ist **ein** Undo-Schritt („Load arrangement <Name>“), der auch die aktive Markierung zurücksetzt. Die Kamera bleibt unverändert. User-Entities bekommen beim Laden neue IDs.
- User-Arrangements: **Rename, Duplicate, Remove**. Built-ins lassen sich nur duplizieren. Duplicate und Remove ändern die Szene nicht.
- **Gemeinsame Patch-Punkte** (Patch-Nodes) und Kanten-Verknüpfungen (`edgeLinks`) werden mitgespeichert. Beim Laden bekommen Entities und Nodes neue IDs (`remapArrangementIds`), alle Verweise (`uses`, `PatchPoint.nodeId`, `partnerEntityId`) werden umgeschrieben. Fehlt ein Node (ältere Speicherstände), wird der Punkt zu einem normalen Punkt an seiner gespeicherten Position.

Code: `src/scene/arrangement-types.ts`, `src/ui/store/app-store-arrangements.ts`, `src/ui/panels/ArrangementsPanel.tsx`, Engine `MockupEngine.applyArrangement` → `AssetSystem.replaceWithSpawns` / `replaceWithEntities`.

## Persistenz (Neu laden stellt den Letztstand wieder her)

- Speicherort: **IndexedDB** `mockup-studio-3d`. Store `project` (ein Datensatz `current`) + `image-blobs` (Dateien hochgeladener Bilder).
- Gespeichert wird 500 ms nach jeder Store-Änderung und beim Verlassen der Seite (`pagehide`).
- Inhalt (`ProjectSnapshot`, `schemaVersion` = 2):
  - **Einstellungen (global):** Viewport-Helpers, Export-Einstellungen
  - **Optionale Einstellungen** (`OPTIONAL_SETTING_KEYS`): werden gespeichert, dürfen in älteren Speicherständen fehlen (dann Default). Derzeit die Snap-Schalter des 2D-Profil-Editors (`profileSnapGrid`, `profileSnapPoints`). Neue Einstellungen kommen hierher, damit ältere Speicherstände nicht verworfen werden.
  - **Libraries:** Materials und Colors komplett, weil Built-ins editierbar sind. Bei Environments, Light rigs, Arrangements und Images nur User-Einträge. Dazu die User-Baked-Assets und die **User-Profile** (`libraries.profiles`, optional: ältere Speicherstände ohne Profile laden weiter) → [`requirements-profiles.md`](./requirements-profiles.md).
  - **Scenes** (`scenes[]`, `activeSceneId`): pro Scene Entities, Patch-Nodes, Kamera-Ansicht und Slots, Gravity sowie Licht, Sky/Fog/Reflection, Ground und aktive Environment/Light-Rig/Arrangement-ID → [`requirements-scenes.md`](./requirements-scenes.md)
- Laden: in `main.tsx` **vor** dem ersten Render. Built-ins kommen immer aus dem Code, neue Built-ins erscheinen also auch bei alten Speicherständen. Die aktive Scene wird nach dem Engine-Start ohne Undo-Schritt eingesetzt (`SceneApi.restoreSession`).
- Falsche `schemaVersion` oder kaputte Daten → werden ignoriert, die App startet mit Defaults. Der nächste Autosave überschreibt den Datensatz.

- **Speicherfehler** (z. B. `QuotaExceededError`, Speicher voll): `AppState.saveError` bekommt eine lesbare Meldung (`describeSaveError`), die Status-Bar zeigt sie in Rot. Der nächste erfolgreiche Save löscht sie. Der Fehler wird nur bei Änderung gesetzt, damit ein fehlschlagender Save sich nicht selbst neu auslöst.

Code: `src/ui/persistence/*`.

## Projektdatei (Export / Import)

- Settings → Project: **Export project…** lädt das ganze Projekt als **eine** Datei `mockup-project-<Zeitstempel>.mockup.json` herunter. **Import project…** ersetzt den kompletten lokalen Stand (nach Bestätigung) und lädt die App neu.
- Inhalt: `format: 'mockup-studio-bundle'`, `bundleVersion`, `scope: 'project'`, `data` (= `ProjectSnapshot`, inkl. Built-in-Edits an Materials/Colors) und `images` (User-Bilder als Original-Bytes in Base64).
- Import validiert **vollständig vor** dem Anwenden (JSON, Format, Versionen, Snapshot-Form, Bild-Dateien). Bei jedem Fehler bleibt das aktuelle Projekt unberührt und das Panel zeigt die Meldung.
- Andere `bundleVersion` oder `schemaVersion` → Fehlermeldung, keine Migration.
- Nach dem Wählen der Datei erscheint im Panel der **Import-Modus**:
  - **Replace**: wie oben, nach Bestätigung.
  - **Merge**: Der Import wird zum aktuellen Projekt hinzugefügt. Lokale Settings und die aktive Scene bleiben. Neue Einträge (andere ID) werden angehängt, identische ignoriert. „Gleiche ID, anderer Inhalt“ ist eine **Kollision** (Zählung pro Bereich im Panel). Eine Regel gilt für alle Kollisionen: **Keep both** (Import bekommt neue IDs, alle Verweise darauf werden umgeschrieben), **Overwrite** (Import ersetzt den lokalen Eintrag) oder **Skip** (lokal bleibt).
  - Built-in-Materials/-Colors (`source: 'builtin'`) können nicht kopiert werden: bei Keep both bleibt der lokale Eintrag, bei Overwrite gewinnt der Import.
  - Das Ergebnis wird erst vollständig berechnet, dann geschrieben; die App lädt neu.

- **Einzelne Scene** (Left Main Panel → Scenes → Editor → **Export**): lädt die aktive Scene mit `scope: 'scene'` herunter. Enthalten sind nur die User-Einträge, die sie braucht (Bilder, Materials, Colors, Environment, Light rig, Arrangement, Profile, Baked Assets), auch über andere Einträge hinweg (`bundle-closure.ts`: alle ID-Verweise werden bis zum Fixpunkt verfolgt). **Built-in-Einträge und deren Edits** reisen nicht mit, das Ziel hat die Built-ins. Der Import einer Scene-Datei ist immer **Merge**.

Code: `src/ui/persistence/bundle/*` (inkl. `bundle-merge.ts`), `exportProjectFile` / `readProjectFile` / `previewImportCollisions` / `applyProjectImport` in `project-persistence.ts`, UI in `SettingsSubPanel.tsx`.

## Settings (Right Main Panel → „Settings“)

- **Reset all…** (mit Bestätigung) löscht beide IndexedDB-Stores und lädt die Seite neu. Danach ist alles im Werkszustand (Clothing, Default-Environment, …).

## Offen

- **Schema-Wechsel:** Bei neuer `schemaVersion` wird der Speicherstand verworfen. Sobald echte Nutzerdaten existieren → Migration (`migrateProjectV1toV2`).
- **Kamera nur gedreht:** Orbit erreicht den Store nicht immer und wird dann erst bei `pagehide` gespeichert.
- **Scenes** (Arrangement + Environment + Light rig + Kamera) bauen auf diesen Typen auf → [`requirements-scenes.md`](./requirements-scenes.md).
- **Export/Import einzelner Scenes und Library-Einträge** → [`plan-project-export-import.md`](../plans/plan-project-export-import.md).
