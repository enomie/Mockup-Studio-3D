import type { ProjectSnapshot } from '../project-snapshot';

/** What to do with an imported entry whose ID exists locally with different content. */
export type CollisionPolicy = 'overwrite' | 'copy' | 'skip';

type LibraryKey =
  | 'images'
  | 'materials'
  | 'colors'
  | 'environments'
  | 'lightingPresets'
  | 'arrangements'
  | 'userBakedAssets'
  | 'profiles';

export type CollisionGroup = LibraryKey | 'scenes';

interface Entry {
  id: string;
  source?: string;
}

const LIBRARY_KEYS: readonly LibraryKey[] = [
  'images', 'materials', 'colors', 'environments', 'lightingPresets',
  'arrangements', 'userBakedAssets', 'profiles',
];

export type MergeCollisions = Partial<Record<CollisionGroup, number>>;

export interface MergeResult {
  snapshot: ProjectSnapshot;
  /** Merged image ID → ID in the imported file, for every image whose file comes from the import. */
  importedImages: Map<string, string>;
}

function isEqual(a: unknown, b: unknown): boolean {
  if (a === b) {return true;}
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {return false;}
  if (Array.isArray(a) !== Array.isArray(b)) {return false;}
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) {return false;}
  return keysA.every((key) => (
    Object.hasOwn(b, key) &&
    isEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])
  ));
}

function entriesOf(snapshot: ProjectSnapshot, key: LibraryKey): Entry[] {
  return (key === 'profiles' ? snapshot.libraries.profiles ?? [] : snapshot.libraries[key]);
}

function groupEntries(snapshot: ProjectSnapshot, group: CollisionGroup): Entry[] {
  return group === 'scenes' ? snapshot.scenes : entriesOf(snapshot, group);
}

const GROUPS: readonly CollisionGroup[] = [...LIBRARY_KEYS, 'scenes'];

function collidingEntries(current: ProjectSnapshot, incoming: ProjectSnapshot, group: CollisionGroup): Entry[] {
  const local = new Map(groupEntries(current, group).map((entry) => [entry.id, entry]));
  return groupEntries(incoming, group).filter((entry) => {
    const existing = local.get(entry.id);
    return existing !== undefined && !isEqual(existing, entry);
  });
}

/** Counts the imported entries that clash with a different local entry of the same ID. */
export function findCollisions(current: ProjectSnapshot, incoming: ProjectSnapshot): MergeCollisions {
  const result: MergeCollisions = {};
  for (const group of GROUPS) {
    const count = collidingEntries(current, incoming, group).length;
    if (count > 0) {result[group] = count;}
  }
  return result;
}

function replaceIds(value: unknown, idMap: ReadonlyMap<string, string>): unknown {
  if (typeof value === 'string') {return idMap.get(value) ?? value;}
  if (Array.isArray(value)) {return value.map((item) => replaceIds(item, idMap));}
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, replaceIds(item, idMap)]),
    );
  }
  return value;
}

const UUID_TAIL = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function copyId(id: string, createId: () => string): string {
  return UUID_TAIL.test(id) ? id.replace(UUID_TAIL, createId()) : `${id}-${createId()}`;
}

/** Entries to add or replace, keeping the local order; `taken` are the imported IDs that were used. */
function mergeEntries(local: Entry[], incoming: Entry[], overwrite: boolean): { list: Entry[]; taken: Set<string> } {
  const taken = new Set<string>();
  const list = [...local];
  for (const entry of incoming) {
    const index = list.findIndex((item) => item.id === entry.id);
    if (index < 0) {
      list.push(entry);
      taken.add(entry.id);
    } else if (overwrite && !isEqual(list[index], entry)) {
      list[index] = entry;
      taken.add(entry.id);
    }
  }
  return { list, taken };
}

/**
 * Adds an imported project to the current one. Local settings and the active scene stay.
 * Collisions follow `policy`: `copy` gives clashing user entries new IDs (and rewrites every
 * reference to them); built-in entries cannot be copied, so for them `copy` behaves like `skip`.
 */
export function mergeProjectSnapshots(
  current: ProjectSnapshot,
  importedSnapshot: ProjectSnapshot,
  policy: CollisionPolicy,
  createId: () => string = () => crypto.randomUUID(),
): MergeResult {
  let incoming = importedSnapshot;
  const originalImageIds = new Map<string, string>();

  if (policy === 'copy') {
    const idMap = new Map<string, string>();
    for (const group of GROUPS) {
      for (const entry of collidingEntries(current, incoming, group)) {
        if (entry.source !== 'builtin') {idMap.set(entry.id, copyId(entry.id, createId));}
      }
    }
    if (idMap.size > 0) {incoming = replaceIds(incoming, idMap) as ProjectSnapshot;}
    for (const [oldId, newId] of idMap) {originalImageIds.set(newId, oldId);}
  }

  const overwrite = policy === 'overwrite';
  const libraries = { ...current.libraries };
  const importedImages = new Map<string, string>();
  for (const key of LIBRARY_KEYS) {
    const { list, taken } = mergeEntries(entriesOf(current, key), entriesOf(incoming, key), overwrite);
    (libraries as Record<string, unknown>)[key] = list;
    if (key === 'images') {
      for (const id of taken) {importedImages.set(id, originalImageIds.get(id) ?? id);}
    }
  }
  const scenes = mergeEntries(current.scenes, incoming.scenes, overwrite).list;

  return {
    snapshot: { ...current, libraries, scenes: scenes as ProjectSnapshot['scenes'] },
    importedImages,
  };
}
