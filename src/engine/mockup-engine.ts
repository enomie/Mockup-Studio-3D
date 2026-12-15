import { markEditorHelper } from './export-hide-helpers';
import { ClothGrabController } from './cloth-grab-controller';
import { ClothPinController } from './cloth-pin-controller';
import type { ClothGrabSettings } from '@/scene/cloth-grab';
import type { ArrangementCameraView, ArrangementContent } from '@/scene/arrangement-types';
import {
  SceneHistoryController,
  type HistorySettingsAdapter,
  type SceneHistoryState,
} from './history/scene-history-controller';
import { attachHistoryInputTracking } from './history/history-input-tracking';
import { PatchNodeSync } from './patch-node-sync';
import { copyEntities } from '@/scene/entity-copy';
import {
  alignNodeOpposite,
  addInnerNodeUse,
  createInnerNode,
  joinSharedEdge,
  nextSharedNodeName,
  resolvePatchPoints,
  setNodeSlot,
  setSmoothSeam,
  type PatchNode,
} from '@/scene/patch-nodes';
import { segmentHandleKeys, type PatchEdgeLink, type PatchSegment } from '@/scene/triangle-patch-edge-link';
import { splitLinkOnInsert, type SplitPartner } from '@/scene/triangle-patch-linked-edit';
import { type Camera, type Mesh, Scene, type WebGPURenderer } from 'three/webgpu';
import type { Rgb } from '@/colors/rgb';
import { SCENE_DEFAULTS } from '@/config/scene-defaults';
import { FIXTURE_DISC_LAYER, GROUND_PLANE_SIZE } from '@/constants';
import { CameraController } from './camera-controller';
import { PhysicsRigidTestController } from './physics-rigid-test';
import { WorldPhysicsSessionController } from './world-physics-session';
import { EnvironmentSystem } from './environment-system';
import { createWebGpuRenderer } from '@/render/renderer-setup';
import { ViewportRenderPipeline } from '@/render/viewport-render-pipeline';
import { syncPhysicsBindings } from './physics-sync';
import { RigidPrimitivePhysicsColliders } from './rigid-primitive-physics-colliders';
import { FabricClothSimulationParticipant } from './fabric-cloth-simulation-participant';
import { PhysicsWorld } from '@/physics/physics-world';
import { readFabricClothPlaneSegments } from './fabric-cloth-geometry';
import {
  resolvePhysicsBodyMode,
  type PhysicsBodyMode,
} from '@/scene/physics-rigid-body';
import { isRigidPrimitiveAssetKind } from '@/scene/rigid-primitive-asset';
import { createGroundPlane } from '@/render/ground-plane';
import type { GroundMaterial } from '@/materials/groundMaterial';
import { Skybox } from '@/render/skybox';
import { getBuiltinCameraView } from '@/data/camera-views';
import type {
  AppMode,
  AssetKind,
  BuiltinCameraViewId,
  CameraProjection,
  CameraReadout,
  CameraSettings,
  CameraSlot,
  CameraSlotIndex,
  CameraViewState,
  DeepPartial,
  EnvironmentState,
  GroundSettings,
  ImageResolver,
  LightingSettings,
  SceneApi,
  SceneSessionState,
  SceneApiListener,
  ViewportHelpersState,
} from '@/scene/scene-api';
import type {
  AssetEntity,
  AssetFaceContent,
  AssetFaceId,
  AssetGeometryPart,
  EntityTransform,
  MaterialEntitySlot,
  PatchHandleSelection,
  PatchHandleTarget,
  WallpaperPattern,
  Vec3,
} from '@/scene/entity-types';

import {
  cloneFabricClothParams,
  defaultFabricClothParams,
} from '@/scene/asset-fabric-cloth';
import { canBakeEntity } from '@/scene/bake-registry';
import { bakeFabricClothMeshFromVerletBinding } from './fabric-cloth-bake';
import { getAssetKindDefinition } from '@/scene/asset-kind-registry';
import type {
  BakeFabricClothDraft,
  UserBakedAsset,
  UserBakedAssetResolver,
} from '@/scene/user-baked-asset';
import type { BookMaterialTintPart } from '@/scene/book-material-tints';
import type {
  AssetImageSurfaceId,
  ImageSurfaceSettings,
} from '@/scene/image-surface';
import { resolveBuiltinMaterialPreset } from '@/data/material-presets';
import { cloneAssetMaterials, type MaterialPresetResolver } from '@/scene/material-types';
import { applyEnvironmentSnapshot as applyEnvironmentSnapshotToApi } from '@/scene/environment-snapshot';
import type { CaptureViewportImageOptions } from '@/scene/export-image';
import type { EnvironmentSnapshot } from '@/scene/environment-preset-types';

import {
  clampGravityScale,
  DEFAULT_GRAVITY_SCALE,
  type EditablePhysicsSettings,
  type PhysicsSettings,
} from '@/scene/physics-settings';
import type {
  KindParamFamily,
  KindParamsByFamily,
} from '@/scene/kind-param-families';
import { EntityRegistry } from './entity-registry';
import { AssetSystem } from './asset-system';
import { ProfileRebuildScheduler } from './profile-rebuild-scheduler';
import { ImageTextureLoader } from './image-texture-loader';
import { GizmoController } from './gizmo-controller';
import { GizmoInteractionController, type SelectionGroupState } from './gizmo-interaction-controller';
import {
  TrianglePatchGizmoController,
  type PatchPointGroupState,
} from './triangle-patch-gizmo-controller';
import { insertPatchPoint } from '@/scene/triangle-patch-point-edit';
import {
  TrianglePatchAddPointTool,
  type PatchEdgeSelection,
  type ViewportPointer,
} from './triangle-patch-add-point-tool';
import { isPatchAssetKind, locatePatchEdgeSegment, type PatchParams } from '@/scene/asset-triangle-patch';
import { recenterPatch } from '@/scene/triangle-patch-recenter';
import { SelectionController } from './selection-controller';
import { SelectionHighlight } from './selection-highlight';
import { ViewportInputController } from './viewport-input-controller';
import { isStudioLightId } from '@/scene/light-ids';
import { LightingSystem } from './lighting/lighting-system';
import { ViewportInvalidation } from './viewport-invalidation';
import { captureViewportImageFromEngine } from './mockup-engine-capture';
import { EXPORT_SIZE_MAX } from '@/scene/export-size';
import { ViewportHelpersSystem } from './viewport-helpers/viewport-helpers-system';

const GROUND_PHYSICS_ID = 'ground';

export class MockupEngine implements SceneApi {
  private readonly resizeObserver: ResizeObserver;
  private readonly patchGizmo: TrianglePatchGizmoController;
  private readonly patchAddPoint: TrianglePatchAddPointTool;
  private readonly viewportInvalidation: ViewportInvalidation;
  private readonly listeners = new Set<SceneApiListener>();

  private appMode: AppMode = 'select';
  private bakeSwaps: { sourceId: string; bakedId: string }[] = [];
  private readonly clothGrab: ClothGrabController;
  private cameraSlots: [CameraSlot, CameraSlot, CameraSlot] = [null, null, null];
  private disposed = false;
  private lastTime = performance.now();
  private gravityScale = DEFAULT_GRAVITY_SCALE;
  private readonly gizmoInteraction: GizmoInteractionController;
  private readonly history: SceneHistoryController;
  private readonly nodeSync: PatchNodeSync;
  private readonly detachHistoryInput: () => void;
  private readonly profileRebuild: ProfileRebuildScheduler;

