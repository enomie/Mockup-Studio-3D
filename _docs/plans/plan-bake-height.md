# Plan: Gebackenes Tuch behält seine Höhe

## Fehler
Nach „Bake“ sitzt das Tuch auf Höhe 0 statt auf der Höhe des lebenden Tuchs (ca. 5 mm höher).
Der Boden scheint dann stellenweise durch (weiße Flecken im Export). Betrifft Tücher mit Motiv.

## Ursache
1. `addAssetFromUserBaked` legt das Teil bei y = 0 an und startet `void setAssetImage(...)`.
2. `rebuildEntityNow` liest die Fußhöhe (`footWorldY`) sofort, also 0, und wartet dann auf die Textur.
3. `placeBakedCloth` setzt inzwischen die richtige Position.
4. Nach dem Laden stellt `syncEntityYForFoot` die alte Höhe 0 wieder her. X und Z bleiben erhalten.

## Lösung
In `src/engine/asset-system-rebuild.ts` die Fußhöhe nicht vor dem asynchronen Umbau festhalten,
sondern nur die Änderung ausgleichen, die der Umbau selbst verursacht: Fußhöhe unmittelbar vor dem
Anwenden bestimmen. Dabei prüfen, welche Umbauten die Maße schon vor ihrem ersten `await` ändern
(dort muss die alte Höhe weiterhin gelten).

Verworfen: Höhe nur in `placeBakedCloth` nachträglich setzen. Derselbe Fehler träfe jede
Höhenänderung, die während eines laufenden Umbaus passiert.

## Test
Zuerst ein fehlschlagender Test: Umbau mit verzögerter Textur starten, währenddessen y setzen,
danach muss y erhalten bleiben. Dann `npx vitest run`, `npm run lint`, `npm run build`.
