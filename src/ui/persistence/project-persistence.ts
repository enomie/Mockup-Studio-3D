import { ARRANGEMENT_PRESETS } from '@/data/builtin-arrangements';
import { cloneColorPreset, COLOR_PRESETS } from '@/data/color-presets';
import { cloneEnvironmentPreset, ENVIRONMENT_PRESETS } from '@/data/builtin-environments';
import { cloneLightingPreset, LIGHTING_PRESETS } from '@/data/builtin-light-rigs';
import { STARTER_IMAGES, type ImageAsset } from '@/data/image-assets';
import { cloneMaterialPreset, MATERIAL_PRESETS } from '@/data/material-presets';
import { cloneArrangementPreset } from '@/scene/arrangement-types';
import type { SceneApi, SceneSessionState } from '@/scene/scene-api';
import * as store from '@/ui/store/app-store-internals';
import { captureSceneSession } from '@/ui/store/app-store-scenes';
import { profileToSvg, type Profile } from '@/scene/profile-model';
import { buildExportDownloadFilename } from '@/scene/export-image';
import { triggerBlobDownload } from '@/ui/store/app-store-export';
import { extractLibraryItems, extractSceneSnapshot } from './bundle/bundle-closure';
import { BUNDLE_FILE_EXTENSION, BundleError } from './bundle/bundle-format';
import { findCollisions, mergeProjectSnapshots, type CollisionPolicy, type MergeCollisions } from './bundle/bundle-merge';
import { parseProjectBundle, type ParsedProjectBundle } from './bundle/bundle-read';
import { buildProjectBundle, serializeBundle } from './bundle/bundle-write';
import { getImageBlob, registerImageBlob } from './image-blob-registry';
import {
  clearProjectDb,
  isProjectDbAvailable,
  listImageBlobIds,
  readImageBlobs,
  readProjectRecord,
  writeProject,
} from './project-db';
import { describeSaveError } from './save-error';
import {
  captureProjectSnapshot,
  mergeLibrary,
  parseProjectSnapshot,
  withUserEntries,
  type ProjectSnapshot,
} from './project-snapshot';

/** Quiet time after the last change before the project is written. */
const SAVE_DEBOUNCE_MS = 500;

let pendingSession: SceneSessionState | null = null;
let storedImageIds = new Set<string>();
let autosaveUnsubscribe: (() => void) | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let saveChain: Promise<void> = Promise.resolve();
let resetting = false;

function restoreImages(snapshot: ProjectSnapshot, blobs: ReadonlyMap<string, Blob>): ImageAsset[] {
  const images: ImageAsset[] = [];
  for (const image of snapshot.libraries.images) {
    const blob = blobs.get(image.id);
    if (!blob) {continue;}
    const objectUrl = URL.createObjectURL(blob);
    registerImageBlob(image.id, blob);
    images.push({ ...image, url: objectUrl, objectUrl });
  }
  return images;
}

function activeSceneOf(snapshot: ProjectSnapshot): ProjectSnapshot['scenes'][number] {
  return snapshot.scenes.find((entry) => entry.id === snapshot.activeSceneId) ?? snapshot.scenes[0];
}

function applySnapshotToStore(snapshot: ProjectSnapshot, userImages: ImageAsset[]): void {
  const { settings, libraries, scenes } = snapshot;
  const active = activeSceneOf(snapshot);
  const { state } = store;
  store.setAppState({
    ...state,
    ...settings,
    ...active.data.settings,
    scenes: scenes.map((entry) => (entry.id === active.id ? { ...entry, data: null } : entry)),
    activeSceneId: active.id,
    images: [...STARTER_IMAGES, ...userImages],
    materials: mergeLibrary(MATERIAL_PRESETS.map(cloneMaterialPreset), libraries.materials),
    colors: mergeLibrary(COLOR_PRESETS.map(cloneColorPreset), libraries.colors),
    environments: withUserEntries(
      ENVIRONMENT_PRESETS.map(cloneEnvironmentPreset),
      libraries.environments,
    ),
    lightingPresets: withUserEntries(
      LIGHTING_PRESETS.map(cloneLightingPreset),
      libraries.lightingPresets,
    ),
    arrangements: withUserEntries(
      ARRANGEMENT_PRESETS.map(cloneArrangementPreset),
      libraries.arrangements,
    ),
    userBakedAssets: libraries.userBakedAssets,
    userProfiles: (libraries.profiles ?? []).filter((entry) => entry.source === 'user'),
    physics: { ...state.physics, gravityScale: active.data.session.gravityScale },
    camera: { ...state.camera, slots: active.data.session.cameraSlots },
  });
}

