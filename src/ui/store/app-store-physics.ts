import * as store from './app-store-internals';

import { clampGravityScale } from '@/scene/physics-settings';
import { CLOTH_GRAB_RADIUS_RANGE, type ClothGrabSettings } from '@/scene/cloth-grab';
import { setMode } from './app-store-lighting-live';

export function setClothGrabSettings(partial: Partial<ClothGrabSettings>): void {
  const next = { ...store.state.clothGrab, ...partial };
  next.radiusM = Math.min(CLOTH_GRAB_RADIUS_RANGE.max, Math.max(CLOTH_GRAB_RADIUS_RANGE.min, next.radiusM));
  store.setAppState({ ...store.state, clothGrab: next });
  store.sceneApi?.setClothGrabSettings(next);
  store.emit();
}

export function canGrabCloth(): boolean {
  return store.sceneApi?.hasFrozenCloth() ?? false;
}

export function undoClothGrab(): boolean {
  return store.sceneApi?.undoClothGrab() ?? false;
}

/**
 * A physics action that would throw away hand-shaped folds needs a second press
 * (no browser dialog: embedded browsers may dismiss it silently). Leaves the grab tool.
 */
function releaseClothGrab(): boolean {
  const unsaved = Boolean(store.sceneApi?.hasFrozenCloth() && store.sceneApi.hasClothGrabEdits());
  const revision = store.sceneApi?.getClothGrabRevision() ?? 0;
  // Further shaping after the first press asks again.
  const confirmed = store.state.discardFoldsArmedAt === revision;
  store.setAppState({ ...store.state, discardFoldsArmedAt: unsaved && !confirmed ? revision : null });
  if (unsaved && !confirmed) {
    store.emit();
    return false;
  }
  if (store.state.mode === 'grab') {setMode('select');}
  return true;
}

export function setGravityScale(gravityScale: number): void {
  store.patchPhysics({ gravityScale: clampGravityScale(gravityScale) });
}

export function startPhysicsRigidTest(): void {
  store.sceneApi?.startPhysicsRigidTest();
  store.syncEngineStateFromEngine();
}

export function stopPhysicsRigidTest(): void {
  store.sceneApi?.stopPhysicsRigidTest();
  store.syncEngineStateFromEngine();
}

export function startWorldPhysics(): void {
  if (!releaseClothGrab()) {return;}
  store.sceneApi?.startWorldPhysics();
  store.syncEngineStateFromEngine();
}

export function toggleWorldPhysicsPause(): void {
  if (!releaseClothGrab()) {return;}
  store.sceneApi?.toggleWorldPhysicsPause();
  store.syncEngineStateFromEngine();
}

export function resetWorldPhysics(): void {
  if (!releaseClothGrab()) {return;}
  store.sceneApi?.resetWorldPhysics();
  store.syncEngineStateFromEngine();
}
