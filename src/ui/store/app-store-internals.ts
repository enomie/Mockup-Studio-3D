import { DEFAULT_CLOTH_GRAB_SETTINGS, type ClothGrabSettings } from '@/scene/cloth-grab';
import type { SelectionGroupState } from '@/engine/gizmo-interaction-controller';
import type { PatchPointGroupState } from '@/engine/triangle-patch-gizmo-controller';
import type { ProfileEntry } from '@/scene/profile-library';

export interface ProfileNodeSelection {
  pathId: string;
  /** Selected point, or null when only the path is selected. */
  index: number | null;
}

export type ProfileEditorTool = 'select' | 'pen' | 'scissors';
import type { PatchNode } from '@/scene/patch-nodes';
import type { PatchEdgeSelection } from '@/engine/triangle-patch-add-point-tool';
import type { SceneHistoryState } from '@/engine/history/scene-history-controller';
import { SCENE_DEFAULTS } from '@/config/scene-defaults';
import { STARTER_IMAGES, type ImageAsset } from '@/data/image-assets';
import type { Rgb } from '@/colors/rgb';
import { cloneColorPreset, COLOR_PRESETS } from '@/data/color-presets';
import {
  BUILTIN_ENV_DEFAULT_ID,
  cloneEnvironmentPreset,
  ENVIRONMENT_PRESETS,
} from '@/data/builtin-environments';
import {
  BUILTIN_LIGHT_DEFAULT_ID,
  cloneLightingPreset,
  LIGHTING_PRESETS,
  resolveBuiltinLightingPreset,
} from '@/data/builtin-light-rigs';
import { cloneMaterialPreset, MATERIAL_PRESETS } from '@/data/material-presets';
import {
  ARRANGEMENT_PRESETS,
  BUILTIN_ARRANGEMENT_DEFAULT_ID,
} from '@/data/builtin-arrangements';
import {
  cloneArrangementPreset,
  type ArrangementPreset,
} from '@/scene/arrangement-types';
import { applyEnvironmentSnapshot } from '@/scene/environment-snapshot';
import {
  cloneEnvironmentSnapshot,
  type EnvironmentSnapshot,
  type EnvironmentPreset,
} from '@/scene/environment-preset-types';
import { defaultExportSizeSettings, type ExportSizeSettings } from '@/scene/export-size';
import { normalizeGroundSettings } from '@/scene/ground-settings';
import {
  cloneLightingSettings,
  type LightingPreset,
} from '@/scene/lighting-preset-types';
import { mergeLightingSettings } from '@/scene/lighting-merge';
import type { ColorPreset } from '@/scene/color-types';
import type {
  ExportGroundSurface,
  ExportImageFormat,
} from '@/scene/export-image';
import type { AssetEntity, MaterialPreset } from '@/scene/entity-types';
import type { UserBakedAsset } from '@/scene/user-baked-asset';
import { DEFAULT_SCENE_NAME } from '@/config/default-scene-assets';
import type { SceneEntry } from '@/scene/scene-document';
import type { PerSceneSettings } from './scene-settings';
import { migrateMaterialId } from '@/scene/material-ids';
import {
  clonePhysicsSettings,
  defaultPhysicsSettings,
  mergePhysicsSettings,
  type EditablePhysicsSettings,
  type PhysicsSettings,
} from '@/scene/physics-settings';
import type { PatchHandleSelection } from '@/scene/asset-triangle-patch';
import type {
  AppMode,
  CameraSettings,
  CameraSlot,
  DeepPartial,
  EnvironmentState,
  GroundSettings,
  LightingSettings,
  ReflectionSource,
  SceneApi,
  ViewportHelpersState,
} from '@/scene/scene-api';


