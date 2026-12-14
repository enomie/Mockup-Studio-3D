import { isExtrusionAssetKind } from '@/scene/asset-extrusion';
import {
  Group,
  Mesh,
  MeshStandardNodeMaterial,
  type Material,
  type Object3D,
  type Scene,
} from 'three/webgpu';
import {
  isRotationalPrintAssetKind,
  resolveRotationalPrintSettings,
  ROTATIONAL_PRINT_UNIFORM_FIELDS,
} from '@/scene/rotational-print';
import { updateRotationalPrintMaterial } from './rotational-print-material';
import {
  kindAcceptsParamFamily,
  type KindParamsByFamily,
  type RebuildOnlyKindParamFamily,
} from '@/scene/kind-param-families';
import {
  defaultHandheldParams,
  isHandheldAssetKind,
} from '@/scene/asset-handheld';
import {
  defaultMonitorParams,
  isMonitorAssetKind,
} from '@/scene/asset-monitor';
import {
  defaultFacesForKind,
  isPrintAssetKind,
  type AssetFaceContent,
  type AssetFaceId,
  isPictureAssetKind,
} from '@/scene/asset-faces';
import type {
  AssetEntity,
  AssetGeometryPart,
  AssetImageSurfaceId,
  AssetKind,
  FabricClothParams,
  ImageResolver,
  MaterialEntitySlot,
  PrintDeviceParams,
} from '@/scene/entity-types';
import {
  getAssetKindDefinition,
  getDefaultEntitySliceForKind,
  usesAsyncPackagingRebuild,
} from '@/scene/asset-kind-registry';
import { defaultPrintParams } from '@/scene/asset-print';
import {
  defaultBlockParams,
  isBlockAssetKind,
} from '@/scene/asset-block';
import {
  defaultCylinderParams,
  isCylinderAssetKind,
} from '@/scene/asset-cylinder';
import {
  defaultSphereParams,
  isSphereAssetKind,
} from '@/scene/asset-sphere';
import {
  defaultPatchParamsForKind,
  isPatchAssetKind,
} from '@/scene/asset-triangle-patch';
import { isWheelCarAssetKind } from '@/scene/asset-wheel-car';
import {
  bakesUniformScaleIntoParams,
  isRigidPrimitiveAssetKind,
} from '@/scene/rigid-primitive-asset';
import type {
  PhysicsBodyMode,
} from '@/scene/physics-rigid-body';
import {
  cloneFabricClothParams,
  defaultFabricClothParams,
  defaultFabricClothSimParams,
  FABRIC_CLOTH_REF_WIDTH_M,
  fabricClothFootprintFromSizes,
  isFabricClothAssetKind,
  isFabricClothBakedAssetKind,
  isFabricClothFamilyAssetKind,
  isFabricRuntimeTuningPatch,
} from '@/scene/asset-fabric-cloth';
import {
  fabricClothPhysicsParamsFromMaterialId,
  fabricClothPhysicsParamsFromPresetKey,
} from '@/config/fabric-physics-presets';
import { cloneAssetMaterials } from '@/scene/material-types';
import { entityUsesMaterial } from './entity-material-usage';
import { applyLivePreset, isLiveMaterial } from '@/materials/live-material';
import { migrateMaterialId } from '@/scene/material-ids';
import type {
  UserBakedAsset,
  UserBakedAssetResolver,
} from '@/scene/user-baked-asset';
import { normalizeFabricClothBakedMeshPayload } from '@/engine/fabric-cloth-bake';
import {
  defaultBookParams,
  isBookAssetKind,
} from '@/scene/asset-book';
import type { BookMaterialTintPart } from '@/scene/book-material-tints';
import type { Rgb } from '@/colors/rgb';
import {
  defaultWallParams,
  defaultWallpaperPattern,
  isWallAssetKind,
  migrateWallpaperPattern,
  wallpaperStripHeightM,
  type WallpaperPattern,
} from '@/scene/asset-wall';
import { resolveImageSurfaceSettings, type ImageSurfaceSettings } from '@/scene/image-surface';
import {
  assetGroundCenterY,
  clampSizeScale,
  computeFaceSize,
  defaultDepth,
  footWorldY,
} from '@/scene/asset-sizing';
import { disposeAssetGroup, populateAssetGroup } from './asset-meshes/index';
import type { EntityRegistry } from './entity-registry';
import type { ImageTextureLoader } from './image-texture-loader';
import { MaterialResolver } from './material-resolver';
import { defaultArrangementSpawns } from '@/data/builtin-arrangements';
import type { ArrangementSpawn } from '@/scene/arrangement-types';
import { remapArrangementIds } from '@/scene/arrangement-remap';
import type { PatchNode } from '@/scene/patch-nodes';
import type { ViewportInvalidation } from './viewport-invalidation';
import {
  type AssetRebuildContext,
  rebuildEntity,
  rebuildFacetedAsset,
  syncEntityYForFoot,
} from './asset-system-rebuild';
import type { RigidPrimitivePhysicsColliders } from './rigid-primitive-physics-colliders';
import type { FabricClothSimulationParticipant } from './fabric-cloth-simulation-participant';


