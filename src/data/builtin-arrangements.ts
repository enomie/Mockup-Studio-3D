import {
  cloneArrangementPreset,
  type ArrangementCameraView,
  type ArrangementPreset,
  type ArrangementSpawn,
} from '@/scene/arrangement-types';
import { FABRIC_CLOTH_REF_WIDTH_M } from '@/scene/asset-fabric-cloth';
import { FLOATER_FRAME_DEPTH_M } from '@/scene/asset-floater-picture';
import { defaultWallParams } from '@/scene/asset-wall';
import { wheelCarDimensionsM } from '@/scene/asset-wheel-car';
import { MATERIAL_ALUMINUM_BRUSHED_ID } from '@/scene/material-ids';

export const BUILTIN_ARRANGEMENT_CLOTHING_ID = 'builtin-arrangement-clothing';
export const BUILTIN_ARRANGEMENT_DEVICES_ID = 'builtin-arrangement-devices';
const BUILTIN_ARRANGEMENT_BEVERAGES_ID = 'builtin-arrangement-beverages';
const BUILTIN_ARRANGEMENT_CAR_ID = 'builtin-arrangement-car';
const BUILTIN_ARRANGEMENT_FRAMED_PRINT_ID = 'builtin-arrangement-framed-print';
const BUILTIN_ARRANGEMENT_FRAMED_PRINT_LANDSCAPE_ID = 'builtin-arrangement-framed-print-landscape';

/** Arrangement the app starts with. */
export const BUILTIN_ARRANGEMENT_DEFAULT_ID = BUILTIN_ARRANGEMENT_CLOTHING_ID;

/** Edge length of the square silk scarf in the clothing arrangement. */
const CLOTHING_CLOTH_WIDTH_M = 0.9;

/** Sphere on ground + silk fabric cloth, back right corner pinned, elevated for physics/cloth staging. */
const CLOTHING_ASSETS: readonly ArrangementSpawn[] = [
  { assetKind: 'sphere', position: { x: 0.171, z: -0.173 }, sphereParams: { radiusM: 0.19 } },
  {
    assetKind: 'fabric-cloth',
    position: { x: 0, z: 0 },
    positionY: 0.5,
    sizeScale: CLOTHING_CLOTH_WIDTH_M / FABRIC_CLOTH_REF_WIDTH_M,
    pinnedCornersCount: 1,
    pinAnchors: [{ x: 0.282, y: 0.0006, z: -0.34 }],
    fabricPhysicsPreset: 'silk',
    borderWidthM: 0.003,
    materialSlot: 'fabricClothMaterialId',
    materialId: 'material-silk',
  },
];

/** Desktop monitor in the back, tablet and smartphone in front of it. */
const DEVICES_ASSETS: readonly ArrangementSpawn[] = [
  { assetKind: 'monitor', position: { x: 0, z: -0.15 } },
  { assetKind: 'tablet', position: { x: -0.38, z: 0.12 }, rotationDeg: { y: 15 } },
  { assetKind: 'smartphone', position: { x: 0.36, z: 0.16 }, rotationDeg: { y: -15 } },
];

/** Two beverage cans in front, two wine bottles behind them. */
const BEVERAGES_ASSETS: readonly ArrangementSpawn[] = [
  { assetKind: 'beverage-can', position: { x: -0.1, z: 0.08 } },
  { assetKind: 'beverage-can', position: { x: 0.0, z: 0.12 } },
  { assetKind: 'wine-bottle', position: { x: -0.05, z: -0.06 } },
  { assetKind: 'wine-bottle', position: { x: 0.08, z: -0.02 } },
];

/**
 * Sports car wheel layout (Porsche 911, 992): wheelbase 2450 mm, track front 1589 mm,
 * rear 1557 mm (tire center to tire center). North (−Z) = driving direction;
 * the wheel axle is +X by default, so no rotation is needed.
 */
const CAR_WHEELBASE_M = 2.45;
const CAR_TRACK_FRONT_M = 1.589;
const CAR_TRACK_REAR_M = 1.557;

/** Wheel center height when the tire stands on the ground. */
const CAR_AXLE_HEIGHT_M = wheelCarDimensionsM().outerRadiusM;
const CAR_AXLE_RADIUS_M = 0.03;

/** Static wheel on the ground at an axle end. */
function carWheel(x: number, z: number): ArrangementSpawn {
  return { assetKind: 'wheel-car', position: { x, z }, physicsBodyMode: 'fixed' };
}

/**
 * Static axle cylinder from wheel center to wheel center along world X. The cylinder
 * pivot is its bottom cap; Rot Z +90° turns its +Y axis to −X, so it starts at +track/2.
 */
function carAxle(trackM: number, z: number): ArrangementSpawn {
  return {
    assetKind: 'cylinder',
    position: { x: trackM / 2, z },
    positionY: CAR_AXLE_HEIGHT_M,
    rotationDeg: { z: 90 },
    cylinderParams: { radiusM: CAR_AXLE_RADIUS_M, heightM: trackM },
    materialSlot: 'cylinderMaterialId',
    materialId: MATERIAL_ALUMINUM_BRUSHED_ID,
    physicsBodyMode: 'fixed',
  };
}

