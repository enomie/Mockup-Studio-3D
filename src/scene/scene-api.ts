import type { ClothGrabSettings } from './cloth-grab';
import type { SelectionGroupState } from '@/engine/gizmo-interaction-controller';
import type { PatchPointGroupState } from '@/engine/triangle-patch-gizmo-controller';
import type { ArrangementCameraView, ArrangementContent } from './arrangement-types';
import type { PatchNode } from '@/scene/patch-nodes';
import type { PatchEdgeLink, PatchSegment } from '@/scene/triangle-patch-edge-link';
import type { PatchEdgeSelection } from '@/engine/triangle-patch-add-point-tool';
import type { HistorySettingsAdapter, SceneHistoryState } from '@/engine/history/scene-history-controller';
import type { KindParamFamily, KindParamsByFamily } from './kind-param-families';
import type { Rgb } from '@/colors/rgb';
import type {
  AssetEntity,
  AssetFaceContent,
  AssetFaceId,
  AssetGeometryPart,
  AssetKind,
  EntityTransform,
  PatchHandleSelection,
  PatchHandleTarget,
  WallpaperPattern,
  ImageResolver,
  MaterialEntitySlot,
  Vec3,
} from './entity-types';
import type { AssetImageSurfaceId, ImageSurfaceSettings } from './image-surface';
import type { EnvironmentSnapshot } from './environment-preset-types';
import type { CaptureViewportImageOptions } from './export-image';
import type { MaterialPresetResolver } from './material-types';
import type { EditablePhysicsSettings, PhysicsSettings } from './physics-settings';
import type { PhysicsBodyMode } from './physics-rigid-body';
import type { BookMaterialTintPart } from './book-material-tints';
import type {
  BakeFabricClothDraft,
  UserBakedAsset,
  UserBakedAssetResolver,
} from './user-baked-asset';

export type {
  
  
  
  
  AssetKind,
  
  ImageResolver,
  
} from './entity-types';

export type AppMode = 'select' | 'translate' | 'rotate' | 'scale' | 'grab' | 'place-texture' | 'export';

export interface EnvironmentState {
  skyEnabled: boolean;
  skyHorizonColor: Rgb;
  skyZenithColor: Rgb;
  skyGradientFade: number;
  fogEnabled: boolean;
  fogColor: Rgb;
  fogNear: number;
  fogFar: number;
  reflectionEnabled: boolean;
  reflectionIntensity: number;
  /** What metals, glass and glossy prints mirror: sky gradient or studio softboxes. */
  reflectionSource: ReflectionSource;
}

export type ReflectionSource = 'sky' | 'studio';

export interface GroundSettings {
  visible: boolean;
  materialId: string;
  receiveShadow: boolean;
  mirrorEnabled: boolean;
  mirrorOpacity: number;
}

export interface ViewportHelpersState {
  floorGrid: boolean;
  worldOrigin: boolean;
  compassArrows: boolean;
  quadrantGrid: boolean;
  lightHandles: boolean;
}

/** Legacy (pre-orbit) key side — only read when migrating saved payloads. */
export type StudioLightSide = 'left' | 'right';

interface AmbientLightSettings {
  enabled: boolean;
  color: Rgb;
  intensity: number;
}

interface KeyLightSettings {
  enabled: boolean;
  /** Orbit angle around the scene center, 0–360° (0 = +Z / front). */
  azimuthDeg: number;
  /** Height angle above the horizon, in degrees. */
  elevationDeg: number;
  color: Rgb;
  intensity: number;
  castShadow: boolean;
  /** PCF penumbra — maps to light.shadow.radius (0 = hard, 100 = very soft). */
  shadowSoftness: number;
  transformOffset: EntityTransform;
}

interface FillLightSettings {
  enabled: boolean;
  /** Orbit angle around the scene center, 0–360° (0 = +Z / front). */
  azimuthDeg: number;
  /** Height angle above the horizon, in degrees. */
  elevationDeg: number;
  color: Rgb;
  intensity: number;
  distance: number;
  castShadow: boolean;
  /** PCF penumbra — maps to light.shadow.radius (0 = hard, 100 = very soft). */
  shadowSoftness: number;
  transformOffset: EntityTransform;
}

export interface LightingSettings {
  showFixtures: boolean;
  fixturesReflectInMirror: boolean;
  ambient: AmbientLightSettings;
  key: KeyLightSettings;
  fill: FillLightSettings;
}

export type CameraProjection = 'perspective' | 'orthographic';

export type BuiltinCameraViewId =
  | 'normal'
  | 'front'
  | 'top'
  | 'back'
  | 'bottom'
  | 'left'
  | 'right';

export type CameraSlotIndex = 1 | 2 | 3;

export interface CameraViewState {
  projection: CameraProjection;
  position: Vec3;
  target: Vec3;
  fov: number;
  orthoZoom: number;
}

type CameraSlotData = CameraViewState & { name: string };

export type CameraSlot = CameraSlotData | null;

/** Engine-owned state that survives a page reload (see project persistence). */
export interface SceneSessionState {
  entities: readonly AssetEntity[];
  patchNodes: readonly PatchNode[];
  cameraView: CameraViewState;
  cameraSlots: [CameraSlot, CameraSlot, CameraSlot];
  gravityScale: number;
}

