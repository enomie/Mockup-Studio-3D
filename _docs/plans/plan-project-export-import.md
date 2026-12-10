# Plan: Alles herunter- und hochladbar machen (Export / Import)

Stand: 2026-12-10. Ergebnis der Code-Prüfung, **noch keine Änderung an `src/**`**. Wartet auf Freigabe.

## Ziel
An PC A bauen (Szenen, Assets, Libraries), als Datei herunterladen, an PC B hochladen und weiterarbeiten.
Später (Online/DB) ersetzt eine Schnittstelle nur den Transport; Format und Logik bleiben.

## Befund: Wie es heute ist
| Bereich | Stand |
|---|---|
| Persistenz | Ein Datensatz `current` in IndexedDB (`project-db.ts`) + Store `image-blobs`. Autosave 500 ms. Rein lokal im Browser. |
| Snapshot | `ProjectSnapshot` (`project-snapshot.ts`, `schemaVersion` 2) enthält schon fast alles: Settings, Libraries (Images ohne Blob, Materials, Colors, Environments, Light rigs, Arrangements, User-Baked-Assets, User-Profile), alle Scenes, aktive Scene. |
| Export | Nur Viewport-Rendering als Bild (`app-store-export.ts`). **Kein** Download von Projekt, Scene, Library oder Asset. Das steht auch als „Offen“ in `requirements-arrangements-and-persistence.md`. |
| Import | Nur Bild-Upload (`ImagesPanel`, `addImagesFromFiles`). Kein Projekt- oder Library-Import. |
| Bild-Dateien | Blobs liegen in `image-blob-registry` / IndexedDB, **nicht** im Snapshot. Ein reiner JSON-Export würde Bilder verlieren. |
| IDs | User-Einträge haben `user-<uuid>` (global eindeutig), Built-ins stabile IDs. Das ist gut für Merge und späteres DB-Sync. |
| Validierung | `parseProjectSnapshot` prüft nur grob (Top-Level, Scenes). Fremde Dateien brauchen strengere Prüfung. |
| Schema-Wechsel | Falsche `schemaVersion` → Datensatz verworfen. Das ist laut AGENTS.md (keine Migration) so gewollt. Beim Import muss daraus eine **sichtbare Fehlermeldung** werden, kein stilles Ignorieren. |
| Fehler | Autosave-Fehler (z. B. Quota) nur in der Konsole. Bild-Upload-Fehler werden inzwischen als Namensliste zurückgegeben. |

### Lücken, die der Transfer aufdecken würde
1. **Referenzen über Grenzen**: Entities verweisen auf `imageId`, Material-IDs, Profil-IDs, User-Baked-Asset-IDs; Scenes auf `activeEnvironmentId`, `activeLightingPresetId`, `activeArrangementId`. Ein Einzel-Export (eine Scene, ein Asset) braucht die **Abhängigkeits-Hülle** dieser Referenzen, sonst gibt es am Ziel Waisen.
2. **Waisen-Fallbacks** sind in `requirements-builtin-and-user-content.md` definiert, aber nicht für „Import“ geprüft.
3. **ID-Kollisionen**: Gleiche `user-<uuid>` an beiden PCs bedeutet normalerweise dasselbe Objekt (zwei Stände). Es braucht eine Merge-Regel.
4. **Materials/Colors** werden komplett gespeichert (Built-ins sind editierbar). Beim Import in ein anderes Projekt würden Built-in-Edits überschreiben, wenn man nicht wählt.
5. **Größe**: Gebackene Cloth-Meshes sind `number[]`-Arrays im JSON (groß). Bilder sind Blobs.
6. **Versionsstand der App** an beiden PCs muss passen (Built-in-IDs). Das Bundle trägt `appVersion` und `schemaVersion`.

## Vorschlag

### Format: eine einzelne JSON-Datei `.mockup.json` (ohne ZIP)
```
{ "format": "mockup-studio-bundle", "schemaVersion": N, "appVersion": "...", "createdAt": "...",
  "scope": "project" | "scene" | "library-items",
  "data":   { ... gleiche Typen wie ProjectSnapshot bzw. Teilmenge ... },
  "images": { "<imageId>": { "mimeType": "...", "base64": "..." } } }
```
- Eine Datei, keine neue Dependency. Bilder als Base64 (ca. 33 % größer); Originalbytes bleiben unverändert.
- Bei sehr großen Projekten kann man später auf ZIP umstellen, ohne dass sich `data` ändert (nur der Container).
- Der spätere DB-Upload kann dieselbe `data` senden; Bilder dann als eigene Blobs.
- Zusätzlich Einzel-Downloads in Standard-Formaten: Profil als `.svg` (`profileToSvg` existiert), Bild als Originaldatei.

