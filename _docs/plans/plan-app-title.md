# Plan: zweifarbiger App-Titel links oben

## Ziel
Der Titel in der oberen Leiste ist reiner Text (kein Logo, Bild oder Webfont) und besteht aus einem Wort in zwei Farben: **Mockup**Studio.

## Umsetzung
- `src/ui/shell/TopMainBar.tsx`: `<h1 className="top-bar__title">Mockup<span className="top-bar__title-accent">Studio</span></h1>`.
- `src/ui/styles/shell.css`:
  - `font-family: system-ui`, `font-size: 14px` (neues Token in `tokens.css`), `font-weight: 700`, `margin: 0`.
  - `margin-right: var(--space-4)` (8 px).
  - Erster Teil: `var(--color-text)` (`#1a1a1a`).
  - Zweiter Teil: `var(--color-accent-text)` (`#1a56db`), die Akzentfarbe der App.

## Entscheidungen
- „3D“ entfällt nur in der Leiste. Browser-Tab und Statusleiste zeigen weiter „Mockup Studio 3D“.
- Die App hat keinen Dark Mode, daher nur die Light-Farben.
- Es gelten die vorhandenen App-Farben statt `#1a1e24` / `#0369a1` aus dem ScreenshotMarker-Rezept.