export interface CameraSettings {
  projection: CameraProjection;
  fov: number;
  orthoZoom: number;
  slots: [CameraSlot, CameraSlot, CameraSlot];
}

/** Live navigation readout — position, orbit target, distance and orbit angles. */
export interface CameraReadout {
  position: Vec3;
  target: Vec3;
  distance: number;
  azimuthDeg: number;
  elevationDeg: number;
}

export type SceneApiListener = () => void;

/** Public engine surface — no Three.js types. UI talks only through this. */
export interface SceneApi {
  dispose(): void;
  subscribe(listener: SceneApiListener): () => void;
  setImageResolver(resolver: ImageResolver | null): void;
  setMaterialPresetResolver(resolver: MaterialPresetResolver | null): void;
  invalidateMaterial(materialId: string): void;
  /** Value-only preset edit: update live materials in place, rebuild only what can't. */
  applyMaterialValues(materialId: string): void;
  setMode(mode: AppMode): void;
  applyLighting(state: LightingSettings): void;
  setLighting(partial: DeepPartial<LightingSettings>): void;
  getLighting(): LightingSettings;
  getPhysicsSettings(): PhysicsSettings;
  setPhysicsSettings(partial: Partial<EditablePhysicsSettings>): void;
  startPhysicsRigidTest(): void;
  stopPhysicsRigidTest(): void;
  startWorldPhysics(): void;
  toggleWorldPhysicsPause(): void;
  setClothGrabSettings(settings: ClothGrabSettings): void;
  hasClothGrabEdits(): boolean;
  hasFrozenCloth(): boolean;
  undoClothGrab(): boolean;
  resetWorldPhysics(): void;
  applyEnvironment(state: EnvironmentState): void;
  applyEnvironmentSnapshot(snapshot: EnvironmentSnapshot): void;
  setEnvironment(partial: Partial<EnvironmentState>): void;
  applyGround(state: GroundSettings): void;
  setGround(partial: Partial<GroundSettings>): void;
  applyViewportHelpers(state: ViewportHelpersState): void;
  setViewportHelpers(partial: Partial<ViewportHelpersState>): void;
  getViewportHelpers(): ViewportHelpersState;
  addAsset(assetKind: AssetKind): string;
  setUserBakedAssetResolver(resolver: UserBakedAssetResolver | null): void;
  canBakeSelectedEntity(): boolean;
  getBakeTargetId(): string | null;
  getClothGrabRevision(): number;
  placeBakedCloth(userAsset: UserBakedAsset, sourceId: string): void;
  buildBakeFabricClothDraft(entityId: string): BakeFabricClothDraft | null;
  addAssetFromUserBaked(userAsset: UserBakedAsset, spawn?: { x: number; z: number }): string;
  removeEntity(entityId: string): void;
  /** Removes several entities as one undo step named `label`. */
  removeEntities(entityIds: readonly string[], label: string): void;
  /** Deep copies of the given entities for the clipboard. */
  getEntitySnapshots(entityIds: readonly string[]): AssetEntity[];
  /** Inserts copies (fresh ids and names) shifted by `offset`; one undo step; selects them. */
  insertEntityCopies(snapshots: readonly AssetEntity[], offset: Vec3, label: string): string[];
  /** Restores a saved session (scene, patch points, camera, gravity) without an undo step. */
  restoreSession(session: SceneSessionState): Promise<void>;
  /** Replaces every asset with an arrangement; one undo step named `label` (includes `onStart` edits). */
  applyArrangement(
    content: ArrangementContent,
    label: string,
    onStart?: () => void,
  ): Promise<void>;
  selectEntity(entityId: string | null): void;
  getSelectedEntityId(): string | null;
  /** Active entity first, then the Shift-collected ones (assets only). */
  getSelectedEntityIds(): readonly string[];
  toggleEntitySelection(entityId: string): void;
  selectAllEntities(): void;
  /** Centre / relative rotation / relative scale of a multi-selection; null below two assets. */
  getSelectionGroupState(): SelectionGroupState | null;
  setSelectionGroupCenter(center: { x: number; y: number; z: number }): void;
  setSelectionGroupRotation(rotation: { x: number; y: number; z: number }): void;
  setSelectionGroupScale(scale: number): void;
  getEntities(): readonly AssetEntity[];
  setEntityTransform(entityId: string, partial: Partial<EntityTransform>): void;
  setAssetImage(entityId: string, imageId: string | null): void;
  releaseImageTexture(imageId: string): void;
  setAssetFace(entityId: string, faceId: AssetFaceId, content: AssetFaceContent): void;
  setAssetDepth(entityId: string, depthM: number): void;
  setAssetSizeScale(entityId: string, sizeScale: number): void;
  setEntityVisible(entityId: string, visible: boolean): void;
  setEntityMaterial(
    entityId: string,
    slot: MaterialEntitySlot,
    materialId: string,
  ): void;
  setEntityMaterialGloss(
    entityId: string,
    slot: MaterialEntitySlot,
    gloss: number,
  ): void;
  setFaceTint(entityId: string, faceId: AssetFaceId, tint: Rgb): void;
  setImageSurface(
    entityId: string,
    faceId: AssetImageSurfaceId,
    partial: Partial<ImageSurfaceSettings>,
  ): void;
  setGeometryVisible(
    entityId: string,
    part: AssetGeometryPart,
    visible: boolean,
  ): void;
  setWallpaperPattern(entityId: string, partial: Partial<WallpaperPattern>): void;
  /** Merges a param patch for the entity's kind family and rebuilds it. Ignored for other kinds. */
  setKindParams<F extends KindParamFamily>(
    family: F,
    entityId: string,
    partial: Partial<KindParamsByFamily[F]>,
  ): void;
  setPhysicsBodyMode(entityId: string, mode: PhysicsBodyMode): void;
  setPhysicsDensityKgPerM3(entityId: string, densityKgPerM3: number): void;
  /** Border, `physics` (Verlet tuning), `sim` (pins, restPose) — partial merge with clamp. */
  /** Ephemeral UI state — active pin corner 0–3 for gizmo during world physics. */
  setFabricClothActivePinCorner(entityId: string, cornerIndex: number): void;
  getFabricClothActivePinCorner(entityId: string): number;
  setBookBackCoverImageId(entityId: string, imageId: string | null): void;
  setBookSpineImageId(entityId: string, imageId: string | null): void;
  setBookMaterialTint(entityId: string, part: BookMaterialTintPart, tint: Rgb): void;
  selectPatchHandle(entityId: string, pointId: string, targetKey: PatchHandleTarget): void;
  getPatchHandleSelection(): PatchHandleSelection | null;
  /** Shift-click on a patch anchor: adds it to the point selection of that patch or removes it. */
  togglePatchPointSelection(entityId: string, pointId: string): void;
  /** Centre / relative rotation / relative scale of two or more selected patch anchors. */
  getPatchPointGroupState(): PatchPointGroupState | null;
  setPatchPointGroupCenter(center: { x: number; y: number; z: number }): void;
  setPatchPointGroupRotation(rotation: { x: number; y: number; z: number }): void;
  setPatchPointGroupScale(scale: number): void;
  /** Starts the viewport add-point mode for a triangle patch, or stops it with null. */
  setPatchAddPointMode(entityId: string | null): void;
  getPatchAddPointEntityId(): string | null;
  /** Starts the viewport pick-edge mode for a patch, or stops it with null. */
  setPatchEdgePickMode(entityId: string | null): void;
  getPatchEdgePickEntityId(): string | null;
  /** Highlights a patch edge segment (or none); used by edge copy/paste/link. */
  selectPatchEdge(selection: PatchEdgeSelection | null): void;
  getPatchEdgeSelection(): PatchEdgeSelection | null;
  /** Joins two edge segments into shared points (start pairs with start). */
  joinPatchEdges(aEntityId: string, aSegment: PatchSegment, bEntityId: string, bSegment: PatchSegment): void;
  getPatchNodes(): readonly PatchNode[];
  /** Makes the seam of `link` (on `entityId`) the smooth one at its shared points (T-joints). */
  setPatchSmoothSeam(entityId: string, link: PatchEdgeLink): void;
  /** Sets one handle of a shared point (world offset from the point); `free` uncouples its pair. */
  setPatchNodeSlot(nodeId: string, slot: string, worldOffset: Vec3, free: boolean): void;
  /** "Align handles opposite" on a shared point. */
  alignPatchNode(nodeId: string): void;
  /** Undo/redo of scene object changes. */
  undo(): void;
  redo(): void;
  getHistoryState(): SceneHistoryState;
  /** Connects lighting/environment/library state (owned by the UI store) to the history. */
  setHistorySettingsAdapter(adapter: HistorySettingsAdapter | null): void;
  noteHistorySettingsChanged(): void;
  loadBuiltinView(id: BuiltinCameraViewId): void;
  /** Moves the camera to a framing without changing the projection. */
  applyCameraFraming(view: ArrangementCameraView): void;
  captureSlot(index: CameraSlotIndex): void;
  loadSlot(index: CameraSlotIndex): void;
  clearSlot(index: CameraSlotIndex): void;
  renameSlot(index: CameraSlotIndex, name: string): void;
  setCameraProjection(projection: CameraProjection): void;
  setCameraFov(fov: number): void;
  setCameraOrthoZoom(zoom: number): void;
  getCameraSettings(): CameraSettings;
  getCameraViewState(): CameraViewState;
  getCameraReadout(): CameraReadout;
  setCameraPosition(partial: Partial<Vec3>): void;
  setCameraTarget(partial: Partial<Vec3>): void;
  setCameraDistance(distanceM: number): void;
  setCameraAzimuthDeg(degrees: number): void;
  setCameraElevationDeg(degrees: number): void;
  resetCameraAzimuth(): void;
  resetCameraElevation(): void;
  captureViewportImage(options: CaptureViewportImageOptions): Promise<Blob>;
}

/** Recursive partial for nested lighting settings patches. */
export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K];
};