/** Loads the saved project into the store; the scene part waits for the engine. */
export async function loadPersistedProject(): Promise<void> {
  if (!isProjectDbAvailable()) {return;}
  try {
    const snapshot = parseProjectSnapshot(await readProjectRecord());
    storedImageIds = new Set(await listImageBlobIds());
    if (!snapshot) {return;}
    const blobs = await readImageBlobs(snapshot.libraries.images.map((image) => image.id));
    applySnapshotToStore(snapshot, restoreImages(snapshot, blobs));
    pendingSession = activeSceneOf(snapshot).data.session;
    store.emit();
  } catch (error) {
    console.warn('Could not load the saved project; starting fresh.', error);
  }
}

async function saveNow(): Promise<void> {
  const api = store.sceneApi;
  if (!api || resetting || store.sceneSwitchInFlight) {return;}
  const snapshot = captureProjectSnapshot(store.state, captureSceneSession(api));

  const usedImageIds = new Set(snapshot.libraries.images.map((image) => image.id));
  const addImages = new Map<string, Blob>();
  for (const id of usedImageIds) {
    const blob = getImageBlob(id);
    if (blob && !storedImageIds.has(id)) {addImages.set(id, blob);}
  }
  const deleteImageIds = [...storedImageIds].filter((id) => !usedImageIds.has(id));

  await writeProject(snapshot, addImages, deleteImageIds);
  for (const id of addImages.keys()) {storedImageIds.add(id);}
  for (const id of deleteImageIds) {storedImageIds.delete(id);}
}

/** Publishes the save outcome; emits only on a change, so a failing save cannot retrigger itself. */
function setSaveError(message: string | null): void {
  if (store.state.saveError === message) {return;}
  store.setAppState({ ...store.state, saveError: message });
  store.emit();
}

function queueSave(): void {
  saveChain = saveChain
    .then(saveNow)
    .then(() => { setSaveError(null); })
    .catch((error: unknown) => {
      console.warn('Could not save the project.', error);
      setSaveError(describeSaveError(error));
    });
}

function scheduleSave(): void {
  if (saveTimer) {clearTimeout(saveTimer);}
  saveTimer = setTimeout(() => {
    saveTimer = null;
    queueSave();
  }, SAVE_DEBOUNCE_MS);
}

function flushPendingSave(): void {
  if (!saveTimer) {return;}
  clearTimeout(saveTimer);
  saveTimer = null;
  queueSave();
}

function onPageHide(): void {
  // Camera orbiting does not always reach the store; save the latest view on leave.
  if (saveTimer === null) {queueSave();} else {flushPendingSave();}
}

function startAutosave(): void {
  if (autosaveUnsubscribe || resetting) {return;}
  const unsubscribe = store.subscribe(scheduleSave);
  window.addEventListener('pagehide', onPageHide);
  autosaveUnsubscribe = () => {
    unsubscribe();
    window.removeEventListener('pagehide', onPageHide);
  };
}

function stopAutosave(): void {
  autosaveUnsubscribe?.();
  autosaveUnsubscribe = null;
  if (saveTimer) {clearTimeout(saveTimer);}
  saveTimer = null;
}

/** Called once the engine is connected: restores the saved scene, then starts autosave. */
export function onSceneApiConnected(api: SceneApi): void {
  if (!isProjectDbAvailable()) {return;}
  const session = pendingSession;
  if (!session) {
    startAutosave();
    return;
  }
  api.restoreSession(session)
    .then(() => {
      if (store.sceneApi !== api) {return;}
      pendingSession = null;
      startAutosave();
    })
    .catch((error: unknown) => {
      console.warn('Could not restore the saved scene.', error);
      pendingSession = null;
      startAutosave();
    });
}

export function onSceneApiDisconnected(): void {
  flushPendingSave();
  stopAutosave();
}

/** Deletes everything saved in this browser and restarts the app in its default state. */
export async function resetProject(): Promise<void> {
  resetting = true;
  stopAutosave();
  await saveChain;
  if (isProjectDbAvailable()) {await clearProjectDb();}
  window.location.reload();
}