export interface AppState {
  webgpuAvailable: boolean;
  mode: AppMode;
  clothGrab: ClothGrabSettings;
  /** Grab revision at a first press that would discard hand-shaped folds. */
  discardFoldsArmedAt: number | null;
  lighting: LightingSettings;
  skyEnabled: boolean;
  skyHorizonColor: Rgb;
  skyZenithColor: Rgb;
  skyGradientFade: number;
  fogEnabled: boolean;
  ground: GroundSettings;
  fogColor: Rgb;
  fogNear: number;
  fogFar: number;
  reflectionEnabled: boolean;
  reflectionIntensity: number;
  reflectionSource: ReflectionSource;
  images: ImageAsset[];
  selectedImageId: string | null;
  materials: MaterialPreset[];
  selectedMaterialId: string | null;
  colors: ColorPreset[];
  selectedColorId: string | null;
  selectedProfileId: string | null;
  /** User profile open in the 2D editor (replaces the viewport), or null. */
  editingProfileId: string | null;
  /** Ask the shell to show a left panel tab (seq makes repeated requests distinct). */
  leftPanelRequest: { id: string; seq: number } | null;
  /** Selected node in the 2D editor. */
  profileNodeSelection: ProfileNodeSelection | null;
  /** Paths hidden in the 2D editor only (not saved, not used by assets). */
  hiddenProfilePathIds: string[];
  /** Further nodes collected with Shift-click (besides `profileNodeSelection`, the active one). */
  profileExtraNodes: { pathId: string; index: number }[];
  /** Rotation (degrees) of the selected points since the multi-selection was made. */
  profileGroupRotationDeg: number;
  profileEditorTool: ProfileEditorTool;
  /** Path the Pen tool is currently drawing (points are appended at its end). */
  profilePenPathId: string | null;
  /** 2D editor snapping (saved with the project). */
  profileSnapGrid: boolean;
  profileSnapPoints: boolean;
  environments: EnvironmentPreset[];
  activeEnvironmentId: string;
  lightingPresets: LightingPreset[];
  activeLightingPresetId: string;
  arrangements: ArrangementPreset[];
  /** Last loaded or saved arrangement; null once nothing is loaded. */
  activeArrangementId: string | null;
  /** Scenes of the project; the active one has `data: null` (it lives in the engine). */
  scenes: SceneEntry<PerSceneSettings>[];
  activeSceneId: string;
  entities: readonly AssetEntity[];
  userBakedAssets: UserBakedAsset[];
  /** User-made profiles; built-ins come from the profile library. */
  userProfiles: ProfileEntry[];
  selectedEntityId: string | null;
  /** All selected assets (active first); more than one after Shift-click. */
  selectedEntityIds: readonly string[];
  /** Group panel values while two or more assets are selected. */
  selectionGroup: SelectionGroupState | null;
  /** Active pin (0–3) of the selected cloth. */
  activeClothPinCorner: number;
  patchHandleSelection: PatchHandleSelection | null;
  /** Group panel values while two or more anchors of one patch are selected. */
  patchPointGroup: PatchPointGroupState | null;
  /** Patch whose viewport add-point mode is running, if any. */
  patchAddPointEntityId: string | null;
  history: SceneHistoryState;
  patchEdgePickEntityId: string | null;
  patchEdgeSelection: PatchEdgeSelection | null;
  /** Shared patch points (nodes). */
  patchNodes: readonly PatchNode[];
  camera: CameraSettings;
  exportImageFormat: ExportImageFormat;
  exportGroundSurface: ExportGroundSurface;
  exportSize: ExportSizeSettings;
  /** Live canvas size in device pixels (drives the `viewport` export preset). */
  viewportPixelSize: { width: number; height: number };
  /** Readable reason why the project could not be saved to the browser; null while saving works. */
  saveError: string | null;
  viewportHelpers: ViewportHelpersState;
  physics: PhysicsSettings;
}


const listeners = new Set<() => void>();
export let sceneApi: SceneApi | null = null;
export let engineUnsubscribe: (() => void) | null = null;

const { environment, ground, lighting, camera, viewportHelpers } = SCENE_DEFAULTS;

const INITIAL_SCENE_ID = 'scene-initial';

/** True while a scene switch is loading; autosave must not capture the half-loaded engine. */
export let sceneSwitchInFlight = false;

