import type { ProjectSnapshot } from '../project-snapshot';
import type { CollisionGroup } from './bundle-merge';
import { BundleError } from './bundle-format';

type LibraryGroup = Exclude<CollisionGroup, 'scenes'>;

const LIBRARY_GROUPS: readonly LibraryGroup[] = [
  'images', 'materials', 'colors', 'environments', 'lightingPresets',
  'arrangements', 'userBakedAssets', 'profiles',
];

interface Entry {
  id: string;
  source?: string;
}

function collectStrings(value: unknown, into: Set<string>): void {
  if (typeof value === 'string') {
    into.add(value);
  } else if (Array.isArray(value)) {
    for (const item of value) {collectStrings(item, into);}
  } else if (typeof value === 'object' && value !== null) {
    for (const item of Object.values(value)) {collectStrings(item, into);}
  }
}

function libraryEntries(snapshot: ProjectSnapshot, group: LibraryGroup): Entry[] {
  return (group === 'profiles' ? snapshot.libraries.profiles ?? [] : snapshot.libraries[group]);
}

/**
 * Cuts one scene out of a project together with everything it needs: the user library
 * entries it refers to, directly or through other entries (an arrangement uses images and
 * materials, a baked asset a material, …). Built-in entries are left out, the target
 * has them; so edits to built-in materials and colors do not travel with a scene.
 */
export function extractSceneSnapshot(snapshot: ProjectSnapshot, sceneId: string): ProjectSnapshot {
  const scene = snapshot.scenes.find((entry) => entry.id === sceneId);
  if (!scene) {throw new BundleError('The scene does not exist.');}

  const candidates = new Map<string, { group: LibraryGroup; entry: Entry }>();
  for (const group of LIBRARY_GROUPS) {
    for (const entry of libraryEntries(snapshot, group)) {
      if (entry.source !== 'builtin') {candidates.set(entry.id, { group, entry });}
    }
  }

  const included = new Set<string>();
  const queue = new Set<string>();
  collectStrings(scene.data, queue);
  for (const id of queue) {
    const found = candidates.get(id);
    if (!found || included.has(id)) {continue;}
    included.add(id);
    collectStrings(found.entry, queue);
  }

  const libraries = { ...snapshot.libraries };
  for (const group of LIBRARY_GROUPS) {
    (libraries as Record<string, unknown>)[group] = libraryEntries(snapshot, group)
      .filter((entry) => included.has(entry.id));
  }
  return { ...snapshot, libraries, scenes: [scene], activeSceneId: scene.id };
}
