import type { FabricPhysicsPresetKey } from '@/config/fabric-physics-presets';
import type { FabricClothVec3 } from '@/scene/asset-fabric-cloth';
import type { SphereParams } from '@/scene/asset-sphere';
import type { AssetEntity, AssetKind } from '@/scene/entity-types';
import type { PatchNode } from '@/scene/patch-nodes';
import type { MaterialEntitySlot } from '@/scene/material-types';
import type { BlockParams } from '@/scene/asset-block';
import type { CylinderParams } from '@/scene/asset-cylinder';
import type { PhysicsBodyMode } from '@/scene/physics-rigid-body';

type ArrangementSource = 'builtin' | 'user';

/** One asset of a built-in arrangement, spawned with its kind defaults. */
export interface ArrangementSpawn {
  assetKind: AssetKind;
  /** World-space XZ position (Y from spawn rules unless `positionY`). */
  position: { x: number; z: number };
  /** Foot world Y for foot-pivot kinds (`block`, `fabric-cloth`, …). */
  positionY?: number;
  /** Euler rotation in degrees (missing axes stay 0). */
  rotationDeg?: { x?: number; y?: number; z?: number };
  screenImageId?: string;
  /** Uniform size factor on the kind reference size (e.g. `fabric-cloth`). */
  sizeScale?: number;
  /** Corners held at their start position (`fabric-cloth`): 1 = back right, 2 = back edge. */
  pinnedCornersCount?: number;
  /** Enables the inset border with this width in meters (`fabric-cloth`). */
  borderWidthM?: number;
  /** Entity-local pin positions, replacing the corners in pin order (`fabric-cloth`). */
  pinAnchors?: readonly FabricClothVec3[];
  /** Drape behavior; independent of the surface material (`fabric-cloth`). */
  fabricPhysicsPreset?: FabricPhysicsPresetKey;
  /** Overrides for the sphere kind defaults (`sphere`). */
  sphereParams?: Partial<SphereParams>;
  materialSlot?: MaterialEntitySlot;
  materialId?: string;
  /** Overrides for the block kind defaults (`block`). */
  blockParams?: Partial<BlockParams>;
  /** Overrides for the cylinder kind defaults (`cylinder`). */
  cylinderParams?: Partial<CylinderParams>;
  physicsBodyMode?: PhysicsBodyMode;
  physicsDensityKgPerM3?: number;
}

/**
 * Built-ins describe assets as spawn rules; user arrangements store full entity
 * snapshots (ids are replaced with fresh ones on load).
 */
export type ArrangementContent =
  | { kind: 'spawn'; assets: readonly ArrangementSpawn[] }
  | {
      kind: 'entities';
      entities: readonly AssetEntity[];
      /** Shared patch points used by these entities; absent in arrangements saved before they were stored. */
      patchNodes?: readonly PatchNode[];
    };

/** Camera framing a built-in arrangement opens with (the projection stays as the user chose). */
export interface ArrangementCameraView {
  position: { x: number; y: number; z: number };
  target: { x: number; y: number; z: number };
  fov: number;
  orthoZoom: number;
}

export interface ArrangementPreset {
  id: string;
  name: string;
  source: ArrangementSource;
  description?: string;
  createdAt?: string;
  /** Optional camera framing applied on load and by the Default view while this arrangement is active. */
  cameraView?: ArrangementCameraView;
  content: ArrangementContent;
}

export function arrangementAssetCount(content: ArrangementContent): number {
  return content.kind === 'spawn' ? content.assets.length : content.entities.length;
}

/** Entities are immutable snapshots, so the arrays can be shared; only the shell is copied. */
export function cloneArrangementPreset(preset: ArrangementPreset): ArrangementPreset {
  const content: ArrangementContent =
    preset.content.kind === 'spawn'
      ? { kind: 'spawn', assets: [...preset.content.assets] }
      : {
          kind: 'entities',
          entities: [...preset.content.entities],
          patchNodes: [...(preset.content.patchNodes ?? [])],
        };
  return { ...preset, content };
}