  private constructor(
    private readonly container: HTMLElement,
    private readonly renderer: WebGPURenderer,
    private readonly cameras: CameraController,
    private readonly scene: Scene,
    private readonly skybox: Skybox,
    private readonly environment: EnvironmentSystem,
    private readonly lighting: LightingSystem,
    private readonly physics: PhysicsWorld,
    private readonly rigidPrimitivePhysics: RigidPrimitivePhysicsColliders,
    private readonly fabricClothSimulation: FabricClothSimulationParticipant,
    private readonly rigidTest: PhysicsRigidTestController,
    private readonly worldPhysics: WorldPhysicsSessionController,
    private readonly ground: Mesh,
    private readonly groundMaterial: GroundMaterial,
    private readonly registry: EntityRegistry,
    private readonly textureLoader: ImageTextureLoader,
    private readonly assets: AssetSystem,
    private readonly gizmo: GizmoController,
    private readonly selection: SelectionController,
    private readonly selectionHighlight: SelectionHighlight,
    private readonly viewportInput: ViewportInputController,
    private readonly viewportPipeline: ViewportRenderPipeline,
    private readonly viewportHelpers: ViewportHelpersSystem,
  ) {
    this.patchGizmo = new TrianglePatchGizmoController(scene, registry);
    this.patchGizmo.setCameraProvider(() => this.cameras.camera);
    this.patchAddPoint = new TrianglePatchAddPointTool(scene, registry);
    this.viewportInvalidation = new ViewportInvalidation(renderer, (time) => { this.onFrame(time); },
    );
    this.assets.setViewportInvalidation(this.viewportInvalidation);
    this.assets.setRigidPrimitivePhysicsColliders(this.rigidPrimitivePhysics);
    this.assets.setFabricClothSimulationParticipant(this.fabricClothSimulation);
    this.environment.setViewportInvalidation(this.viewportInvalidation);

    this.patchGizmo.setPatchChangeListener((entityId) => {
      if (!this.gizmo.isDragging() && !this.patchGizmo.isLengthDragging()) {this.recenterPatchPivot(entityId);}
      void this.assets.rebuildEntity(entityId);
      if (this.patchAddPoint.getEntityId() === entityId) {this.patchAddPoint.syncEdgeLines();}
      this.patchAddPoint.syncSelectedLine();
      this.invalidateViewport();
      this.emit();
    });

    this.gizmoInteraction = new GizmoInteractionController({
      gizmo,
      cameras,
      registry,
      lighting,
      patchGizmo: this.patchGizmo,
      assets,
      worldPhysics,
      fabricClothSimulation,
      viewportInvalidation: this.viewportInvalidation,
      getMode: () => this.appMode,
      settleCloth: () => { this.clothGrab.run(); },
      isPatchAddPointActive: () => this.patchAddPoint.isActive(),
      emit: () => { this.emit(); },
      syncFixedRigidPose: (entityId) => { this.syncRigidPrimitivePoseFromRuntimeIfFixed(entityId); },
      applyAssetMutation: (mutation, options) => { this.applyAssetMutation(mutation, options); },
      onPatchPointDragEnd: (entityId) => { this.recenterPatchPivotAndRebuild(entityId); },
      duplicateForAltDrag: (entityIds) => { this.duplicateInPlaceForDrag(entityIds); },
    });

    markEditorHelper(gizmo.getHelper());
    scene.add(gizmo.getHelper());
    this.gizmoInteraction.refresh();

    this.history = new SceneHistoryController({
      getEntities: () => this.registry.getEntities(),
      restoreEntities: (entities) => this.restoreEntities(entities),
      focusEntity: (entityId) => { this.handleSelect(entityId); },
      isRecordingSuspended: () =>
        this.worldPhysics.getPhase() !== 'idle' ||
        this.rigidTest.getPhase() !== 'idle' ||
        this.physics.needsSimulationStep(),
      onStateChanged: () => { this.notifySceneApiListeners(); },
      getPatchNodes: () => this.registry.getPatchNodes(),
      restorePatchNodes: (nodes) => { this.registry.setPatchNodes(nodes); },
    });
    this.detachHistoryInput = attachHistoryInputTracking(this.history);
    this.profileRebuild = new ProfileRebuildScheduler({
      getEntities: () => this.registry.getEntities(),
      rebuildEntity: (entityId) => this.assets.rebuildEntity(entityId),
    });
    this.nodeSync = new PatchNodeSync({
      getEntities: () => this.registry.getEntities(),
      getPatchNodes: () => this.registry.getPatchNodes(),
      setPatchNodes: (nodes) => { this.registry.setPatchNodes(nodes); },
      isRestoring: () => this.history.isRestoring(),
      writePatchPoints: (entityId, points) => { this.setKindParams('patch', entityId, { points }); },
    });
    registry.subscribeEntities(() => { this.nodeSync.onEntitiesChanged(); });
    registry.subscribeEntities(() => {
      if (this.patchAddPoint.getSelectedSegment()) {this.patchAddPoint.syncSelectedLine();}
    });
    registry.subscribeEntities(() => { this.history.onEntitiesChanged(); });
    registry.subscribeEntities(() => { this.notifySceneApiListeners(); });
    registry.subscribeSelection(() => { this.notifySceneApiListeners(); });
    lighting.subscribeSelection(() => { this.notifySceneApiListeners(); });
    this.cameras.setChangeListener(() => { this.emit(); });
    this.cameras.setViewportActivityListener(() => {
      this.invalidateViewport();
    });

    this.cameras.attach(renderer.domElement);

    this.clothGrab = new ClothGrabController({
      domElement: renderer.domElement,
      scene,
      getCamera: () => cameras.camera,
      participant: fabricClothSimulation,
      isActive: () => this.appMode === 'grab' && worldPhysics.getPhase() === 'paused',
      isFrozen: () => worldPhysics.getPhase() === 'paused',
      invalidate: () => { this.invalidateViewport(); },
      onStrokeEnd: () => { this.emit(); },
    });
    this.resizeObserver = new ResizeObserver(() => { this.handleResize(); });
    this.resizeObserver.observe(container);
    this.handleResize();
  }

