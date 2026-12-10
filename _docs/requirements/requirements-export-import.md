# Export / Import (Projektdatei)

Ziel: An einem PC bauen (Scenes, Assets, Libraries), herunterladen, am anderen PC hochladen. Später ersetzt eine Online-/DB-Schnittstelle nur den Transport.

## Format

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

- **Einzelne Library-Einträge** (`scope: 'items'`): Jeder User-Eintrag hat im Editor einen **Export**-Button (Materials, Colors, Environments, Light rigs, Arrangements, Images, Profile) bzw. in der Asset-Zeile (User-Baked-Assets). Die Datei enthält den Eintrag plus die User-Einträge, die er braucht (z. B. ein Arrangement seine Bilder und Materialien; `extractLibraryItems` in `bundle-closure.ts`, `data.scenes` ist leer). Built-ins haben keinen Export. Import = immer **Merge** mit den gewohnten Kollisionsregeln.
- **Standard-Formate zusätzlich:** Images → Button **File** lädt die Originaldatei, Profile → Button **SVG** lädt `profileToSvg` als `.svg`.

Code: `src/ui/persistence/bundle/*` (inkl. `bundle-merge.ts`), `exportProjectFile` / `readProjectFile` / `previewImportCollisions` / `applyProjectImport` in `project-persistence.ts`, UI in `SettingsSubPanel.tsx`, gemeinsamer Button `src/ui/components/LibraryExportButton.tsx`.

## Später

- **Transport-Schnittstelle** (`BundleTransport { save, load }`): heute gibt es nur den Datei-Download bzw. `<input type=file>`. Wenn die Online-/DB-Variante kommt, bekommt sie denselben `data`-Payload; Bilder dann als eigene Blobs statt Base64. Der Container (eine JSON-Datei) kann bei sehr großen Projekten auf ZIP wechseln, ohne dass sich `data` ändert.
- Die Datei trägt **keine** `appVersion`; Kompatibilität prüfen `bundleVersion` und `schemaVersion`. Beide Seiten müssen denselben Stand haben (Built-in-IDs).
- Undo-Verlauf wird nicht übertragen.
