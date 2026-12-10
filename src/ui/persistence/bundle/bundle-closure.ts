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

/** The libraries reduced to the user entries reachable from `seed` (also through other entries). */
function closeLibraries(snapshot: ProjectSnapshot, seed: unknown): ProjectSnapshot['libraries'] {
  const candidates = new Map<string, { entry: Entry }>();
  for (const group of LIBRARY_GROUPS) {
    for (const entry of libraryEntries(snapshot, group)) {
      if (entry.source !== 'builtin') {candidates.set(entry.id, { entry });}
    }
  }

  const included = new Set<string>();
  const queue = new Set<string>();
  collectStrings(seed, queue);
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
  return libraries;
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
  return { ...snapshot, libraries: closeLibraries(snapshot, scene.data), scenes: [scene], activeSceneId: scene.id };
}

/**
 * Cuts the given user library entries out of a project together with the entries they need.
 * The result has no scenes, so it only becomes a valid project snapshot once merged into one.
 */
export function extractLibraryItems(snapshot: ProjectSnapshot, ids: readonly string[]): ProjectSnapshot {
  const libraries = closeLibraries(snapshot, ids);
  const groupsWithEntries = LIBRARY_GROUPS.some((group) => libraryEntries({ ...snapshot, libraries }, group).length > 0);
  if (!groupsWithEntries) {throw new BundleError('The entry does not exist.');}
  return { ...snapshot, libraries, scenes: [], activeSceneId: '' };
}