/** Downloads the whole project (scenes, libraries, user images) as one `.mockup.json` file. */
export async function exportProjectFile(): Promise<void> {
  const bundle = await buildProjectBundle(captureLiveSnapshot(), getImageBlob);
  const blob = new Blob([serializeBundle(bundle)], { type: 'application/json' });
  triggerBlobDownload(blob, buildExportDownloadFilename('mockup-project', BUNDLE_FILE_EXTENSION));
}

/** Downloads one scene with the user library entries it needs as a `.mockup.json` file. */
export async function exportSceneFile(sceneId: string): Promise<void> {
  const snapshot = extractSceneSnapshot(captureLiveSnapshot(), sceneId);
  const bundle = await buildProjectBundle(snapshot, getImageBlob, 'scene');
  const blob = new Blob([serializeBundle(bundle)], { type: 'application/json' });
  const name = fileSlug(snapshot.scenes[0].name, 'scene');
  triggerBlobDownload(blob, buildExportDownloadFilename(`mockup-scene-${name}`, BUNDLE_FILE_EXTENSION));
}

function fileSlug(name: string, fallback: string): string {
  return name.replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase() || fallback;
}

/** Downloads one user library entry (material, color, preset, image, profile, …) with what it needs. */
export async function exportLibraryItemFile(id: string, name: string): Promise<void> {
  const snapshot = extractLibraryItems(captureLiveSnapshot(), [id]);
  const bundle = await buildProjectBundle(snapshot, getImageBlob, 'items');
  const blob = new Blob([serializeBundle(bundle)], { type: 'application/json' });
  triggerBlobDownload(blob, buildExportDownloadFilename(`mockup-${fileSlug(name, 'item')}`, BUNDLE_FILE_EXTENSION));
}

/** Downloads a user image as its original file. */
export function downloadImageFile(imageId: string, fileName: string): void {
  const blob = getImageBlob(imageId);
  if (!blob) {throw new BundleError('The image file is missing.');}
  triggerBlobDownload(blob, fileName);
}

/** Downloads a profile as a plain SVG file. */
export function downloadProfileSvg(profile: Profile): void {
  const blob = new Blob([profileToSvg(profile)], { type: 'image/svg+xml' });
  triggerBlobDownload(blob, `${fileSlug(profile.name, 'profile')}.svg`);
}

export type ImportMode = { kind: 'replace' } | { kind: 'merge'; policy: CollisionPolicy };

/** Reads and validates a project file without touching the current project. */
export async function readProjectFile(file: File): Promise<ParsedProjectBundle> {
  return parseProjectBundle(await file.text());
}

function captureLiveSnapshot(): ProjectSnapshot {
  const api = store.sceneApi;
  if (!api) {throw new BundleError('The scene is not ready yet.');}
  return captureProjectSnapshot(store.state, captureSceneSession(api));
}

/** How many imported entries would clash with different local entries of the same ID. */
export function previewImportCollisions(parsed: ParsedProjectBundle): MergeCollisions {
  return findCollisions(captureLiveSnapshot(), parsed.snapshot);
}

function resolveImport(parsed: ParsedProjectBundle, mode: ImportMode): ParsedProjectBundle {
  if (mode.kind === 'replace') {return parsed;}
  const { snapshot, importedImages } = mergeProjectSnapshots(captureLiveSnapshot(), parsed.snapshot, mode.policy);
  const images = new Map<string, Blob>();
  for (const image of snapshot.libraries.images) {
    const importedId = importedImages.get(image.id);
    const blob = importedId === undefined ? getImageBlob(image.id) : parsed.images.get(importedId);
    if (!blob) {throw new BundleError(`The file of image "${image.name}" is missing.`);}
    images.set(image.id, blob);
  }
  return { scope: parsed.scope, snapshot, images };
}

/**
 * Replaces the saved project with the imported one, or merges the import into it, then
 * reloads the app. Everything is prepared before the first write, so an error leaves the
 * current project untouched.
 */
export async function applyProjectImport(parsed: ParsedProjectBundle, mode: ImportMode): Promise<void> {
  if (!isProjectDbAvailable()) {throw new BundleError('This browser cannot store projects.');}
  const { snapshot, images } = resolveImport(parsed, mode);

  resetting = true;
  stopAutosave();
  try {
    await saveChain;
    const oldIds = await listImageBlobIds();
    await writeProject(snapshot, images, oldIds.filter((id) => !images.has(id)));
  } catch (error) {
    resetting = false;
    startAutosave();
    throw error;
  }
  window.location.reload();
}