  static async create(container: HTMLElement): Promise<MockupEngine> {
    if (!navigator.gpu) {
      throw new Error('WebGPU is required.');
    }

    const physics = await PhysicsWorld.create();
    physics.createStaticGround(GROUND_PHYSICS_ID, GROUND_PLANE_SIZE / 2);

    const cameras = new CameraController();
    cameras.resetToNormal(SCENE_DEFAULTS.camera.normalView);

    const renderer = await createWebGpuRenderer(container);
    const viewportPipeline = new ViewportRenderPipeline(renderer);

    const scene = new Scene();
    const { environment } = SCENE_DEFAULTS;

    const groundPlane = createGroundPlane();
    const ground = groundPlane.mesh;
    const groundMaterial = groundPlane.material;
    scene.add(ground);
    if (groundMaterial.isMirrorEnabled()) {
      groundMaterial.getPlanarReflection().updateResolution(renderer);
    }

    const skybox = new Skybox();
    const registry = new EntityRegistry();
    const rigidPrimitivePhysics = new RigidPrimitivePhysicsColliders(physics, registry);
    const textureLoader = new ImageTextureLoader();
    textureLoader.setMaxAnisotropy(renderer.getMaxAnisotropy());
    const assets = new AssetSystem(scene, registry, textureLoader);
    const fabricClothSimulation = new FabricClothSimulationParticipant(registry, scene);
    assets
      .getMaterialResolver()
      .setPresetResolver((materialId) => resolveBuiltinMaterialPreset(materialId));

    const environmentSystem = new EnvironmentSystem(
      scene,
      renderer,
      skybox,
      ground,
      groundMaterial,
      environment,
      SCENE_DEFAULTS.ground,
    );
    environmentSystem.setMaterialResolver(assets.getMaterialResolver());
    environmentSystem.applyGround(SCENE_DEFAULTS.ground);

    const rigidTest = new PhysicsRigidTestController(
      scene,
      physics,
      cameras,
      assets.getMaterialResolver(),
    );

    const worldPhysics = new WorldPhysicsSessionController({
      registry,
      rigidPrimitivePhysics,
      dynamicParticipants: [rigidPrimitivePhysics, fabricClothSimulation],
    });

    const lightingSystem = new LightingSystem(scene, registry, SCENE_DEFAULTS.lighting);
    lightingSystem.setPlanarReflection(groundMaterial.getPlanarReflection());
    cameras.camera.layers.enable(FIXTURE_DISC_LAYER);

    const viewportHelpersSystem = new ViewportHelpersSystem(scene);
    viewportHelpersSystem.apply(SCENE_DEFAULTS.viewportHelpers);
    lightingSystem.setLightHandlesVisible(SCENE_DEFAULTS.viewportHelpers.lightHandles);

    const gizmo = new GizmoController(cameras.camera, renderer.domElement);
    const selection = new SelectionController(renderer.domElement, registry);
    const selectionHighlight = new SelectionHighlight(registry, lightingSystem);

    const viewportInput = new ViewportInputController(renderer.domElement, cameras, selection, gizmo);
    const engine = new MockupEngine(
      container,
      renderer,
      cameras,
      scene,
      skybox,
      environmentSystem,
      lightingSystem,
      physics,
      rigidPrimitivePhysics,
      fabricClothSimulation,
      rigidTest,
      worldPhysics,
      ground,
      groundMaterial,
      registry,
      textureLoader,
      assets,
      gizmo,
      selection,
      selectionHighlight,
      viewportInput,
      viewportPipeline,
      viewportHelpersSystem,
    );

    viewportInput.setGrabController(engine.clothGrab);
    viewportInput.setPinController(new ClothPinController({
      domElement: renderer.domElement,
      getCamera: () => cameras.camera,
      getPins: () => fabricClothSimulation.getPinPickables(),
      applyPinDrag: (entityId, cornerIndex, pin) => {
        fabricClothSimulation.applyPinDrag(entityId, cornerIndex, pin);
        if (worldPhysics.getPhase() === 'paused') {
          fabricClothSimulation.followPins(entityId);
          engine.clothGrab.run();
        }
        engine.invalidateViewport();
      },
      selectPin: (entityId, cornerIndex) => {
        engine.handleSelect(entityId);
        engine.setFabricClothActivePinCorner(entityId, cornerIndex);
      },
      setDragging: (dragging) => {
        engine.viewportInvalidation.setContinuous(dragging);
        if (!dragging) {engine.emit();}
      },
    }));
    selection.setCameraProvider(() => cameras.camera);
    selection.setLightPickablesProvider(() => lightingSystem.getPickables());
    selection.setPatchPickablesProvider(
      () => engine.patchGizmo.getPickables(),
      (handleMesh) => {
        const target = engine.patchGizmo.selectHandleByMesh(handleMesh as Mesh);
        if (target) {
          engine.gizmoInteraction.refresh();
          engine.emit();
          return true;
        }
        return false;
      },
    );
    selection.setPatchLengthDragHandlers({
      begin: (ray) => engine.patchGizmo.beginLengthDrag(ray),
      update: (ray) => { engine.patchGizmo.updateLengthDrag(ray); },
      end: () => {
        const entityId = engine.patchGizmo.getActiveEntityId();
        engine.patchGizmo.endLengthDrag();
        if (entityId) {engine.recenterPatchPivotAndRebuild(entityId);}
      },
    });
    selection.setPatchAddPointHandlers({
      isActive: () => engine.patchAddPoint.isActive(),
      hover: (pointer, camera) => {
        if (engine.patchAddPoint.hoverAt(pointer, camera)) {engine.invalidateViewport();}
      },
      commit: (pointer, camera) => { engine.commitPatchAddPoint(pointer, camera); },
      cancel: () => { engine.setPatchAddPointMode(null); },
    });
    selection.setSelectHandler((entityId) => { engine.handleSelect(entityId); });
    selection.setToggleHandler((entityId) => { engine.toggleEntitySelection(entityId); });
    selection.setSelectAllHandler(() => { engine.selectAllEntities(); });
    selection.setDeleteHandler(() => {
      for (const entityId of [...registry.getSelectedEntityIds()]) {
        engine.removeEntity(entityId);
      }
    });

    // Default portfolio scene: picture, print (A5), smartphone, tablet, monitor.
    engine.assets.seedDefaultScene();
    engine.history.flush();
    engine.invalidateViewport();

    return engine;
  }

  subscribe(listener: SceneApiListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setImageResolver(resolver: ImageResolver | null): void {
    this.assets.setImageResolver(resolver);
    if (resolver && this.registry.getEntities().length > 0) {
      this.assets.rebuildAllEntities();
      this.emit();
    }
  }

  setMaterialPresetResolver(resolver: MaterialPresetResolver | null): void {
    this.assets.getMaterialResolver().setPresetResolver(resolver);
    this.environment.reapplyGroundSurface();
    if (resolver && this.registry.getEntities().length > 0) {
      this.assets.rebuildAllEntities();
      this.emit();
    }
  }

  applyMaterialValues(materialId: string): void {
    this.assets.applyMaterialValues(materialId);
    this.environment.refreshGroundMaterialIfMatches(materialId);
    this.emit();
  }

  invalidateMaterial(materialId: string): void {
    this.assets.invalidateMaterial(materialId);
    this.environment.refreshGroundMaterialIfMatches(materialId);
    this.emit();
  }

  getMode(): AppMode {
    return this.appMode;
  }

  setMode(mode: AppMode): void {
    this.commitVisualState(() => {
      this.appMode = mode;
      if (mode !== 'grab') {this.clothGrab.hideRing();}
      this.gizmoInteraction.refresh();
    });
  }

  addAsset(assetKind: AssetKind): string {
    const entityId = this.assets.addAsset(assetKind);
    this.selectEntity(entityId);
    return entityId;
  }

  setUserBakedAssetResolver(resolver: UserBakedAssetResolver | null): void {
    this.assets.setUserBakedAssetResolver(resolver);
  }

  getBakeTargetId(): string | null {
    return this.fabricClothSimulation.getBakeTargetId(this.registry.getSelectedEntityId());
  }

  getClothGrabRevision(): number {
    return this.fabricClothSimulation.getGrabRevision();
  }

  /**
   * Puts a freshly baked cloth exactly where its source hangs and hides the source,
   * so the picture stays as it was. Reset swaps the two back.
   */
  placeBakedCloth(userAsset: UserBakedAsset, sourceId: string): void {
    const source = this.registry.getRuntime(sourceId);
    const position = this.fabricClothSimulation.getClothBasePosition(sourceId);
    if (!source || !position) {return;}
    const { rotation } = source.entity.transform;
    const bakedId = this.assets.addAssetFromUserBaked(userAsset);
    this.setEntityTransform(bakedId, {
      position: { x: position.x, y: position.y, z: position.z },
      rotation: { ...rotation },
    });
    this.fabricClothSimulation.markBaked(sourceId);
    this.bakeSwaps.push({ sourceId, bakedId });
    this.setEntityVisible(sourceId, false);
    this.handleSelect(null);
    this.invalidateViewport();
  }

  canBakeSelectedEntity(): boolean {
    const entityId = this.getBakeTargetId();
    if (!entityId) {return false;}
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime) {return false;}
    return canBakeEntity(runtime.entity, this.worldPhysics.getPhase(), {
      hasFabricClothSession: this.fabricClothSimulation.hasBinding(entityId),
    });
  }

  buildBakeFabricClothDraft(entityId: string): BakeFabricClothDraft | null {
    const runtime = this.registry.getRuntime(entityId);
    if (
      !runtime ||
      !canBakeEntity(runtime.entity, this.worldPhysics.getPhase(), {
        hasFabricClothSession: this.fabricClothSimulation.hasBinding(entityId),
      })
    ) {
      return null;
    }
    const binding = this.fabricClothSimulation.getBindingForBake(entityId);
    if (!binding) {return null;}
    const clothMesh = binding.clothMesh;

    const definition = getAssetKindDefinition(runtime.entity.assetKind);
    const materials = cloneAssetMaterials(
      runtime.entity.materials ?? definition.getDefaultMaterials(),
    );
    const fabricClothParams = cloneFabricClothParams(
      runtime.entity.fabricClothParams ?? defaultFabricClothParams(),
    );
    const sourceSegments = readFabricClothPlaneSegments(clothMesh);

    return {
      mesh: bakeFabricClothMeshFromVerletBinding(binding),
      sourceSegmentsW: sourceSegments.segmentsW,
      sourceSegmentsH: sourceSegments.segmentsH,
      defaults: {
        screenImageId: runtime.entity.screenImageId,
        materials,
        fabricClothParams,
      },
    };
  }