### Umfang (was man exportieren/importieren kann)
1. **Gesamtes Projekt** (Settings → „Export project…“ / „Import project…“): entspricht dem Snapshot plus Bilder.
2. **Einzelne Scene** (im Scenes-Panel): Scene-Daten plus Abhängigkeits-Hülle (Images, User-Materials, User-Colors, User-Profile, User-Baked-Assets, Environment, Light rig, Arrangement, soweit `source: 'user'`).
3. **Einzelne Library-Einträge** (Materials, Colors, Environments, Light rigs, Arrangements, Profile, Images, User-Baked-Assets): Download/Upload pro Eintrag oder Mehrfachauswahl, jeweils mit ihrer Hülle.

### Import-Verhalten
- **Projekt-Import**: Ersetzen **oder** Zusammenführen (Auswahl-Dialog). Ersetzen = wie `resetProject` + Snapshot anwenden. Zusammenführen = Libraries nach ID mergen, Scenes anhängen.
- **Kollision gleiche ID**: Dialog „Überschreiben / Als Kopie (neue ID) / Überspringen“. Bei Kopie müssen alle Verweise im Bundle mit umgeschrieben werden (Muster existiert: `arrangement-remap.ts`).
- **Schema/Version passt nicht** → klare Meldung, nichts wird angewendet.
- **Kaputte Datei** → Fehlermeldung mit Grund, nichts wird angewendet (alles-oder-nichts: erst komplett validieren, dann anwenden).
- Nach dem Anwenden greift der normale Autosave in IndexedDB.
- Undo-Verlauf wird **nicht** übertragen.

### Architektur (laut AGENTS.md)
- Neues Modul `src/ui/persistence/bundle/` (rein TS, ohne Three): `bundle-format.ts` (Typen, Version), `bundle-write.ts` (Snapshot/Teilmenge → JSON), `bundle-read.ts` (JSON → validierte Daten), `bundle-closure.ts` (Abhängigkeits-Hülle), `bundle-merge.ts` (Kollisionsregeln), `bundle-validate.ts` (strenge Prüfung, ersetzt grobe `isValidScene`-Logik für Importe).
- **Transport-Schnittstelle** `BundleTransport { save(bundle): Promise<void>; load(): Promise<Bundle> }` mit der ersten Implementierung `FileTransport` (Download-Link und `<input type=file>` bzw. File System Access API, wenn vorhanden). Die spätere Online-/DB-Variante ist dann nur ein weiterer `BundleTransport`.
- Store-Actions `exportProject`, `importProject`, `exportScene`, … in `src/ui/store/` (dünn), UI in `SettingsSubPanel` und den Library-Panels. Engine-Zugriff nur über `SceneApi` (`restoreSession` existiert schon).
- `PROJECT_SCHEMA_VERSION` und Bundle-Version getrennt führen, damit Format-Änderungen sichtbar bleiben.

## Umsetzung in Schritten (jeweils eigener Commit auf `main`, Tests/Lint/Build vorher)
1. **Bundle-Format + Projekt-Export/Import** (nur ganzes Projekt, Ersetzen-Modus, strenge Validierung, Tests mit Roundtrip: capture → write → read → apply).
2. **Fehlersichtbarkeit**: Quota- und Autosave-Fehler als UI-Hinweis (offener Punkt aus den Requirements), Import-Fehlerdialog.
3. **Zusammenführen + Kollisionsdialog** (Merge-Modus, ID-Remap).
4. **Einzel-Scene-Export mit Abhängigkeits-Hülle**.
5. **Library-Einträge einzeln** (Materials, Colors, Environments, Light rigs, Arrangements, Profile + SVG, Images, User-Baked-Assets).
6. **Docs**: Requirements-Datei `requirements-export-import.md` (Abschnitt „Offen“ in `requirements-arrangements-and-persistence.md` aktualisieren), Entscheidung ins Tagebuch (Format: eine JSON-Datei statt ZIP, Transport-Schnittstelle).

## Offene Fragen an dich
1. ~~Format~~: entschieden, eine JSON-Datei ohne ZIP.
2. **Umfang für den Anfang**: nur ganzes Projekt (Schritt 1–2), oder gleich Scenes und Library-Einträge einzeln?
3. **Import-Standard**: Ersetzen oder Zusammenführen als Vorgabe? (Empfehlung: Ersetzen in Schritt 1, Merge in Schritt 3.)
4. **Built-in-Edits** an Materials/Colors: beim Import mit übernehmen oder ignorieren?
5. Passt die Endung `.mockup.json`?
