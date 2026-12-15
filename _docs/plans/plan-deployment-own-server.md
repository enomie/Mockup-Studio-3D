# Plan: Deployment auf eigenen Server (in beliebigem Unterordner)

## Ziel
`dist/` einfach in irgendeinen Ordner auf dem eigenen Webserver kopieren — App läuft dort, egal unter welchem Pfad (`/`, `/mockup/`, `/a/b/c/`). Kein Backend nötig, rein statisch.

## Problem heute
- Vite `base` ist `/` → `index.html` lädt `/assets/...` absolut → bricht im Unterordner.
- Hartkodierte absolute Pfade: `src/constants/builtin-profile-paths.ts` (`/profiles/...`), `scripts/generate-builtin-images.ts` → `builtin-images.generated.ts` (`/images/...`).
- `public/jobs/` (1,1 GB, Render-/Export-Ergebnisse) würde nach `dist/` kopiert.

## Änderungen
1. `vite.config.ts`: `base: './'` (relative Asset-URLs in `index.html` und Bundle).
2. Laufzeit-Pfade für `public/`-Dateien über `import.meta.env.BASE_URL` bilden (Profile, Bilder). Bei `base: './'` ist `BASE_URL` = `./`, relativ zur Seite — funktioniert, solange die App unter einer einzigen `index.html` läuft (kein Client-Routing; ist der Fall).
3. `scripts/generate-builtin-images.ts`: Generator schreibt relative URLs (ohne führenden `/`) bzw. die Auflösung geschieht zentral in einem kleinen Helper `publicUrl(path)` in `src/utils/`.
4. `public/jobs/` aus dem Deploy ausschließen: Ordner in `.gitignore` und im Build nach `vite build` aus `dist/` entfernen (kleines Node-Skript `scripts/prune-dist.ts`, läuft als `postbuild`). Lokal bleibt der Ordner unberührt.
5. Hinweisseite, falls `navigator.gpu` fehlt (statt weißem Bildschirm) — nur falls nicht schon vorhanden (prüfen).
6. Test: `npm run build`, `dist/` in einen Unterordner kopieren, mit einem statischen Server ausliefern, Profile/Bilder/WASM laden.

## Server-Anforderungen (Doku für dich)
- **HTTPS** (WebGPU braucht Secure Context; `localhost` ausgenommen).
- `.wasm` mit `application/wasm`, `.js` mit JS-MIME (Standard bei nginx/Apache/Caddy).
- Optional: gzip/brotli für `assets/*`, lange Cache-Header für `assets/*` (Dateinamen enthalten Hash).
- Deploy = `npm run build` lokal, dann z. B. `rsync -av --delete dist/ user@server:/pfad/zum/ordner/`.

## Offen
- Server-Typ (nginx/Apache/Caddy)? Dann liefere ich eine Beispiel-Config.
- Soll ein `npm run deploy`-Skript (rsync) rein? Dafür bräuchte ich Host/Pfad.
