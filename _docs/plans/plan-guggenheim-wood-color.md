# Plan: Guggenheim-Rahmen Farbe #bdb5a9, leicht porös

Material `material-wood-porous-beige` (nur der Guggenheim-Rahmen nutzt es, `src/data/material-presets.ts`).
- Farbe von 0.82 / 0.72 / 0.56 auf **#bdb5a9** (0.741 / 0.710 / 0.663).
- Porigkeit **leicht**: `normalScale` von 0.8 auf 0.5, `roughness` bleibt 0.55 (matt wie auf dem Foto).
- Danach Sichtprüfung im Browser. Ist der Rahmen durch das Holzmuster dunkler als #bdb5a9, passe ich die Farbe an, bis die Fläche im Viewport bei #bdb5a9 liegt.
- Gespeicherte Szenen halten eine Kopie des Materials (Falle laut Editor-Guide): die geladene Szene aktualisiere ich nicht ungefragt.