export function setSceneSwitchInFlight(value: boolean): void {
  sceneSwitchInFlight = value;
}

export let state: AppState = {
  webgpuAvailable: false,
  mode: 'select',
  clothGrab: { ...DEFAULT_CLOTH_GRAB_SETTINGS },
  discardFoldsArmedAt: null,
  lighting: cloneLightingSettings(lighting),
  skyEnabled: environment.skyEnabled,
  skyHorizonColor: { ...environment.skyHorizonColor },
  skyZenithColor: { ...environment.skyZenithColor },
  skyGradientFade: environment.skyGradientFade,
  fogEnabled: environment.fogEnabled,
  ground: {
    visible: ground.visible,
    materialId: ground.materialId,
    receiveShadow: ground.receiveShadow,
    mirrorEnabled: ground.mirrorEnabled,
    mirrorOpacity: ground.mirrorOpacity,
  },
  fogColor: { ...environment.fogColor },
  fogNear: environment.fogNear,
  fogFar: environment.fogFar,
  reflectionEnabled: environment.reflectionEnabled,
  reflectionIntensity: environment.reflectionIntensity,
  reflectionSource: environment.reflectionSource,
  images: [...STARTER_IMAGES],
  selectedImageId: null,
  materials: MATERIAL_PRESETS.map(cloneMaterialPreset),
  selectedMaterialId: null,
  colors: COLOR_PRESETS.map(cloneColorPreset),
  selectedColorId: null,
  selectedProfileId: null,
  editingProfileId: null,
  leftPanelRequest: null,
  profileNodeSelection: null,
  hiddenProfilePathIds: [],
  profileExtraNodes: [],
  profileGroupRotationDeg: 0,
  profileEditorTool: 'select',
  profilePenPathId: null,
  profileSnapGrid: true,
  profileSnapPoints: true,
  environments: ENVIRONMENT_PRESETS.map(cloneEnvironmentPreset),
  activeEnvironmentId: BUILTIN_ENV_DEFAULT_ID,
  lightingPresets: LIGHTING_PRESETS.map(cloneLightingPreset),
  activeLightingPresetId: BUILTIN_LIGHT_DEFAULT_ID,
  arrangements: ARRANGEMENT_PRESETS.map(cloneArrangementPreset),
  activeArrangementId: BUILTIN_ARRANGEMENT_DEFAULT_ID,
  scenes: [
    { id: INITIAL_SCENE_ID, name: DEFAULT_SCENE_NAME, createdAt: new Date().toISOString(), data: null },
  ],
  activeSceneId: INITIAL_SCENE_ID,
  entities: [],
  userBakedAssets: [],
  userProfiles: [],
  selectedEntityId: null,
  selectedEntityIds: [],
  selectionGroup: null,
  activeClothPinCorner: 0,
  patchHandleSelection: null,
  patchPointGroup: null,
  patchAddPointEntityId: null,
  history: { canUndo: false, canRedo: false, undoLabel: null, redoLabel: null },
  patchEdgePickEntityId: null,
  patchEdgeSelection: null,
  patchNodes: [],
  camera: cloneCameraSettings(camera.settings),
  exportImageFormat: 'png-transparent',
  exportGroundSurface: 'viewport',
  exportSize: defaultExportSizeSettings(),
  viewportPixelSize: { width: 0, height: 0 },
  saveError: null,
  viewportHelpers: { ...viewportHelpers },
  physics: defaultPhysicsSettings(),
};

const MATERIAL_UPDATE_DEBOUNCE_MS = 75;
let materialUpdateTimer: ReturnType<typeof setTimeout> | null = null;
const pendingMaterialInvalidations = new Set<string>();


export function emit(): void {
  listeners.forEach((listener) => { listener(); });
}

function cloneGround(settings: GroundSettings): GroundSettings {
  return normalizeGroundSettings(settings);
}

function cloneCameraSlot(slot: CameraSlot): CameraSlot {
  if (!slot) {return null;}
  return {
    ...slot,
    position: { ...slot.position },
    target: { ...slot.target },
  };
}