export class AssetSystem {
  private readonly scene: Scene;
  private readonly registry: EntityRegistry;
  private readonly textureLoader: ImageTextureLoader;
  private readonly materialResolver = new MaterialResolver();
  private imageResolver: ImageResolver | null = null;
  private viewportInvalidation: ViewportInvalidation | null = null;
  private rigidPrimitivePhysics: RigidPrimitivePhysicsColliders | null = null;
  private fabricClothSimulation: FabricClothSimulationParticipant | null = null;
  private userBakedAssetResolver: UserBakedAssetResolver | null = null;

  constructor(scene: Scene, registry: EntityRegistry, textureLoader: ImageTextureLoader) {
    this.scene = scene;
    this.registry = registry;
    this.textureLoader = textureLoader;
  }

  getMaterialResolver(): MaterialResolver {
    return this.materialResolver;
  }

  setViewportInvalidation(invalidation: ViewportInvalidation | null): void {
    this.viewportInvalidation = invalidation;
  }

  setRigidPrimitivePhysicsColliders(colliders: RigidPrimitivePhysicsColliders | null): void {
    this.rigidPrimitivePhysics = colliders;
  }

  setFabricClothSimulationParticipant(
    participant: FabricClothSimulationParticipant | null,
  ): void {
    this.fabricClothSimulation = participant;
  }

  setUserBakedAssetResolver(resolver: UserBakedAssetResolver | null): void {
    this.userBakedAssetResolver = resolver;
  }

  getImageResolver(): ImageResolver | null {
    return this.imageResolver;
  }

  setImageResolver(resolver: ImageResolver | null): void {
    this.imageResolver = resolver;
    this.textureLoader.setResolver(resolver);
  }

  private get rebuildCtx(): AssetRebuildContext {
    return {
      registry: this.registry,
      textureLoader: this.textureLoader,
      materialResolver: this.materialResolver,
      imageResolver: this.imageResolver,
      viewportInvalidation: this.viewportInvalidation,
      rigidPrimitivePhysics: this.rigidPrimitivePhysics,
      fabricClothSimulation: this.fabricClothSimulation,
      userBakedAssetResolver: this.userBakedAssetResolver,
    };
  }

