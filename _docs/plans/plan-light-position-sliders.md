# Plan: Licht seitlich verschieben per Regler

## Problem
Key und Fill laufen mit **Angle** und **Height** nur auf einer Kugel um die Szenenmitte. Seitlich (links/rechts) verschieben geht nur mit dem Gizmo im Viewport, nicht per Eingabe.

## Lösung
Im Lighting-Panel bei **Key Light** und **Fill Light** drei Regler: **Pos X** (links/rechts), **Pos Y** (hoch/runter), **Pos Z** (vor/zurück), in Metern, Bereich ±5 m, Default 0.
- Sie schreiben `transformOffset.position` (gibt es schon, wirkt in `applyTransformOffset`), also dasselbe wie das Gizmo.
- Kein neues Datenmodell, keine Änderung an der Engine. Nur `LightingSubPanel.tsx` und der Store-Setter.
- Hinweis: `mergeLightingSettings` setzt den Offset zurück, wenn Angle oder Height geändert werden (bewusst, `lighting-merge.ts`). Das bleibt so; Reihenfolge also erst Angle/Height, dann Pos.
- Test: Setter schreibt Offset, Offset bleibt bei Intensity-Änderung erhalten.
