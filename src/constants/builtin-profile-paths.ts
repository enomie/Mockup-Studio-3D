/** Runtime URLs for built-in SVG profiles under `public/profiles/`. */
export type BuiltinProfileDir = 'lathe' | 'extrude';

export function builtinProfileUrl(dir: BuiltinProfileDir, filename: string): string {
  // Relative to the page (Vite `base: './'`), so the app runs from any folder.
  return `${import.meta.env.BASE_URL}profiles/${dir}/${filename}`;
}

export function builtinLatheProfileUrl(filename: string): string {
  return builtinProfileUrl('lathe', filename);
}
