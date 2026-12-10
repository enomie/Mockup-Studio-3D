# Plan: Eingefrorenes Tuch mit der Maus formen („Grab“)

Status: wartet auf Freigabe

## Wunsch
Im eingefrorenen Zustand Stellen des Tuchs mit der Maus ziehen; die Form bleibt so. Zum Gestalten von Falten.

## Bedienung
- Physics → neuer Schalter **Grab**, aktiv nur bei eingefrorenem Tuch.
- Auf das Tuch klicken und ziehen: Die gegriffene Stelle folgt der Maus in der Bildschirmebene,
  `Shift` + Ziehen hebt/senkt senkrecht.
- Regler **Radius** (wie weit die Umgebung mitgeht, z. B. 3–30 cm).
- Loslassen: Alles bleibt stehen. Undo nimmt einen Zug zurück. Danach wie gewohnt Bake.

## Verfahren
- Nur beim Ziehen läuft die vorhandene Verlet-Simulation, und nur im Radius: Punkte außerhalb gelten als
  gepinnt, der gegriffene Punkt als Pin an der Mausposition. Boden und Körper kollidieren wie sonst.
- Schwerkraft beim Greifen aus, damit Angehobenes nicht zusammensackt (Falten bleiben stehen).
- Beim Loslassen stoppt die Simulation; es entsteht kein neuer Pin.

## Betroffen
`fabric-cloth-verlet-session.ts` (lokaler Schritt), neuer Grab-Controller in `src/engine/` (Raycast, Ziehen),
`scene-api.ts`, Physics-Panel, History. Tests für den lokalen Schritt (außerhalb bleibt unverändert).

## Grenzen
Keine Selbstberührung: Man kann Stoff durch sich selbst ziehen. Die Form wird nicht mit der Szene
gespeichert, solange sie nicht gebacken ist (wie beim Einfrieren heute).