function cloneCameraSettings(settings: CameraSettings): CameraSettings {
  return {
    projection: settings.projection,
    fov: settings.fov,
    orthoZoom: settings.orthoZoom,
    slots: settings.slots.map(cloneCameraSlot) as [
      CameraSlot,
      CameraSlot,
      CameraSlot,
    ],
  };
}

function getEnvironmentState(): EnvironmentState {
  return {
    skyEnabled: state.skyEnabled,
    skyHorizonColor: state.skyHorizonColor,
    skyZenithColor: state.skyZenithColor,
    skyGradientFade: state.skyGradientFade,
    fogEnabled: state.fogEnabled,
    fogColor: state.fogColor,
    fogNear: state.fogNear,
    fogFar: state.fogFar,
    reflectionEnabled: state.reflectionEnabled,
    reflectionIntensity: state.reflectionIntensity,
    reflectionSource: state.reflectionSource,
  };
}

export function captureEnvironmentFromState(): EnvironmentSnapshot {
  return cloneEnvironmentSnapshot({
    environment: getEnvironmentState(),
    ground: cloneGround(state.ground),
  });
}

/** Loads sky, reflections, fog and ground; lights and the active light rig stay as they are. */
export function applyEnvironmentToStateAndScene(
  snapshot: EnvironmentSnapshot,
  activeEnvironmentId?: string,
): void {
  const { environment, ground } = snapshot;
  state = {
    ...state,
    skyEnabled: environment.skyEnabled,
    skyHorizonColor: { ...environment.skyHorizonColor },
    skyZenithColor: { ...environment.skyZenithColor },
    skyGradientFade: environment.skyGradientFade,
    fogEnabled: environment.fogEnabled,
    fogColor: { ...environment.fogColor },
    fogNear: environment.fogNear,
    fogFar: environment.fogFar,
    reflectionEnabled: environment.reflectionEnabled,
    reflectionIntensity: environment.reflectionIntensity,
    reflectionSource: environment.reflectionSource,
    ground: cloneGround(ground),
    ...(activeEnvironmentId !== undefined
      ? { activeEnvironmentId }
      : {}),
  };
  if (sceneApi) {
    applyEnvironmentSnapshot(sceneApi, snapshot);
  }
  emit();
}

export function syncEnvironmentToScene(): void {
  sceneApi?.applyEnvironment(getEnvironmentState());
}

export function syncGroundToScene(): void {
  sceneApi?.applyGround(state.ground);
}

export function syncLightingToScene(): void {
  sceneApi?.applyLighting(state.lighting);
}

function syncCameraFromEngine(): void {
  if (!sceneApi) {return;}
  state = {
    ...state,
    camera: cloneCameraSettings(sceneApi.getCameraSettings()),
  };
}

export function syncEngineStateFromEngine(): void {
  if (!sceneApi) {return;}
  state = {
    ...state,
    lighting: cloneLightingSettings(sceneApi.getLighting()),
    physics: {
      ...clonePhysicsSettings(sceneApi.getPhysicsSettings()),
      lastFabricClothBakeSummary: state.physics.lastFabricClothBakeSummary,
    },
    entities: sceneApi.getEntities(),
    selectedEntityId: sceneApi.getSelectedEntityId(),
    selectedEntityIds: [...sceneApi.getSelectedEntityIds()],
    selectionGroup: sceneApi.getSelectionGroupState(),
    activeClothPinCorner: sceneApi.getFabricClothActivePinCorner(sceneApi.getSelectedEntityId() ?? ''),
    patchHandleSelection: sceneApi.getPatchHandleSelection(),
    patchPointGroup: sceneApi.getPatchPointGroupState(),
    patchAddPointEntityId: sceneApi.getPatchAddPointEntityId(),
    history: sceneApi.getHistoryState(),
    patchEdgePickEntityId: sceneApi.getPatchEdgePickEntityId(),
    patchEdgeSelection: sceneApi.getPatchEdgeSelection(),
    patchNodes: sceneApi.getPatchNodes(),
    camera: cloneCameraSettings(sceneApi.getCameraSettings()),
  };
  emit();
}