  addAssetFromUserBaked(
    userAsset: UserBakedAsset,
    spawn?: { x: number; z: number },
  ): string {
    const entityId = this.assets.addAssetFromUserBaked(userAsset, spawn);
    this.selectEntity(entityId);
    this.emit();
    return entityId;
  }

  async restoreSession(session: SceneSessionState): Promise<void> {
    this.patchAddPoint.stop();
    this.patchGizmo.setActiveEntity(null);
    this.handleSelect(null);
    this.registry.setPatchNodes(session.patchNodes);
    await this.restoreEntities(session.entities);
    this.cameraSlots = session.cameraSlots.map((slot) =>
      slot ? { ...slot, position: { ...slot.position }, target: { ...slot.target } } : null,
    ) as [CameraSlot, CameraSlot, CameraSlot];
    this.cameras.applyViewState(session.cameraView);
    this.setPhysicsSettings({ gravityScale: session.gravityScale });
    this.history.resetBaseline();
    this.gizmoInteraction.refresh();
    this.emit();
    this.invalidateViewport();
  }

  /**
   * Replaces every asset with `content`; recorded as one undo step named `label`.
   * `onStart` runs after pending changes are committed, so its store edits join the step.
   */
  async applyArrangement(
    content: ArrangementContent,
    label: string,
    onStart?: () => void,
  ): Promise<void> {
    this.history.flush();
    onStart?.();
    this.patchAddPoint.stop();
    this.patchGizmo.setActiveEntity(null);
    this.handleSelect(null);
    if (content.kind === 'spawn') {
      this.assets.replaceWithSpawns(content.assets);
    } else {
      await this.assets.replaceWithEntities(content.entities, content.patchNodes ?? []);
    }
    this.history.commitStep(label);
    this.patchGizmo.syncHelpersFromEntity();
    this.gizmoInteraction.refresh();
    this.emit();
    this.invalidateViewport();
  }

  /** Deep copies of the given entities (clipboard snapshot), in selection order. */
  getEntitySnapshots(entityIds: readonly string[]): AssetEntity[] {
    return entityIds
      .map((id) => this.registry.getRuntime(id)?.entity)
      .filter((entity): entity is AssetEntity => entity !== undefined)
      .map((entity) => structuredClone(entity));
  }

  /** Inserts copies of `snapshots` shifted by `offset` as one undo step and selects them. */
  insertEntityCopies(snapshots: readonly AssetEntity[], offset: Vec3, label: string): string[] {
    if (snapshots.length === 0) {return [];}
    this.history.flush();
    this.patchAddPoint.stop();
    const copies = copyEntities(snapshots, this.entityNames(), offset);
    void this.assets.insertEntities(copies).then(() => { this.invalidateViewport(); });
    this.patchGizmo.setActiveEntity(null);
    this.registry.setSelectedEntityIds(copies.map((entity) => entity.id));
    this.history.commitStep(label);
    this.gizmoInteraction.refresh();
    this.emit();
    this.invalidateViewport();
    return copies.map((entity) => entity.id);
  }

  /** Removes several entities as one undo step named `label`. */
  removeEntities(entityIds: readonly string[], label: string): void {
    if (entityIds.length === 0) {return;}
    this.history.flush();
    for (const entityId of entityIds) {this.removeEntity(entityId);}
    this.history.commitStep(label);
  }

  /**
   * Alt-drag in move mode: duplicates the dragged entities in place and selects the copies,
   * so the running drag moves the copies while the originals stay untouched. The copies carry
   * no patch welds. The duplicate and the move are recorded as one undo step with the drag.
   */
  private duplicateInPlaceForDrag(entityIds: readonly string[]): void {
    const originals = this.getEntitySnapshots(entityIds);
    if (originals.length === 0) {return;}
    const copies = copyEntities(originals, this.entityNames());
    // Registers entities and scene roots synchronously; geometry builds asynchronously.
    void this.assets.insertEntities(copies).then(() => { this.invalidateViewport(); });
    this.patchGizmo.setActiveEntity(null);
    this.registry.setSelectedEntityIds(copies.map((entity) => entity.id));
    this.gizmoInteraction.refresh();
    this.emit();
  }

  private entityNames(): string[] {
    return this.registry.getEntities().map((entity) => entity.name);
  }

  removeEntity(entityId: string): void {
    if (this.patchAddPoint.getEntityId() === entityId) {this.patchAddPoint.stop();}
    if (this.patchGizmo.getActiveEntityId() === entityId) {this.patchGizmo.setActiveEntity(null);}
    this.assets.removeAsset(entityId);
    this.gizmoInteraction.refresh();
    this.emit();
  }

  selectEntity(entityId: string | null): void {
    this.handleSelect(entityId);
  }

  /** Shift-click: adds or removes an asset from the multi-selection (lights select alone). */
  toggleEntitySelection(entityId: string): void {
    if (isStudioLightId(entityId) || this.lighting.getSelectedLightId()) {
      this.handleSelect(entityId);
      return;
    }
    this.commitVisualState(() => {
      this.registry.toggleSelectedEntityId(entityId);
      const active = this.registry.getSelectedEntityId();
      this.patchGizmo.setActiveEntity(active);
      if (this.patchAddPoint.isActive() && this.patchAddPoint.getEntityId() !== active) {
        this.patchAddPoint.stop();
      }
      this.gizmoInteraction.refresh();
    });
  }

  getSelectionGroupState(): SelectionGroupState | null {
    return this.gizmoInteraction.getGroupState();
  }

  setSelectionGroupCenter(center: { x: number; y: number; z: number }): void {
    this.gizmoInteraction.setGroupCenter(center);
  }

  setSelectionGroupRotation(rotation: { x: number; y: number; z: number }): void {
    this.gizmoInteraction.setGroupRotation(rotation);
  }

  setSelectionGroupScale(scale: number): void {
    this.gizmoInteraction.setGroupScale(scale);
  }

  /** Ctrl/Cmd+A: selects every visible asset. */
  selectAllEntities(): void {
    const ids = this.registry.getEntities().filter((entity) => entity.visible).map((entity) => entity.id);
    this.commitVisualState(() => {
      this.lighting.setSelectedLightId(null);
      this.registry.setSelectedEntityIds(ids);
      const active = this.registry.getSelectedEntityId();
      this.patchGizmo.setActiveEntity(active);
      if (this.patchAddPoint.isActive()) {this.patchAddPoint.stop();}
      this.gizmoInteraction.refresh();
    });
  }

  getSelectedEntityIds(): readonly string[] {
    return this.registry.getSelectedEntityIds();
  }

  getSelectedEntityId(): string | null {
    return this.registry.getSelectedEntityId() ?? this.lighting.getSelectedLightId();
  }

  getEntities(): readonly AssetEntity[] {
    return this.registry.getEntities();
  }

  setEntityTransform(entityId: string, partial: Partial<EntityTransform>): void {
    this.registry.updateTransform(entityId, partial);
    this.syncRigidPrimitivePoseFromRuntimeIfFixed(entityId);
    this.patchGizmo.syncHelpersFromEntity();
    this.invalidateViewport();
    this.notifySceneApiListeners();
  }

  setAssetImage(entityId: string, imageId: string | null): void {
    this.applyAssetMutation(
      () => this.assets.setAssetImage(entityId, imageId),
      { refreshGizmo: true },
    );
  }