const CAR_ASSETS: readonly ArrangementSpawn[] = [
  carWheel(-CAR_TRACK_FRONT_M / 2, -CAR_WHEELBASE_M / 2),
  carWheel(CAR_TRACK_FRONT_M / 2, -CAR_WHEELBASE_M / 2),
  carWheel(-CAR_TRACK_REAR_M / 2, CAR_WHEELBASE_M / 2),
  carWheel(CAR_TRACK_REAR_M / 2, CAR_WHEELBASE_M / 2),
  carAxle(CAR_TRACK_FRONT_M, -CAR_WHEELBASE_M / 2),
  carAxle(CAR_TRACK_REAR_M, CAR_WHEELBASE_M / 2),
  {
    assetKind: 'block',
    position: { x: 0, z: 0 },
    positionY: 0.2613,
    blockParams: { widthM: 0.5, heightM: 0.2, depthM: 2.7, cornerRadiusMm: 5 },
    materialSlot: 'blockMaterialId',
    materialId: MATERIAL_ALUMINUM_BRUSHED_ID,
    physicsBodyMode: 'fixed',
    physicsDensityKgPerM3: 1000,
  },
];

/** Camera framing for both framed-print arrangements: slightly from the left, on the frame center. */
const FRAMED_PRINT_CAMERA_VIEW: ArrangementCameraView = {
  position: { x: -0.258, y: 1.444, z: 0.955 },
  target: { x: 0.051, y: 1.406, z: 0.004 },
  fov: 45,
  orthoZoom: 1,
};

/** Center height of the hung picture above the floor. */
const FRAMED_PRINT_CENTER_HEIGHT_M = 1.5;
/** Built-in image id (`public/images`), portrait 50 × 60 cm print. */
const FRAMED_PRINT_IMAGE_ID = 'kunstdruck-bevor-der-tag-kommt--portrait--2500x3000';
/** Built-in image id (`public/images`), landscape 60 × 50 cm print. */
const FRAMED_PRINT_LANDSCAPE_IMAGE_ID = 'kunstdruck-drei-pferde--landscape--3000x2500';

/** Wall at the origin; the frame hangs on its front face (+Z), back flush with the wall. */
const FRAMED_PRINT_ASSETS: readonly ArrangementSpawn[] = [
  { assetKind: 'wall', position: { x: 0, z: 0 } },
  {
    assetKind: 'picture-floater',
    position: { x: 0, z: defaultWallParams().thicknessM / 2 + FLOATER_FRAME_DEPTH_M },
    positionY: FRAMED_PRINT_CENTER_HEIGHT_M,
    screenImageId: FRAMED_PRINT_IMAGE_ID,
  },
];

const FRAMED_PRINT_LANDSCAPE_ASSETS: readonly ArrangementSpawn[] = FRAMED_PRINT_ASSETS.map(
  (spawn) =>
    spawn.assetKind === 'picture-floater'
      ? { ...spawn, screenImageId: FRAMED_PRINT_LANDSCAPE_IMAGE_ID }
      : spawn,
);

export const ARRANGEMENT_PRESETS: readonly ArrangementPreset[] = [
  {
    id: BUILTIN_ARRANGEMENT_CLOTHING_ID,
    name: 'Clothing',
    source: 'builtin',
    description: 'Sphere with a silk cloth above it, one corner pinned',
    content: { kind: 'spawn', assets: CLOTHING_ASSETS },
  },
  {
    id: BUILTIN_ARRANGEMENT_DEVICES_ID,
    name: 'Devices',
    source: 'builtin',
    description: 'Desktop monitor, tablet and smartphone',
    content: { kind: 'spawn', assets: DEVICES_ASSETS },
  },
  {
    id: BUILTIN_ARRANGEMENT_BEVERAGES_ID,
    name: 'Beverages',
    source: 'builtin',
    description: 'Beverage cans and wine bottles',
    content: { kind: 'spawn', assets: BEVERAGES_ASSETS },
  },
  {
    id: BUILTIN_ARRANGEMENT_CAR_ID,
    name: 'Car',
    source: 'builtin',
    description: 'Four car wheels, two axles and a chassis block, sports car wheelbase and track (north = forward)',
    content: { kind: 'spawn', assets: CAR_ASSETS },
  },
  {
    id: BUILTIN_ARRANGEMENT_FRAMED_PRINT_ID,
    name: 'Framed print',
    source: 'builtin',
    description: 'Wall with a portrait 50 × 60 cm print in a Guggenheim floater frame',
    cameraView: FRAMED_PRINT_CAMERA_VIEW,
    content: { kind: 'spawn', assets: FRAMED_PRINT_ASSETS },
  },
  {
    id: BUILTIN_ARRANGEMENT_FRAMED_PRINT_LANDSCAPE_ID,
    name: 'Framed print landscape',
    source: 'builtin',
    description: 'Wall with a landscape 60 × 50 cm print in a Guggenheim floater frame',
    cameraView: FRAMED_PRINT_CAMERA_VIEW,
    content: { kind: 'spawn', assets: FRAMED_PRINT_LANDSCAPE_ASSETS },
  },
];

export function resolveBuiltinArrangementPreset(id: string): ArrangementPreset | undefined {
  const preset = ARRANGEMENT_PRESETS.find((entry) => entry.id === id);
  return preset ? cloneArrangementPreset(preset) : undefined;
}

export function defaultArrangementSpawns(): readonly ArrangementSpawn[] {
  return CLOTHING_ASSETS;
}
