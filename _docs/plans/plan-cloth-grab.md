# Plan: Eingefrorenes Tuch mit der Maus formen („Grab“)

Status: wartet auf Freigabe

## Wunsch
Im eingefrorenen Zustand Stellen des Tuchs mit der Maus ziehen; die Form bleibt so. Zum Gestalten von Falten.

## Bedienung

### Ort
**Grab** ist ein Werkzeug in der Leiste über dem Bild, neben W / E / R / T, Taste **G** (nicht im Physics-Panel:
man arbeitet mit den Augen am Tuch). Ausgegraut, solange kein Tuch eingefroren ist; der Tooltip sagt warum.
Esc oder ein anderes Werkzeug beendet es.

```
 [↖ W] [✥ E] [⟳ R] [⤢ T] | [✋ G]
 Radius [——●———] 8 cm   Gravity [ ]            (Zeile nur bei aktivem Grab)
```

### Am Tuch
- Über dem Tuch liegt ein **Ring** mit der Größe des Radius auf der Oberfläche; so sieht man vorher, was mitgeht.
- Ziehen: Stelle folgt der Maus parallel zum Bildschirm. In der Draufsicht verschiebt das seitlich.
- **Shift + Ziehen:** senkrecht heben/drücken (Maus hoch = Falte hoch). Wichtigste Geste für Falten von oben.
- **Alt + Ziehen:** glätten, die Stelle sinkt flach zurück.
- Radius: Regler, `[` / `]` oder Cmd + Mausrad.
- Ziehen **neben** dem Tuch dreht die Kamera wie gewohnt, kein Moduswechsel nötig.
- **Gravity** (aus): eingeschaltet fällt die gegriffene Zone beim Loslassen noch natürlich nach.

### Danach
- Ein Zug = ein Undo-Schritt (Cmd+Z).
- Statuszeile: „Grab – Shift: lift, Alt: flatten, [ ]: radius“.
- **Reset** oder Unfreeze verwirft die Handarbeit: vorher nachfragen. Unterste Zeile im Physics-Panel bleibt **Bake**.
- Ring und Werkzeugzeile erscheinen nie im Export.

## Verfahren
- Nur beim Ziehen läuft die vorhandene Verlet-Simulation, und nur im Radius: Punkte außerhalb gelten als
  gepinnt, der gegriffene Punkt als Pin an der Mausposition. Boden und Körper kollidieren wie sonst.
- Schwerkraft beim Greifen standardmäßig aus, damit Angehobenes nicht zusammensackt (Falten bleiben stehen).
- Beim Loslassen stoppt die Simulation; es entsteht kein neuer Pin.

## Betroffen
`fabric-cloth-verlet-session.ts` (lokaler Schritt), neuer Grab-Controller in `src/engine/` (Raycast, Ziehen),
`scene-api.ts`, Werkzeugleiste, Statuszeile, History. Tests für den lokalen Schritt (außerhalb bleibt unverändert).

## Grenzen
Keine Selbstberührung: Man kann Stoff durch sich selbst ziehen. Die Form wird nicht mit der Szene
gespeichert, solange sie nicht gebacken ist (wie beim Einfrieren heute).