  releaseImageTexture(imageId: string): void {
    this.textureLoader.release(imageId);
  }

  setAssetFace(entityId: string, faceId: AssetFaceId, content: AssetFaceContent): void {
    this.applyAssetMutation(() => this.assets.setAssetFace(entityId, faceId, content));
  }

  setAssetDepth(entityId: string, depthM: number): void {
    this.applyAssetMutation(() => this.assets.setAssetDepth(entityId, depthM));
  }

  setAssetSizeScale(entityId: string, sizeScale: number): void {
    this.applyAssetMutation(
      () => this.assets.setAssetSizeScale(entityId, sizeScale),
      { refreshGizmo: true },
    );
  }

  setEntityVisible(entityId: string, visible: boolean): void {
    this.registry.setEntityVisible(entityId, visible);
    this.gizmoInteraction.refresh();
    this.emit();
  }

  setEntityMaterial(
    entityId: string,
    slot: MaterialEntitySlot,
    materialId: string,
  ): void {
    this.applyAssetMutation(() =>
      this.assets.setEntityMaterial(entityId, slot, materialId),
    );
  }

  setEntityMaterialGloss(
    entityId: string,
    slot: MaterialEntitySlot,
    gloss: number,
  ): void {
    this.applyAssetMutation(() =>
      this.assets.setEntityMaterialGloss(entityId, slot, gloss),
    );
  }

  setFaceTint(entityId: string, faceId: AssetFaceId, tint: Rgb): void {
    this.applyAssetMutation(() => this.assets.setFaceTint(entityId, faceId, tint));
  }

  setImageSurface(
    entityId: string,
    faceId: AssetImageSurfaceId,
    partial: Partial<ImageSurfaceSettings>,
  ): void {
    this.applyAssetMutation(() =>
      this.assets.setImageSurface(entityId, faceId, partial),
    );
  }

  setGeometryVisible(
    entityId: string,
    part: AssetGeometryPart,
    visible: boolean,
  ): void {
    this.applyAssetMutation(() =>
      this.assets.setGeometryVisible(entityId, part, visible),
    );
  }

  setKindParams<F extends KindParamFamily>(
    family: F,
    entityId: string,
    partial: Partial<KindParamsByFamily[F]>,
  ): void {
    this.applyAssetMutation(async () => {
      switch (family) {
        case 'print':
          await this.assets.setPrintParams(entityId, partial);
          return;
        case 'fabricCloth':
          await this.setFabricClothParams(entityId, partial);
          return;
        default:
          await this.assets.setKindParams(family, entityId, partial);
          if (family === 'patch') {
            if (this.recenterPatchPivot(entityId)) {await this.assets.rebuildEntity(entityId);}
            this.patchGizmo.syncHelpersFromEntity();
          }
      }
    });
  }

  setPhysicsBodyMode(entityId: string, mode: PhysicsBodyMode): void {
    this.applyAssetMutation(() => {
      this.assets.setPhysicsBodyMode(entityId, mode);
    });
  }

  setPhysicsDensityKgPerM3(entityId: string, densityKgPerM3: number): void {
    this.applyAssetMutation(() => {
      this.assets.setPhysicsDensityKgPerM3(entityId, densityKgPerM3);
    });
  }

  setFabricClothActivePinCorner(entityId: string, cornerIndex: number): void {
    if (this.gizmoInteraction.setFabricClothActivePinCorner(entityId, cornerIndex)) {
      this.emit();
    }
  }

  getFabricClothActivePinCorner(entityId: string): number {
    return this.gizmoInteraction.getFabricClothActivePinCorner(entityId);
  }

  setBookBackCoverImageId(entityId: string, imageId: string | null): void {
    this.applyAssetMutation(() =>
      this.assets.setBookBackCoverImageId(entityId, imageId),
    );
  }

  setBookSpineImageId(entityId: string, imageId: string | null): void {
    this.applyAssetMutation(() => this.assets.setBookSpineImageId(entityId, imageId));
  }

  setBookMaterialTint(
    entityId: string,
    part: BookMaterialTintPart,
    tint: Rgb,
  ): void {
    this.applyAssetMutation(() =>
      this.assets.setBookMaterialTint(entityId, part, tint),
    );
  }

  selectPatchHandle(entityId: string, pointId: string, targetKey: PatchHandleTarget): void {
    this.patchGizmo.setActiveEntity(entityId);
    this.patchGizmo.selectTarget({ entityId, pointId, targetKey });
    this.gizmoInteraction.refresh();
    this.emit();
    this.invalidateViewport();
  }

  togglePatchPointSelection(entityId: string, pointId: string): void {
    this.patchGizmo.setActiveEntity(entityId);
    this.patchGizmo.togglePointSelection(pointId);
    this.gizmoInteraction.refresh();
    this.emit();
    this.invalidateViewport();
  }

  getPatchPointGroupState(): PatchPointGroupState | null {
    return this.patchGizmo.getGroupState();
  }

  setPatchPointGroupCenter(center: { x: number; y: number; z: number }): void {
    this.applyPatchPointGroupEdit(() => { this.patchGizmo.setGroupCenter(center); });
  }

  setPatchPointGroupRotation(rotation: { x: number; y: number; z: number }): void {
    this.applyPatchPointGroupEdit(() => { this.patchGizmo.setGroupRotation(rotation); });
  }

  setPatchPointGroupScale(scale: number): void {
    this.applyPatchPointGroupEdit(() => { this.patchGizmo.setGroupScale(scale); });
  }

  private applyPatchPointGroupEdit(edit: () => void): void {
    edit();
    const entityId = this.patchGizmo.getActiveEntityId();
    if (entityId) {this.recenterPatchPivotAndRebuild(entityId);}
    this.gizmoInteraction.refresh();
    this.emit();
    this.invalidateViewport();
  }

  /** Starts the add-point mode for a patch, or stops it with null. */
  setPatchEdgePickMode(entityId: string | null): void {
    if (entityId) {
      this.patchGizmo.selectTarget(null);
      this.patchAddPoint.start(entityId, 'pick-edge');
    } else {
      this.patchAddPoint.stop();
    }
    this.gizmoInteraction.refresh();
    this.emit();
  }

  getPatchEdgePickEntityId(): string | null {
    return this.patchAddPoint.getPurpose() === 'pick-edge' ? this.patchAddPoint.getEntityId() : null;
  }

  selectPatchEdge(selection: PatchEdgeSelection | null): void {
    this.patchAddPoint.setSelectedSegment(selection);
    this.invalidateViewport();
    this.emit();
  }

  getPatchEdgeSelection(): PatchEdgeSelection | null {
    const selection = this.patchAddPoint.getSelectedSegment();
    return selection ? { ...selection } : null;
  }

  setPatchAddPointMode(entityId: string | null): void {
    if (entityId) {
      this.patchGizmo.selectTarget(null);
      this.patchAddPoint.start(entityId);
    } else {
      this.patchAddPoint.stop();
    }
    this.gizmoInteraction.refresh();
    this.emit();
  }

  joinPatchEdges(aEntityId: string, aSegment: PatchSegment, bEntityId: string, bSegment: PatchSegment): void {
    const a = this.registry.getRuntime(aEntityId)?.entity;
    const b = this.registry.getRuntime(bEntityId)?.entity;
    if (!a || !b) {return;}
    const taken: string[] = [];
    const joined = joinSharedEdge(
      { entity: a, segment: aSegment },
      { entity: b, segment: bSegment },
      () => crypto.randomUUID(),
      () => {
        const name = nextSharedNodeName(this.registry.getPatchNodes(), taken);
        taken.push(name);
        return name;
      },
      this.registry.getPatchNodes(),
    );
    if (!joined) {return;}
    this.registry.setPatchNodes(joined.nodes);
    this.setKindParams('patch', aEntityId, { points: joined.aParams.points, edgeLinks: joined.aParams.edgeLinks });
    this.setKindParams('patch', bEntityId, { points: joined.bParams.points, edgeLinks: joined.bParams.edgeLinks });
  }