  addAsset(
    assetKind: AssetKind,
    spawn?: { x: number; z: number },
  ): string {
    const id = crypto.randomUUID();
    const definition = getAssetKindDefinition(assetKind);
    const faces = defaultFacesForKind(assetKind);
    const depth = defaultDepth(assetKind);
    const materials = definition.getDefaultMaterials();
    const kindDefaults = getDefaultEntitySliceForKind(assetKind);
    const handheldParams = isHandheldAssetKind(assetKind)
      ? defaultHandheldParams(assetKind)
      : undefined;
    const monitorParams = isMonitorAssetKind(assetKind)
      ? defaultMonitorParams()
      : undefined;
    const printParams = isPrintAssetKind(assetKind)
      ? defaultPrintParams()
      : undefined;
    const frontImageId =
      faces?.front.mode === 'image' ? faces.front.imageId : null;
    const frontMeta = frontImageId ? this.imageResolver?.(frontImageId) : null;
    const spawnEntity: AssetEntity = {
      id,
      type: 'asset',
      name: '',
      assetKind,
      screenImageId: null,
      sizeScale: 1,
      materials,
      ...kindDefaults,
      params: handheldParams ?? monitorParams,
      printParams,
      visible: true,
      transform: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 } },
    };
    const face = computeFaceSize(
      assetKind,
      frontMeta?.width,
      frontMeta?.height,
      1,
      defaultWallParams(),
      defaultBlockParams(),
      spawnEntity,
    );
    const spawnY = assetGroundCenterY(assetKind, face, 1, spawnEntity);
    const transform = spawn
      ? this.registry.createTransformAt(spawn.x, spawn.z, spawnY)
      : this.registry.createSpawnTransform(spawnY);

    const fabricClothSpawnParams = isFabricClothAssetKind(assetKind)
      ? {
          ...defaultFabricClothParams(
            fabricClothFootprintFromSizes(face.width, face.height),
          ),
          physics: fabricClothPhysicsParamsFromMaterialId(
            materials.fabricClothMaterialId ?? 'material-fabric',
          ),
        }
      : undefined;

    const root = new Group();
    root.userData.entityId = id;

    if (isPrintAssetKind(assetKind) && faces && depth !== undefined) {
      populateAssetGroup(root, assetKind, {
        faces,
        depth,
        faceWidth: face.width,
        faceHeight: face.height,
        faceTextures: {},
        faceImageSizes: {},
        imageWidth: frontMeta?.width,
        imageHeight: frontMeta?.height,
        sizeScale: 1,
        materials,
        printParams,
        materialResolver: this.materialResolver,
      });
    } else if (isHandheldAssetKind(assetKind) && handheldParams) {
      populateAssetGroup(root, assetKind, {
        faceWidth: face.width,
        faceHeight: face.height,
        imageWidth: frontMeta?.width,
        imageHeight: frontMeta?.height,
        sizeScale: 1,
        materials,
        materialResolver: this.materialResolver,
        handheldParams,
        assetKind,
      });
    } else if (isMonitorAssetKind(assetKind) && monitorParams) {
      populateAssetGroup(root, assetKind, {
        faceWidth: face.width,
        faceHeight: face.height,
        imageWidth: frontMeta?.width,
        imageHeight: frontMeta?.height,
        sizeScale: 1,
        materials,
        materialResolver: this.materialResolver,
        monitorParams,
        geometryVisibility: definition.getGeometryVisibilityDefaults(),
      });
    } else if (isWallAssetKind(assetKind)) {
      populateAssetGroup(root, assetKind, {
        sizeScale: 1,
        materials,
        materialResolver: this.materialResolver,
        wallParams: defaultWallParams(),
        wallpaperPattern: defaultWallpaperPattern(),
        assetKind,
      });
    } else if (isBlockAssetKind(assetKind)) {
      populateAssetGroup(root, assetKind, {
        sizeScale: 1,
        materials,
        materialResolver: this.materialResolver,
        blockParams: defaultBlockParams(),
      });
    } else if (isCylinderAssetKind(assetKind)) {
      populateAssetGroup(root, assetKind, {
        sizeScale: 1,
        materials,
        materialResolver: this.materialResolver,
        cylinderParams: defaultCylinderParams(),
      });
    } else if (isSphereAssetKind(assetKind)) {
      populateAssetGroup(root, assetKind, {
        sizeScale: 1,
        materials,
        materialResolver: this.materialResolver,
        sphereParams: defaultSphereParams(),
      });
    } else if (isPatchAssetKind(assetKind)) {
      populateAssetGroup(root, assetKind, {
        sizeScale: 1,
        materials,
        materialResolver: this.materialResolver,
        patchParams:
          kindDefaults.patchParams ?? defaultPatchParamsForKind(assetKind),
      });
    } else if (isWheelCarAssetKind(assetKind) || isExtrusionAssetKind(assetKind)) {
      // Meshes built in rebuildEntity (from the profile).
    } else if (isFabricClothAssetKind(assetKind)) {
      populateAssetGroup(root, assetKind, {
        faceWidth: face.width,
        faceHeight: face.height,
        sizeScale: 1,
        materials,
        materialResolver: this.materialResolver,
        fabricClothParams:
          kindDefaults.fabricClothParams ?? defaultFabricClothParams(),
      });
    } else if (isBookAssetKind(assetKind)) {
      populateAssetGroup(root, assetKind, {
        faceWidth: face.width,
        faceHeight: face.height,
        sizeScale: 1,
        materials,
        materialResolver: this.materialResolver,
        bookParams: kindDefaults.bookParams ?? defaultBookParams(assetKind),
      });
    } else if (usesAsyncPackagingRebuild(assetKind)) {
      // Meshes built asynchronously in rebuildEntity.
    } else {
      populateAssetGroup(root, assetKind, {
        imageWidth: frontMeta?.width,
        imageHeight: frontMeta?.height,
        sizeScale: 1,
        materials,
        materialResolver: this.materialResolver,
      });
    }

    this.scene.add(root);
    this.registry.addEntity(
      id,
      assetKind,
      root,
      transform,
      frontImageId,
      faces,
      depth,
      materials,
      handheldParams ?? monitorParams,
      usesAsyncPackagingRebuild(assetKind) || isExtrusionAssetKind(assetKind)
        ? definition.getGeometryVisibilityDefaults()
        : undefined,
      printParams,
    );
    if (fabricClothSpawnParams) {
      this.registry.setKindParams('fabricCloth', id, fabricClothSpawnParams);
    }
    if (usesAsyncPackagingRebuild(assetKind)) {
      void rebuildEntity(this.rebuildCtx, id);
    } else if (isBookAssetKind(assetKind)) {
      void rebuildEntity(this.rebuildCtx, id);
    } else if (isWheelCarAssetKind(assetKind) || isExtrusionAssetKind(assetKind)) {
      void rebuildEntity(this.rebuildCtx, id);
    } else if (isRigidPrimitiveAssetKind(assetKind)) {
      this.rigidPrimitivePhysics?.reconcileEntity(id);
    }
    return id;
  }

  rebuildEntity(entityId: string): Promise<void> {
    return rebuildEntity(this.rebuildCtx, entityId);
  }

  seedDefaultScene(): void {
    this.spawnArrangement(defaultArrangementSpawns());
  }

  /** Removes every asset, then spawns `spawns` (built-in arrangement). */
  replaceWithSpawns(spawns: readonly ArrangementSpawn[]): void {
    for (const entity of [...this.registry.getEntities()]) {
      this.removeAsset(entity.id);
    }
    this.registry.setPatchNodes([]);
    this.spawnArrangement(spawns);
  }

  /**
   * Replaces every asset with copies of `entities` (user arrangement); entities and shared
   * patch points get fresh ids so loading the same arrangement twice never collides.
   */
  replaceWithEntities(
    entities: readonly AssetEntity[],
    patchNodes: readonly PatchNode[],
  ): Promise<void> {
    const remapped = remapArrangementIds(entities, patchNodes);
    this.registry.setPatchNodes(remapped.patchNodes);
    return this.restoreEntities(remapped.entities);
  }

  private spawnArrangement(spawns: readonly ArrangementSpawn[]): void {
    for (const entry of spawns) {
      const id = this.addAsset(entry.assetKind, entry.position);
      this.applyArrangementSpawnOverrides(id, entry);
    }
    this.registry.reserveSpawnSlots(spawns.length);
  }

  private applyArrangementSpawnOverrides(
    entityId: string,
    entry: ArrangementSpawn,
  ): void {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime) {return;}

    let needsRebuild = false;
    if (entry.blockParams) {
      this.registry.setKindParams('block', entityId, entry.blockParams);
      needsRebuild = true;
    }
    if (entry.sphereParams) {
      this.registry.setKindParams('sphere', entityId, entry.sphereParams);
      needsRebuild = true;
    }
    if (entry.cylinderParams) {
      this.registry.setKindParams('cylinder', entityId, entry.cylinderParams);
      needsRebuild = true;
    }
    if (entry.sizeScale !== undefined) {
      this.registry.setSizeScale(entityId, entry.sizeScale);
      needsRebuild = true;
    }
    if (isFabricClothAssetKind(entry.assetKind)) {
      // Pin anchors follow the final size, not the spawn size.
      const edgeM = FABRIC_CLOTH_REF_WIDTH_M * (entry.sizeScale ?? 1);
      const sim = defaultFabricClothSimParams({ widthM: edgeM, heightM: edgeM });
      entry.pinAnchors?.forEach((anchor, corner) => { sim.pins[corner].position = { ...anchor }; });
      this.registry.setKindParams('fabricCloth', entityId, {
        sim: { ...sim, pinnedCornersCount: entry.pinnedCornersCount ?? 0 },
        ...(entry.fabricPhysicsPreset === undefined
          ? {}
          : { physics: fabricClothPhysicsParamsFromPresetKey(entry.fabricPhysicsPreset) }),
        ...(entry.borderWidthM === undefined
          ? {}
          : { borderEnabled: true, borderWidthM: entry.borderWidthM }),
      });
      needsRebuild = true;
    }
    if (entry.physicsBodyMode) {
      this.registry.setPhysicsBodyMode(entityId, entry.physicsBodyMode);
    }
    if (entry.physicsDensityKgPerM3 !== undefined) {
      this.registry.setPhysicsDensityKgPerM3(entityId, entry.physicsDensityKgPerM3);
    }

    if (entry.positionY !== undefined || entry.rotationDeg !== undefined) {
      const { position, rotation } = runtime.entity.transform;
      const toRad = Math.PI / 180;
      const deg = entry.rotationDeg;
      this.registry.updateTransform(entityId, {
        position: { ...position, y: entry.positionY ?? position.y },
        rotation: deg === undefined
          ? rotation
          : {
              ...rotation,
              x: (deg.x ?? 0) * toRad,
              y: (deg.y ?? 0) * toRad,
              z: (deg.z ?? 0) * toRad,
            },
      });
    }

    if (entry.materialSlot && entry.materialId) {
      this.registry.setEntityMaterialSlot(
        entityId,
        entry.materialSlot,
        entry.materialId,
      );
      needsRebuild = true;
    }

    const reconcilePhysics = (): void => {
      if (isRigidPrimitiveAssetKind(runtime.entity.assetKind)) {
        this.rigidPrimitivePhysics?.reconcileEntity(entityId);
      }
    };
    if (needsRebuild) {
      void rebuildEntity(this.rebuildCtx, entityId).then(reconcilePhysics);
    } else {
      reconcilePhysics();
    }

    if (entry.screenImageId) {
      void this.setAssetImage(entityId, entry.screenImageId);
    }
  }

  async setAssetImage(entityId: string, imageId: string | null): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime) {return;}

    const { assetKind } = runtime.entity;
    const root = runtime.object as Group;

    if (isPrintAssetKind(assetKind) && runtime.entity.faces) {
      const footY = footWorldY(runtime.entity, this.imageResolver);
      this.registry.setAssetFaceContent(entityId, 'front', {
        mode: 'image',
        imageId,
      });

      const updated = this.registry.getRuntime(entityId);
      if (!updated?.entity.faces || updated.entity.depth === undefined) {return;}

      syncEntityYForFoot(this.rebuildCtx, entityId, footY);
      await rebuildFacetedAsset(this.rebuildCtx, root, updated.entity);
      return;
    }

    // The image changes the face height: keep the foot where it was, not the center.
    const footY = footWorldY(runtime.entity, this.imageResolver);
    this.registry.setScreenImageId(entityId, imageId);
    syncEntityYForFoot(this.rebuildCtx, entityId, footY);

    if (isWallAssetKind(assetKind) && imageId) {
      const meta = this.imageResolver?.(imageId);
      if (meta && meta.width > 0 && meta.height > 0) {
        const pattern = migrateWallpaperPattern(runtime.entity.wallpaperPattern);
        this.registry.setWallpaperPattern(entityId, {
          stripHeightM: wallpaperStripHeightM(
            pattern.stripWidthM,
            meta.width,
            meta.height,
          ),
        });
      }
    }

    await rebuildEntity(this.rebuildCtx, entityId);
  }

  async setAssetFace(
    entityId: string,
    faceId: AssetFaceId,
    content: AssetFaceContent,
  ): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (
      !runtime ||
      !isPrintAssetKind(runtime.entity.assetKind) ||
      !runtime.entity.faces ||
      runtime.entity.depth === undefined
    ) {
      return;
    }

    const footY = footWorldY(runtime.entity, this.imageResolver);
    this.registry.setAssetFaceContent(entityId, faceId, content);
    const updated = this.registry.getRuntime(entityId);
    if (!updated?.entity.faces || updated.entity.depth === undefined) {return;}

    syncEntityYForFoot(this.rebuildCtx, entityId, footY);
    await rebuildFacetedAsset(
      this.rebuildCtx,
      runtime.object as Group,
      updated.entity,
    );
  }

  async setAssetDepth(entityId: string, depth: number): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (
      !runtime ||
      !isPrintAssetKind(runtime.entity.assetKind) ||
      !runtime.entity.faces ||
      runtime.entity.depth === undefined
    ) {
      return;
    }

    const footY = footWorldY(runtime.entity, this.imageResolver);
    this.registry.setAssetDepth(entityId, depth);
    const updated = this.registry.getRuntime(entityId);
    if (!updated?.entity.faces || updated.entity.depth === undefined) {return;}

    syncEntityYForFoot(this.rebuildCtx, entityId, footY);
    await rebuildFacetedAsset(
      this.rebuildCtx,
      runtime.object as Group,
      updated.entity,
    );
  }

  async setAssetSizeScale(entityId: string, sizeScale: number): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (
      !runtime ||
      isWallAssetKind(runtime.entity.assetKind) ||
      bakesUniformScaleIntoParams(runtime.entity.assetKind) ||
      isFabricClothBakedAssetKind(runtime.entity.assetKind)
    ) {
      return;
    }

    this.registry.setSizeScale(entityId, clampSizeScale(sizeScale));
    await rebuildEntity(this.rebuildCtx, entityId);
  }

  async applyRigidPrimitiveUniformScale(
    entityId: string,
    factor: number,
  ): Promise<void> {
    if (!this.registry.applyRigidPrimitiveUniformScale(entityId, factor)) {
      return;
    }
    await rebuildEntity(this.rebuildCtx, entityId);
  }

  /**
   * Patches kind params and rebuilds the entity. Print and fabric cloth have
   * extra behavior and use setPrintParams / setFabricClothParams instead.
   */
  async setKindParams<F extends RebuildOnlyKindParamFamily>(
    family: F,
    entityId: string,
    partial: Partial<KindParamsByFamily[F]>,
  ): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime || !kindAcceptsParamFamily(runtime.entity.assetKind, family)) {return;}

    const footY = footWorldY(runtime.entity, this.imageResolver);
    this.registry.setKindParams(family, entityId, partial);
    syncEntityYForFoot(this.rebuildCtx, entityId, footY);
    await rebuildEntity(this.rebuildCtx, entityId);
  }

  async setPrintParams(
    entityId: string,
    partial: Partial<PrintDeviceParams>,
  ): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (
      !runtime ||
      !isPrintAssetKind(runtime.entity.assetKind) ||
      !runtime.entity.faces ||
      runtime.entity.depth === undefined
    ) {
      return;
    }

    const footY = footWorldY(runtime.entity, this.imageResolver);
    this.registry.setKindParams('print', entityId, partial);
    const updated = this.registry.getRuntime(entityId);
    if (!updated?.entity.faces || updated.entity.depth === undefined) {return;}

    syncEntityYForFoot(this.rebuildCtx, entityId, footY);
    await rebuildFacetedAsset(
      this.rebuildCtx,
      runtime.object as Group,
      updated.entity,
    );
  }

  async setWallpaperPattern(
    entityId: string,
    partial: Partial<WallpaperPattern>,
  ): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime || !isWallAssetKind(runtime.entity.assetKind)) {return;}

    this.registry.setWallpaperPattern(entityId, partial);
    await rebuildEntity(this.rebuildCtx, entityId);
  }

  setPhysicsBodyMode(entityId: string, mode: PhysicsBodyMode): void {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime) {return;}

    this.registry.setPhysicsBodyMode(entityId, mode);
    if (isRigidPrimitiveAssetKind(runtime.entity.assetKind)) {
      this.rigidPrimitivePhysics?.reconcileEntity(entityId);
    }
  }

  setPhysicsDensityKgPerM3(entityId: string, densityKgPerM3: number): void {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime) {return;}

    this.registry.setPhysicsDensityKgPerM3(entityId, densityKgPerM3);
    if (isRigidPrimitiveAssetKind(runtime.entity.assetKind)) {
      this.rigidPrimitivePhysics?.reconcileEntity(entityId);
    }
  }

  async setFabricClothParams(
    entityId: string,
    partial: Partial<FabricClothParams>,
  ): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime || !isFabricClothFamilyAssetKind(runtime.entity.assetKind)) {return;}

    const prevCount =
      runtime.entity.fabricClothParams?.sim.pinnedCornersCount ?? 0;
    const runtimeTuning = isFabricRuntimeTuningPatch(partial);

    this.registry.setKindParams('fabricCloth', entityId, partial);
    const nextSim = runtime.entity.fabricClothParams?.sim;
    if (partial.sim !== undefined && nextSim) {
      this.fabricClothSimulation?.onSimPinsChanged(entityId, prevCount, nextSim);
    }
    if (partial.physics !== undefined) {
      this.fabricClothSimulation?.wakeSimulation(entityId);
    }
    if (runtimeTuning) {
      return;
    }
    await rebuildEntity(this.rebuildCtx, entityId);
  }

  addAssetFromUserBaked(userAsset: UserBakedAsset, spawn?: { x: number; z: number }): string {
    const assetKind = userAsset.placementKind;
    const id = crypto.randomUUID();
    const materials = cloneAssetMaterials(userAsset.defaults.materials);
    const fabricClothParams = cloneFabricClothParams(userAsset.defaults.fabricClothParams);
    const normalizedMesh = normalizeFabricClothBakedMeshPayload(userAsset.mesh);
    const footprint = {
      widthM: normalizedMesh.planeWidthM,
      heightM: normalizedMesh.planeHeightM,
    };
    const face = {
      width: footprint.widthM,
      height: footprint.heightM,
    };
    const spawnEntity: AssetEntity = {
      id,
      type: 'asset',
      name: userAsset.name,
      assetKind,
      screenImageId: userAsset.defaults.screenImageId,
      sizeScale: 1,
      visible: true,
      transform: { position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 } },
      bakedClothFootprint: footprint,
    };
    const spawnY = assetGroundCenterY(assetKind, face, 1, spawnEntity);
    const transform = spawn
      ? this.registry.createTransformAt(spawn.x, spawn.z, spawnY)
      : this.registry.createSpawnTransform(spawnY);

    const root = new Group();
    root.userData.entityId = id;

    populateAssetGroup(root, assetKind, {
      faceWidth: face.width,
      faceHeight: face.height,
      materials,
      materialResolver: this.materialResolver,
      fabricClothParams,
      bakedFabricClothMesh: userAsset.mesh,
      imageTexture: null,
    });

    this.scene.add(root);
    this.registry.addEntity(
      id,
      assetKind,
      root,
      transform,
      userAsset.defaults.screenImageId,
      undefined,
      undefined,
      materials,
    );
    this.registry.patchEntityFields(id, {
      userBakedAssetId: userAsset.id,
      bakedClothFootprint: footprint,
      fabricClothParams,
      name: userAsset.name,
    });

    if (userAsset.defaults.screenImageId) {
      void this.setAssetImage(id, userAsset.defaults.screenImageId);
    }

    return id;
  }

  async setBookBackCoverImageId(entityId: string, imageId: string | null): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime || !isBookAssetKind(runtime.entity.assetKind)) {return;}

    this.registry.setBookBackCoverImageId(entityId, imageId);
    await rebuildEntity(this.rebuildCtx, entityId);
  }

  async setBookSpineImageId(entityId: string, imageId: string | null): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime || !isBookAssetKind(runtime.entity.assetKind)) {return;}

    this.registry.setBookSpineImageId(entityId, imageId);
    await rebuildEntity(this.rebuildCtx, entityId);
  }

  async setBookMaterialTint(
    entityId: string,
    part: BookMaterialTintPart,
    tint: Rgb,
  ): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime || !isBookAssetKind(runtime.entity.assetKind)) {return;}

    this.registry.setBookMaterialTint(entityId, part, tint);
    await rebuildEntity(this.rebuildCtx, entityId);
  }

  async setEntityMaterial(
    entityId: string,
    slot: MaterialEntitySlot,
    materialId: string,
  ): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime) {return;}

    this.registry.setEntityMaterialSlot(entityId, slot, materialId);
    await rebuildEntity(this.rebuildCtx, entityId);
  }

  async setEntityMaterialGloss(
    entityId: string,
    slot: MaterialEntitySlot,
    gloss: number,
  ): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime) {return;}

    this.registry.setEntityMaterialGloss(entityId, slot, gloss);
    await rebuildEntity(this.rebuildCtx, entityId);
  }

  async setFaceTint(
    entityId: string,
    faceId: AssetFaceId,
    tint: Rgb,
  ): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime || !isPrintAssetKind(runtime.entity.assetKind)) {return;}

    this.registry.setFaceTint(entityId, faceId, tint);
    await rebuildEntity(this.rebuildCtx, entityId);
  }

  async setGeometryVisible(
    entityId: string,
    part: AssetGeometryPart,
    visible: boolean,
  ): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (
      !runtime ||
      (!isPictureAssetKind(runtime.entity.assetKind) &&
        !isHandheldAssetKind(runtime.entity.assetKind) &&
        !isMonitorAssetKind(runtime.entity.assetKind) &&
        !usesAsyncPackagingRebuild(runtime.entity.assetKind))
    ) {
      return;
    }

    this.registry.setGeometryVisible(entityId, part, visible);
    await rebuildEntity(this.rebuildCtx, entityId);
  }

  /**
   * Value-only edit: writes the preset into live materials; entities that also
   * hold non-live materials (image overlays, rewired nodes) are rebuilt.
   */
  applyMaterialValues(materialId: string): void {
    const preset = this.materialResolver.resolvePreset(migrateMaterialId(materialId));
    if (!preset) {return;}
    applyLivePreset(preset);

    for (const entity of this.registry.getEntities()) {
      if (!entityUsesMaterial(entity, materialId)) {continue;}
      const root = this.registry.getRuntime(entity.id)?.object;
      if (!root || !objectIsFullyLive(root)) {
        void rebuildEntity(this.rebuildCtx, entity.id);
      }
    }
  }

  invalidateMaterial(materialId: string): void {
    this.materialResolver.invalidate(materialId);

    for (const entity of this.registry.getEntities()) {
      if (entityUsesMaterial(entity, materialId)) {
        void rebuildEntity(this.rebuildCtx, entity.id);
      }
    }
  }

  rebuildAllEntities(): void {
    for (const entity of this.registry.getEntities()) {
      void rebuildEntity(this.rebuildCtx, entity.id);
    }
  }

  /**
   * Brings the registry to `target` (undo/redo): removes entities missing from it,
   * re-creates removed ones and rebuilds every entity whose stored object changed.
   * Resolves once all rebuilds are done.
   */
  async restoreEntities(target: readonly AssetEntity[]): Promise<void> {
    const targetIds = new Set(target.map((entity) => entity.id));
    for (const entity of this.registry.getEntities()) {
      if (!targetIds.has(entity.id)) {this.removeAsset(entity.id);}
    }

    const rebuilds: Promise<void>[] = [];
    for (const entity of target) {
      const runtime = this.registry.getRuntime(entity.id);
      if (runtime?.entity === entity) {continue;}
      if (runtime) {
        this.registry.restoreEntity(entity);
      } else {
        const root = new Group();
        this.scene.add(root);
        this.registry.insertRestoredEntity(entity, root);
      }
      rebuilds.push(rebuildEntity(this.rebuildCtx, entity.id).then(() => {
        if (isRigidPrimitiveAssetKind(entity.assetKind)) {
          this.rigidPrimitivePhysics?.reconcileEntity(entity.id);
        }
      }));
    }
    this.registry.reorderEntities(target.map((entity) => entity.id));
    await Promise.all(rebuilds);
  }

  /** Adds ready-made entities (copies) with fresh roots; their geometry builds asynchronously. */
  insertEntities(entities: readonly AssetEntity[]): Promise<void> {
    const rebuilds = entities.map((entity) => {
      const root = new Group();
      this.scene.add(root);
      this.registry.insertRestoredEntity(entity, root);
      return rebuildEntity(this.rebuildCtx, entity.id).then(() => {
        if (isRigidPrimitiveAssetKind(entity.assetKind)) {
          this.rigidPrimitivePhysics?.reconcileEntity(entity.id);
        }
      });
    });
    return Promise.all(rebuilds).then(() => undefined);
  }

  removeAsset(entityId: string): void {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime) {return;}

    this.rigidPrimitivePhysics?.remove(entityId);
    this.fabricClothSimulation?.removeOne(entityId);
    disposeAssetGroup(runtime.object as Group);
    this.scene.remove(runtime.object);
    this.registry.removeEntity(entityId);
  }

  dispose(): void {
    this.viewportInvalidation = null;
    this.rigidPrimitivePhysics?.dispose();
    this.fabricClothSimulation?.dispose();
    for (const runtime of this.registry.getEntities()) {
      const objectRuntime = this.registry.getRuntime(runtime.id);
      if (!objectRuntime) {continue;}
      disposeAssetGroup(objectRuntime.object as Group);
      this.scene.remove(objectRuntime.object);
    }
    this.textureLoader.dispose();
    this.materialResolver.invalidate();
  }

  async setImageSurface(
    entityId: string,
    faceId: AssetImageSurfaceId,
    partial: Partial<ImageSurfaceSettings>,
  ): Promise<void> {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime) {return;}

    this.registry.setImageSurface(entityId, faceId, partial);
    if (this.applyPrintUniformsInPlace(entityId, faceId, partial)) {return;}
    await rebuildEntity(this.rebuildCtx, entityId);
  }

  /** Slider-only changes on a rotational print update shader uniforms instead of rebuilding. */
  private applyPrintUniformsInPlace(
    entityId: string,
    faceId: AssetImageSurfaceId,
    partial: Partial<ImageSurfaceSettings>,
  ): boolean {
    const runtime = this.registry.getRuntime(entityId);
    const assetKind = runtime?.entity.assetKind;
    if (!runtime || !assetKind || !isRotationalPrintAssetKind(assetKind)) {return false;}
    const keys = Object.keys(partial);
    const uniformFields: readonly string[] = ROTATIONAL_PRINT_UNIFORM_FIELDS;
    if (keys.length === 0 || !keys.every((key) => uniformFields.includes(key))) {return false;}

    const settings = resolveRotationalPrintSettings(
      resolveImageSurfaceSettings(runtime.entity.imageSurfaces, faceId, { assetKind }),
      assetKind,
    );
    const materials: Material[] = [];
    runtime.object.traverse((child) => {
      const material = (child as { material?: Material | Material[] }).material;
      if (material) {materials.push(...(Array.isArray(material) ? material : [material]));}
    });
    const updated = materials
      .map((material) => updateRotationalPrintMaterial(material, settings))
      .some(Boolean);
    if (updated) {
      this.viewportInvalidation?.invalidate();
    }
    return updated;
  }
}

/**
 * True when every lit surface material under `root` is a live preset material.
 * Unlit helpers (lines, basic materials) are ignored; lit materials without a
 * live registration (image planes, copied or rewired materials) need a rebuild.
 */
function objectIsFullyLive(root: Object3D): boolean {
  let live = true;
  root.traverse((child) => {
    if (!live || !(child instanceof Mesh)) {return;}
    const materials = (Array.isArray(child.material) ? child.material : [child.material]) as Material[];
    if (
      materials.some(
        (material) => material instanceof MeshStandardNodeMaterial && !isLiveMaterial(material),
      )
    ) {
      live = false;
    }
  });
  return live;
}