export function patchLighting(partial: DeepPartial<LightingSettings>): void {
  const nextLighting = mergeLightingSettings(state.lighting, partial);
  state = { ...state, lighting: nextLighting };
  sceneApi?.setLighting(partial);
  emit();
}

export function patchViewportHelpers(partial: Partial<ViewportHelpersState>): void {
  const next = { ...state.viewportHelpers, ...partial };
  state = { ...state, viewportHelpers: next };
  sceneApi?.setViewportHelpers(partial);
  emit();
}

export function patchPhysics(partial: Partial<EditablePhysicsSettings>): void {
  const nextPhysics = mergePhysicsSettings(state.physics, partial);
  state = { ...state, physics: nextPhysics };
  sceneApi?.setPhysicsSettings(partial);
  emit();
}

export function patchGround(partial: Partial<GroundSettings>): void {
  const nextGround = cloneGround({
    ...state.ground,
    ...partial,
  });
  state = { ...state, ground: nextGround };
  sceneApi?.setGround(partial);
  emit();
}

export function getImageById(imageId: string): ImageAsset | undefined {
  return state.images.find((image) => image.id === imageId);
}

export function getMaterialById(materialId: string): MaterialPreset | undefined {
  const resolvedId = migrateMaterialId(materialId);
  return state.materials.find((material) => material.id === resolvedId);
}

export function scheduleMaterialInvalidation(materialId: string): void {
  pendingMaterialInvalidations.add(materialId);
  if (materialUpdateTimer) {clearTimeout(materialUpdateTimer);}
  materialUpdateTimer = setTimeout(() => {
    materialUpdateTimer = null;
    const ids = [...pendingMaterialInvalidations];
    pendingMaterialInvalidations.clear();
    for (const id of ids) {
      sceneApi?.invalidateMaterial(id);
    }
  }, MATERIAL_UPDATE_DEBOUNCE_MS);
}

/** Value-only material edit: update live materials immediately (no debounce, no rebuild). */
export function applyMaterialValues(materialId: string): void {
  sceneApi?.applyMaterialValues(materialId);
}

export function refreshCameraState(): void {
  syncCameraFromEngine();
  emit();
}

export function applyLightingToStateAndScene(
  snapshot: LightingSettings,
  activeLightingPresetId?: string,
): void {
  const lighting = cloneLightingSettings(snapshot);
  state = {
    ...state,
    lighting,
    ...(activeLightingPresetId !== undefined
      ? { activeLightingPresetId }
      : {}),
  };
  sceneApi?.applyLighting(lighting);
  emit();
}

export function getLightingPresetById(id: string): LightingPreset | undefined {
  return (
    state.lightingPresets.find((entry) => entry.id === id) ??
    resolveBuiltinLightingPreset(id)
  );
}

export function nextLightingPresetSaveName(): string {
  const base = 'My light rig';
  const names = new Set(
    state.lightingPresets
      .filter((entry) => entry.source === 'user')
      .map((entry) => entry.name),
  );
  if (!names.has(base)) {return base;}
  let index = 2;
  while (names.has(`${base} ${index}`)) {
    index += 1;
  }
  return `${base} ${index}`;
}

export function captureLightingFromState(): LightingSettings {
  if (sceneApi) {
    return cloneLightingSettings(sceneApi.getLighting());
  }
  return cloneLightingSettings(state.lighting);
}

export function initAppStore(): void {
  state = {
    ...state,
    webgpuAvailable: Boolean(navigator.gpu),
  };
  emit();
}

export function getAppState(): AppState {
  return state;
}

export function setAppState(next: AppState): void {
  state = next;
}

export function setSceneApiRef(api: SceneApi | null): void {
  sceneApi = api;
}

export function setEngineUnsubscribeRef(
  unsubscribe: (() => void) | null,
): void {
  engineUnsubscribe = unsubscribe;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