  setPatchSmoothSeam(entityId: string, link: PatchEdgeLink): void {
    const owner = this.registry.getRuntime(entityId)?.entity;
    const partner = this.registry.getRuntime(link.partnerEntityId)?.entity;
    if (!owner || !partner) {return;}
    this.registry.setPatchNodes(setSmoothSeam(this.registry.getPatchNodes(), owner, link, partner));
  }

  getPatchNodes(): readonly PatchNode[] {
    return this.registry.getPatchNodes();
  }

  setPatchNodeSlot(nodeId: string, slot: string, worldOffset: Vec3, free: boolean): void {
    this.registry.setPatchNodes(this.registry.getPatchNodes().map((n) => (n.id === nodeId ? setNodeSlot(n, slot, worldOffset, free) : n)));
  }

  alignPatchNode(nodeId: string): void {
    this.registry.setPatchNodes(this.registry.getPatchNodes().map((n) => (n.id === nodeId ? alignNodeOpposite(n) : n)));
  }

  undo(): void {
    void this.history.undo();
  }

  redo(): void {
    void this.history.redo();
  }

  getHistoryState(): SceneHistoryState {
    return this.history.getState();
  }

  setHistorySettingsAdapter(adapter: HistorySettingsAdapter | null): void {
    this.history.setSettingsAdapter(adapter);
  }

  noteHistorySettingsChanged(): void {
    this.history.onEntitiesChanged();
  }

  /** Undo/redo restore: ends patch tools whose entity vanished, then rebuilds. */
  private async restoreEntities(entities: readonly AssetEntity[]): Promise<void> {
    const ids = new Set(entities.map((entity) => entity.id));
    const addPointId = this.patchAddPoint.getEntityId();
    if (addPointId && !ids.has(addPointId)) {this.patchAddPoint.stop();}
    const patchId = this.patchGizmo.getActiveEntityId();
    if (patchId && !ids.has(patchId)) {this.patchGizmo.setActiveEntity(null);}
    await this.assets.restoreEntities(entities);
    this.patchGizmo.syncHelpersFromEntity();
    this.gizmoInteraction.refresh();
    this.emit();
  }

  getPatchAddPointEntityId(): string | null {
    return this.patchAddPoint.getPurpose() === 'add-point' ? this.patchAddPoint.getEntityId() : null;
  }

  /** Places a point on the edge under the pointer, selects its anchor and ends the mode. */
  private commitPatchAddPoint(pointer: ViewportPointer, camera: Camera): void {
    const entityId = this.patchAddPoint.getEntityId();
    const params = entityId ? this.registry.getRuntime(entityId)?.entity.patchParams : undefined;
    const hit = this.patchAddPoint.hitAt(pointer, camera);
    if (!entityId || !params || !hit) {return;}

    if (this.patchAddPoint.getPurpose() === 'pick-edge') {
      const { start, end } = locatePatchEdgeSegment(params, hit.edgeIndex, hit.t);
      this.patchAddPoint.stop();
      this.selectPatchEdge({ entityId, startPointId: start.id, endPointId: end.id });
      return;
    }

    const inserted = insertPatchPoint(params, hit.edgeIndex, hit.t);
    this.patchAddPoint.stop();
    const owner = this.registry.getRuntime(entityId)?.entity;
    // A point on a linked edge is created in every partner patch too (links split in two).
    const linked = owner
      ? splitLinkOnInsert(owner, inserted, (id) => this.registry.getRuntime(id)?.entity)
      : null;
    let ownerParams = linked?.ownerParams ?? inserted.params;
    const partners = linked?.partners ?? [];
    // On an edge joined into shared points, the new point is ONE shared point of all patches.
    const startPoint = params.points.find((p) => p.id === inserted.startPointId);
    const endPoint = params.points.find((p) => p.id === inserted.endPointId);
    if (owner && partners.length > 0 && startPoint?.nodeId && endPoint?.nodeId) {
      const node = this.innerNodeFor(owner, ownerParams, partners, inserted.pointId, inserted.endPointId);
      if (node) {
        node.name = nextSharedNodeName(this.registry.getPatchNodes());
        this.registry.setPatchNodes([...this.registry.getPatchNodes(), node]);
        ownerParams = { ...ownerParams, points: resolvePatchPoints(ownerParams.points, entityId, owner.transform, [node]) };
        for (const partner of partners) {
          const entity = this.registry.getRuntime(partner.partnerId)?.entity;
          if (!entity) {continue;}
          partner.partnerParams = {
            ...partner.partnerParams,
            points: resolvePatchPoints(partner.partnerParams.points, entity.id, entity.transform, [node]),
          };
        }
      }
    }
    this.patchGizmo.commitParams(entityId, {
      points: ownerParams.points,
      edgeParams: ownerParams.edgeParams,
      ...(linked ? { edgeLinks: ownerParams.edgeLinks } : {}),
    });
    for (const partner of partners) {
      const { points, edgeParams, edgeLinks } = partner.partnerParams;
      this.setKindParams('patch', partner.partnerId, { points, edgeParams, edgeLinks });
    }
    this.patchGizmo.selectTarget({ entityId, pointId: inserted.pointId, targetKey: 'pos' });
    this.gizmoInteraction.refresh();
    this.emit();
  }

  /** Shared point for a point inserted on a joined edge, from the new points of all patches. */
  private innerNodeFor(
    owner: AssetEntity,
    ownerParams: PatchParams,
    partners: readonly SplitPartner[],
    pointId: string,
    endPointId: string,
  ): PatchNode | null {
    const links = ownerParams.edgeLinks ?? [];
    const p = ownerParams.points.find((x) => x.id === pointId);
    if (!p) {return null;}
    let node: PatchNode | null = null;
    for (const partner of partners) {
      const entity = this.registry.getRuntime(partner.partnerId)?.entity;
      const q = partner.partnerParams.points.find((x) => x.id === partner.pointId);
      // The partner's point paired with our segment end (via the split link to that end).
      const endLink = links.find((l) => l.partnerEntityId === partner.partnerId &&
        ((l.startPointId === pointId && l.endPointId === endPointId) || (l.endPointId === pointId && l.startPointId === endPointId)));
      const qEnd = endLink ? (endLink.endPointId === endPointId ? endLink.partnerEndPointId : endLink.partnerStartPointId) : null;
      if (!entity || !q || !qEnd) {continue;}
      // Same direction when the partner's next handle at q points towards the partner of our end.
      const sameDirection = segmentHandleKeys(partner.partnerParams, q.id, qEnd)?.a === 'handleNext';
      const side = { entityId: entity.id, transform: entity.transform, point: q };
      node = node
        ? addInnerNodeUse(node, side, sameDirection)
        : createInnerNode(crypto.randomUUID(), { entityId: owner.id, transform: owner.transform, point: p }, side, sameDirection, true);
    }
    return node;
  }

  getPatchHandleSelection(): PatchHandleSelection | null {
    const target = this.patchGizmo.getActiveTarget();
    return target ? { ...target } : null;
  }

  setWallpaperPattern(entityId: string, partial: Partial<WallpaperPattern>): void {
    this.applyAssetMutation(() =>
      this.assets.setWallpaperPattern(entityId, partial),
    );
  }

  applyLighting(state: LightingSettings): void {
    this.lighting.apply(state);
    this.invalidateViewport();
  }

  setLighting(partial: DeepPartial<LightingSettings>): void {
    this.lighting.setLighting(partial);
    this.invalidateViewport();
  }

  getLighting(): LightingSettings {
    return this.lighting.getLighting();
  }

  getPhysicsSettings(): PhysicsSettings {
    return {
      gravityScale: this.gravityScale,
      lastFabricClothBakeSummary: null,
      rigidTestPhase: this.rigidTest.getPhase(),
      worldPhysicsPhase: this.worldPhysics.getPhase(),
      worldPhysicsHasSnapshot: this.worldPhysics.hasSnapshot(),
    };
  }

  setPhysicsSettings(partial: Partial<EditablePhysicsSettings>): void {
    if (partial.gravityScale !== undefined) {
      this.gravityScale = clampGravityScale(partial.gravityScale);
    }
    this.physics.setGravityScale(this.gravityScale);
    this.notifySceneApiListeners();
  }

  startPhysicsRigidTest(): void {
    this.rigidTest.start();
    this.emit();
  }

  stopPhysicsRigidTest(): void {
    this.rigidTest.stop();
    this.emit();
  }

  startWorldPhysics(): void {
    this.worldPhysics.start();
    this.emit();
  }

  toggleWorldPhysicsPause(): void {
    this.worldPhysics.togglePause();
    this.emit();
  }

  setClothGrabSettings(settings: ClothGrabSettings): void {
    this.clothGrab.setSettings(settings);
  }

  hasClothGrabEdits(): boolean {
    return this.fabricClothSimulation.hasGrabEdits();
  }

  hasFrozenCloth(): boolean {
    return this.worldPhysics.getPhase() === 'paused' &&
      this.fabricClothSimulation.getGrabbableCloths().length > 0;
  }

  /** Takes back the last hand-shaping stroke; false when there is none. */
  undoClothGrab(): boolean {
    const undone = this.fabricClothSimulation.undoGrab();
    if (undone) {this.invalidateViewport();}
    return undone;
  }

  resetWorldPhysics(): void {
    for (const { sourceId, bakedId } of this.bakeSwaps) {
      this.setEntityVisible(sourceId, true);
      this.setEntityVisible(bakedId, false);
    }
    this.bakeSwaps = [];
    this.worldPhysics.reset();
    this.invalidateViewport();
    this.emit();
  }

  applyEnvironment(state: EnvironmentState): void {
    this.environment.apply(state);
    this.invalidateViewport();
  }

  setEnvironment(partial: Partial<EnvironmentState>): void {
    this.environment.setEnvironment(partial);
    this.invalidateViewport();
  }

  applyEnvironmentSnapshot(snapshot: EnvironmentSnapshot): void {
    this.commitVisualState(() => {
      applyEnvironmentSnapshotToApi(this, snapshot);
    });
  }

  applyGround(state: GroundSettings): void {
    this.environment.applyGround(state);
    this.invalidateViewport();
  }

  setGround(partial: Partial<GroundSettings>): void {
    this.environment.setGround(partial);
    if (partial.mirrorEnabled === true) {
      this.groundMaterial.getPlanarReflection().updateResolution(this.renderer);
    }
    this.lighting.syncFixtureMirrorReflection();
    this.invalidateViewport();
  }

  applyViewportHelpers(state: ViewportHelpersState): void {
    this.viewportHelpers.apply(state);
    this.lighting.setLightHandlesVisible(state.lightHandles);
    this.invalidateViewport();
  }

  setViewportHelpers(partial: Partial<ViewportHelpersState>): void {
    this.viewportHelpers.setPartial(partial);
    if (partial.lightHandles !== undefined) {
      this.lighting.setLightHandlesVisible(partial.lightHandles);
    }
    this.invalidateViewport();
  }

  getViewportHelpers(): ViewportHelpersState {
    return this.viewportHelpers.getState();
  }

  loadBuiltinView(id: BuiltinCameraViewId): void {
    if (id === 'normal') {
      this.cameras.resetToNormal(SCENE_DEFAULTS.camera.normalView);
      this.emit();
      return;
    }

    const definition = getBuiltinCameraView(id);
    if (!definition) {return;}

    this.cameras.loadBuiltinView(definition);
    this.emit();
  }

  applyCameraFraming(view: ArrangementCameraView): void {
    this.cameras.applyFramingState({ ...view, projection: this.cameras.getViewState().projection });
    this.emit();
  }

  captureSlot(index: CameraSlotIndex): void {
    const slotIndex = index - 1;
    const viewState = this.cameras.getViewState();
    this.cameraSlots[slotIndex] = {
      ...viewState,
      position: { ...viewState.position },
      target: { ...viewState.target },
      name: this.cameraSlots[slotIndex]?.name?.trim() ?? `Slot ${index}`,
    };
    this.emit();
  }

  loadSlot(index: CameraSlotIndex): void {
    const slot = this.cameraSlots[index - 1];
    if (!slot) {return;}

    this.cameras.applyFramingState(slot);
    this.emit();
  }

  clearSlot(index: CameraSlotIndex): void {
    this.cameraSlots[index - 1] = null;
    this.emit();
  }

  renameSlot(index: CameraSlotIndex, name: string): void {
    const slotIndex = index - 1;
    const slot = this.cameraSlots[slotIndex];
    if (!slot) {return;}

    this.cameraSlots[slotIndex] = { ...slot, name };
    this.emit();
  }

  setCameraProjection(projection: CameraProjection): void {
    this.cameras.setProjection(projection);
    this.emit();
  }

  setCameraFov(fov: number): void {
    this.cameras.setFov(fov);
    this.emit();
  }

  setCameraOrthoZoom(zoom: number): void {
    this.cameras.setOrthoZoom(zoom);
    this.emit();
  }

  getCameraSettings(): CameraSettings {
    const viewState = this.cameras.getViewState();
    return {
      projection: viewState.projection,
      fov: viewState.fov,
      orthoZoom: viewState.orthoZoom,
      slots: this.cameraSlots.map((slot) =>
        slot
          ? {
              ...slot,
              position: { ...slot.position },
              target: { ...slot.target },
            }
          : null,
      ) as [CameraSlot, CameraSlot, CameraSlot],
    };
  }

  getCameraViewState(): CameraViewState {
    const viewState = this.cameras.getViewState();
    return {
      ...viewState,
      position: { ...viewState.position },
      target: { ...viewState.target },
    };
  }

  getCameraReadout(): CameraReadout {
    const readout = this.cameras.getReadout();
    return {
      position: { ...readout.position },
      target: { ...readout.target },
      distance: readout.distance,
      azimuthDeg: readout.azimuthDeg,
      elevationDeg: readout.elevationDeg,
    };
  }

  setCameraPosition(partial: Partial<Vec3>): void {
    this.cameras.setPosition(partial);
  }

  setCameraTarget(partial: Partial<Vec3>): void {
    this.cameras.setTarget(partial);
  }

  setCameraDistance(distanceM: number): void {
    this.cameras.setOrbitDistance(distanceM);
  }

  setCameraAzimuthDeg(degrees: number): void {
    this.cameras.setAzimuthDeg(degrees);
  }

  setCameraElevationDeg(degrees: number): void {
    this.cameras.setElevationDeg(degrees);
  }

  resetCameraAzimuth(): void {
    this.cameras.resetAzimuth();
  }

  resetCameraElevation(): void {
    this.cameras.resetElevation();
  }

  async captureViewportImage(options: CaptureViewportImageOptions): Promise<Blob> {
    return captureViewportImageFromEngine(
      {
        renderer: this.renderer,
        cameras: this.cameras,
        gizmo: this.gizmo,
        scene: this.scene,
        environment: this.environment,
        lighting: this.lighting,
        pushExportHidePhysicsTest: () => { this.rigidTest.pushExportHide(); },
        popExportHidePhysicsTest: () => { this.rigidTest.popExportHide(); },
        pushExportShadowQuality: () => { this.lighting.pushExportShadowQuality(); },
        popExportShadowQuality: () => { this.lighting.popExportShadowQuality(); },
        pushExportOutputSize: (width, height) => this.pushExportOutputSize(width, height),
        renderViewportFrame: (overrides) => { this.renderViewportFrame(overrides); },
      },
      options,
    );
  }

  dispose(): void {
    if (this.disposed) {return;}
    this.disposed = true;

    this.detachHistoryInput();
    this.profileRebuild.dispose();
    this.viewportInput.dispose();
    this.clothGrab.dispose();
    this.patchAddPoint.dispose();
    this.selectionHighlight.dispose();
    this.selection.dispose();
    this.gizmoInteraction.dispose();
    this.gizmo.dispose();
    this.assets.dispose();
    this.lighting.dispose();
    this.textureLoader.dispose();
    this.cameras.setChangeListener(null);
    this.cameras.setViewportActivityListener(null);
    this.cameras.detach();
    this.resizeObserver.disconnect();
    this.viewportInvalidation.dispose();
    this.viewportPipeline.dispose();
    void this.renderer.dispose();

    this.rigidTest.dispose();
    this.fabricClothSimulation.dispose();
    this.physics.dispose();
    this.environment.dispose();

    this.ground.geometry.dispose();
    this.groundMaterial.disposeMirror();
    this.groundMaterial.dispose();

    this.renderer.domElement.remove();
  }

  private handleSelect(entityId: string | null): void {
    this.commitVisualState(() => {
      if (entityId && isStudioLightId(entityId)) {
        this.registry.setSelectedEntityId(null);
        this.lighting.setSelectedLightId(entityId);
      } else {
        this.lighting.setSelectedLightId(null);
        this.registry.setSelectedEntityId(entityId);
      }
      this.patchGizmo.setActiveEntity(entityId);
      if (this.patchAddPoint.isActive() && this.patchAddPoint.getEntityId() !== entityId) {
        this.patchAddPoint.stop();
      }
      if (entityId) {
        this.gizmoInteraction.clampFabricClothActivePinForEntity(entityId);
      }
      this.gizmoInteraction.refresh();
    });
  }

  private syncRigidPrimitivePoseFromRuntimeIfFixed(entityId: string): void {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime || !isRigidPrimitiveAssetKind(runtime.entity.assetKind)) {return;}
    if (resolvePhysicsBodyMode(runtime.entity) !== 'fixed') {return;}
    this.rigidPrimitivePhysics.syncPoseFromRuntime(entityId);
  }

  /**
   * Keeps the patch pivot (and so the main gizmo) at the center of its points; the patch
   * stays where it is in the scene. Returns true when the pivot moved.
   */
  private recenterPatchPivot(entityId: string): boolean {
    const entity = this.registry.getRuntime(entityId)?.entity;
    if (!entity?.patchParams || !isPatchAssetKind(entity.assetKind)) {return false;}
    const result = recenterPatch(entity.patchParams, entity.transform);
    if (!result) {return false;}
    this.registry.updateTransform(entityId, { position: result.position });
    this.registry.setKindParams('patch', entityId, { points: result.params.points });
    this.patchGizmo.syncHelpersFromEntity();
    this.gizmoInteraction.refresh();
    return true;
  }

  /** Recenter after a finished point drag (gizmo or length ring). */
  recenterPatchPivotAndRebuild(entityId: string): void {
    if (!this.recenterPatchPivot(entityId)) {return;}
    void this.assets.rebuildEntity(entityId);
    this.invalidateViewport();
    this.emit();
  }

  /** A frozen cloth follows a changed clamp, and the gizmo follows its size. */
  private async setFabricClothParams(
    entityId: string,
    partial: Partial<KindParamsByFamily['fabricCloth']>,
  ): Promise<void> {
    const clamps = (): string => JSON.stringify(
      this.registry.getRuntime(entityId)?.entity.fabricClothParams?.sim.pins
        .map((pin) => [pin.radiusM, pin.rotation]),
    );
    const before = clamps();
    await this.assets.setFabricClothParams(entityId, partial);
    if (clamps() === before) {return;}
    this.gizmoInteraction.refresh();
    if (this.worldPhysics.getPhase() === 'paused') {
      this.fabricClothSimulation.followPins(entityId);
      this.clothGrab.run();
    }
  }

  private applyAssetMutation(
    mutation: () => void | Promise<void>,
    options?: { refreshGizmo?: boolean },
  ): void {
    void (async () => {
      try {
        await mutation();
      } catch (error: unknown) {
        console.error('Asset mutation failed', error);
      }
      if (options?.refreshGizmo) {
        this.gizmoInteraction.refresh();
      }
      this.emit();
    })();
  }

  private notifySceneApiListeners(): void {
    this.listeners.forEach((listener) => { listener(); });
  }

  private invalidateViewport(): void {
    this.viewportInvalidation.invalidate();
  }

  private emit(): void {
    this.invalidateViewport();
    this.notifySceneApiListeners();
  }

  private commitVisualState(update: () => void): void {
    update();
    this.invalidateViewport();
    this.notifySceneApiListeners();
  }

  private onFrame(time: number): void {
    if (this.disposed) {return;}

    const needsPhysics = this.physics.needsSimulationStep();
    const worldSimulating = this.worldPhysics.getPhase() === 'simulating';
    const continuous =
      this.cameras.isInteracting() ||
      this.gizmo.isDragging() ||
      needsPhysics ||
      worldSimulating;
    this.viewportInvalidation.setContinuous(continuous);

    const deltaSeconds = Math.min((time - this.lastTime) / 1000, 0.1);
    this.lastTime = time;

    if (needsPhysics) {
      this.physics.step(deltaSeconds);
      const rigidBindings = this.rigidTest.getActiveBindings();
      if (rigidBindings.length > 0) {
        syncPhysicsBindings(rigidBindings);
      }
    }

    if (worldSimulating) {
      this.worldPhysics.tick(deltaSeconds);
    }

    const camera = this.cameras.camera;
    this.gizmo.updateCamera(camera);
    this.environment.updateFrame(camera);
    this.lighting.updateFrame();
    this.patchGizmo.updateFrame();

    this.renderViewportFrame();

    if (needsPhysics && !continuous) {
      this.invalidateViewport();
    }
  }

  private renderViewportFrame(overrides?: {
    skyEnabled?: boolean;
    transparentBackground?: boolean;
  }): void {
    if (this.gizmo.detachIfOrphaned()) {
      this.gizmoInteraction.refresh();
    }
    const camera = this.cameras.camera;
    this.viewportPipeline.renderFrame({
      skyScene: this.skybox.getScene(),
      mainScene: this.scene,
      camera,
      skyEnabled: overrides?.skyEnabled ?? this.environment.getSkyEnabled(),
      transparentBackground: overrides?.transparentBackground ?? false,
      selectionOutline: overrides === undefined && this.selectionHighlight.hasAssetSelection(),
    });
  }

  /** Resizes the drawing buffer (not the CSS box) to the export size and frames the cameras. */
  private pushExportOutputSize(width: number, height: number): () => void {
    const limit = this.getMaxTextureDimension();
    const scale = Math.min(1, limit / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    const prevPixelRatio = this.renderer.getPixelRatio();

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.viewportPipeline.setSize(w, h);
    this.cameras.beginExportFrame(w / h);
    if (this.groundMaterial.isMirrorEnabled()) {
      this.groundMaterial.getPlanarReflection().updateResolution(this.renderer);
    }

    return () => {
      this.cameras.endExportFrame();
      this.renderer.setPixelRatio(prevPixelRatio);
      this.handleResize();
    };
  }

  private getMaxTextureDimension(): number {
    const backend = this.renderer.backend as { device?: { limits?: { maxTextureDimension2D?: number } } };
    return backend.device?.limits?.maxTextureDimension2D ?? EXPORT_SIZE_MAX;
  }

  private handleResize(): void {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w === 0 || h === 0) {return;}

    this.cameras.handleResize(w, h);
    this.renderer.setSize(w, h);
    this.viewportPipeline.setSize(w, h);
    if (this.groundMaterial.isMirrorEnabled()) {
      this.groundMaterial.getPlanarReflection().updateResolution(this.renderer);
    }
    this.invalidateViewport();
  }
}
