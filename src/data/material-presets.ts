import { isHandheldAssetKind } from '@/scene/asset-handheld';
import { isMonitorAssetKind } from '@/scene/asset-monitor';
import type { AssetKind } from '@/scene/entity-types';
import type {
  AssetMaterialSlots,
  MaterialEntitySlot,
  MaterialPreset,
} from '@/scene/material-types';
import {
  MATERIAL_ALUMINUM_BRUSHED_ID,
  MATERIAL_CHROME_ID,
  MATERIAL_GLASS_FROSTED_PANE_ID,
  MATERIAL_GLASS_FROSTED_SOLID_ID,
  MATERIAL_GLASS_PANE_ID,
  MATERIAL_GLASS_SOLID_ID,
  MATERIAL_GLASS_WINE_BOTTLE_ID,
  MATERIAL_GOLD_BRUSHED_ID,
  MATERIAL_GRID_LINES_ID,
  MATERIAL_GRID_PAPER_ID,
  MATERIAL_CARBON_ID,
  MATERIAL_FABRIC_ID,
  MATERIAL_GOLD_ID,
  MATERIAL_PAINT_METALLIC_ID,
  MATERIAL_PAPER_ID,
  MATERIAL_WOOD_POROUS_BEIGE_ID,
  MATERIAL_PLASTIC_MATTE_ID,
  MATERIAL_PLASTIC_SMOOTH_ID,
  MATERIAL_CONCRETE_POROUS_ID,
  MATERIAL_WIREFRAME_ID,
  MATERIAL_WOOD_POROUS_ID,
  MATERIAL_ZEBRA_ANALYSIS_ID,
  LEGACY_MATERIAL_GLOSSY_PRINT_ID,
  migrateMaterialId,
} from '@/scene/material-ids';
import { PAPER_GLOSS_GLOSSY } from '@/scene/paper-gloss';

export const MATERIAL_PRESETS: MaterialPreset[] = [
  {
    id: MATERIAL_PAPER_ID,
    name: 'Paper',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'paper-grain',
    color: { r: 0.96, g: 0.955, b: 0.94 },
    roughness: 0.92,
    metalness: 0,
    normalScale: 0.85,
    tileScale: 400,
    seed: 0,
  },
  {
    id: MATERIAL_GRID_PAPER_ID,
    name: 'Grid Paper',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'grid-paper-opaque',
    gridUnit: 'mm',
    color: { r: 0.99, g: 0.99, b: 0.97 },
    lineColor: { r: 0.72, g: 0.78, b: 0.88 },
    roughness: 0.92,
    metalness: 0,
    tileScale: 1000,
    seed: 0,
  },
  {
    id: MATERIAL_GRID_LINES_ID,
    name: 'Grid Lines',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'grid-paper-lines',
    gridUnit: 'mm',
    color: { r: 0.72, g: 0.78, b: 0.88 },
    roughness: 0.9,
    metalness: 0,
    tileScale: 1000,
    seed: 0,
  },
  {
    id: MATERIAL_GOLD_ID,
    name: 'Gold',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'metal-polished',
    color: { r: 1, g: 0.77, b: 0.33 },
    roughness: 0.08,
    metalness: 1,
    clearcoat: 0.35,
    clearcoatRoughness: 0.12,
    normalScale: 1,
    tileScale: 8,
    seed: 0,
  },
  {
    id: MATERIAL_CHROME_ID,
    name: 'Chrome',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'metal-polished',
    color: { r: 0.92, g: 0.93, b: 0.95 },
    roughness: 0.05,
    metalness: 1,
    clearcoat: 0.35,
    clearcoatRoughness: 0.12,
    normalScale: 1,
    tileScale: 8,
    seed: 0,
  },
  {
    id: MATERIAL_GOLD_BRUSHED_ID,
    name: 'Brushed Gold',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'metal-brushed',
    color: { r: 1, g: 0.77, b: 0.33 },
    roughness: 0.32,
    metalness: 1,
    normalScale: 0.6,
    tileScale: 28,
    seed: 0,
    anisotropy: 0.25,
  },
  {
    id: MATERIAL_ALUMINUM_BRUSHED_ID,
    name: 'Brushed Aluminum',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'metal-brushed',
    color: { r: 0.91, g: 0.92, b: 0.93 },
    roughness: 0.28,
    metalness: 1,
    normalScale: 0.6,
    tileScale: 28,
    seed: 0,
    anisotropy: 0.25,
  },
  {
    id: MATERIAL_PAINT_METALLIC_ID,
    name: 'Paint Metallic',
    source: 'builtin',
    kind: 'solid-pbr',
    color: { r: 0x02 / 255, g: 0x84 / 255, b: 0xc7 / 255 },
    roughness: 0.18,
    metalness: 0.75,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  },
  {
    id: MATERIAL_PLASTIC_MATTE_ID,
    name: 'Plastic Matte',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'plastic-matte',
    color: { r: 0.13, g: 0.13, b: 0.14 },
    roughness: 0.72,
    metalness: 0,
    normalScale: 0.6,
    tileScale: 6,
    seed: 0,
  },
  {
    id: MATERIAL_PLASTIC_SMOOTH_ID,
    name: 'Plastic Smooth',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'plastic-smooth',
    color: { r: 0.13, g: 0.13, b: 0.14 },
    roughness: 0.18,
    metalness: 0,
    clearcoat: 0.35,
    clearcoatRoughness: 0.12,
    normalScale: 0.4,
    tileScale: 6,
    seed: 0,
  },
  {
    id: 'material-fabric',
    name: 'Fabric Linen',
    source: 'builtin',
    kind: 'textured',
    fabricDrape: { profile: 'linen' },
    proceduralProfile: 'fabric-linen',
    color: { r: 0.66, g: 0.55, b: 0.4 },
    roughness: 0.9,
    metalness: 0,
    normalScale: 1,
    tileScale: 6,
    seed: 0,
  },
  {
    id: 'material-silk',
    name: 'Fabric Silk',
    source: 'builtin',
    kind: 'textured',
    fabricDrape: { profile: 'silk' },
    proceduralProfile: 'silk-fine',
    color: { r: 0.91, g: 0.9, b: 0.89 },
    roughness: 0.28,
    // Metallic like brushed aluminum: highlights take the print color and keep contrast.
    metalness: 1,
    anisotropy: 0.25,
    normalScale: 0.6,
    tileScale: 28,
    seed: 0,
  },
  {
    id: MATERIAL_CARBON_ID,
    name: 'Carbon',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'carbon-weave',
    color: { r: 0.045, g: 0.045, b: 0.05 },
    roughness: 0.35,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    anisotropy: 0.5,
    normalScale: 1,
    tileScale: 6,
    seed: 0,
  },
  {
    id: 'material-wood',
    name: 'Wood Soft',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'wood-soft',
    color: { r: 0.78, g: 0.65, b: 0.45 },
    roughness: 0.42,
    metalness: 0,
    normalScale: 1,
    tileScale: 6,
    seed: 0,
  },
  {
    id: 'material-wood-porous',
    name: 'Wood Porous',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'wood-porous',
    color: { r: 0.62, g: 0.48, b: 0.32 },
    roughness: 0.48,
    metalness: 0,
    normalScale: 0.8,
    tileScale: 6,
    seed: 0,
  },
  {
    id: 'material-wood-porous-beige',
    name: 'Wood Porous Beige',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'wood-porous',
    color: { r: 0.741, g: 0.71, b: 0.663 },
    roughness: 0.55,
    metalness: 0,
    normalScale: 0.5,
    tileScale: 6,
    seed: 0,
  },
  {
    id: 'material-concrete',
    name: 'Concrete Stained',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'concrete-stained',
    color: { r: 0.62, g: 0.6, b: 0.58 },
    roughness: 0.95,
    metalness: 0,
    normalScale: 1,
    tileScale: 6,
    seed: 0,
  },
  {
    id: MATERIAL_CONCRETE_POROUS_ID,
    name: 'Concrete Porous',
    source: 'builtin',
    kind: 'textured',
    proceduralProfile: 'concrete-porous',
    color: { r: 0.62, g: 0.6, b: 0.58 },
    roughness: 0.88,
    metalness: 0,
    normalScale: 1,
    tileScale: 6,
    seed: 0,
  },
  {
    id: MATERIAL_GLASS_PANE_ID,
    name: 'Glass (pane)',
    source: 'builtin',
    kind: 'transmission',
    glassVariant: 'pane',
    ior: 1.52,
    roughness: 0,
    surfaceNormalScale: 0.15,
    tint: { r: 1, g: 1, b: 1 },
  },
  {
    id: MATERIAL_GLASS_SOLID_ID,
    name: 'Glass (solid)',
    source: 'builtin',
    kind: 'transmission',
    glassVariant: 'solid',
    ior: 1.52,
    roughness: 0.005,
    surfaceNormalScale: 0.2,
    tint: { r: 1, g: 1, b: 1 },
  },
  {
    id: MATERIAL_GLASS_WINE_BOTTLE_ID,
    name: 'Glass (wine bottle)',
    source: 'builtin',
    kind: 'transmission',
    glassVariant: 'solid',
    ior: 1.52,
    roughness: 0.05,
    surfaceNormalScale: 0.15,
    tint: { r: 23 / 255, g: 97 / 255, b: 50 / 255 },
  },
  {
    id: MATERIAL_GLASS_FROSTED_PANE_ID,
    name: 'Glass Frosted (pane)',
    source: 'builtin',
    kind: 'transmission',
    glassVariant: 'pane',
    ior: 1.52,
    roughness: 0.35,
    surfaceNormalScale: 0.15,
    tint: { r: 1, g: 1, b: 1 },
  },
  {
    id: MATERIAL_GLASS_FROSTED_SOLID_ID,
    name: 'Glass Frosted (solid)',
    source: 'builtin',
    kind: 'transmission',
    glassVariant: 'solid',
    ior: 1.52,
    roughness: 0.4,
    surfaceNormalScale: 0.2,
    tint: { r: 1, g: 1, b: 1 },
  },
  {
    id: MATERIAL_ZEBRA_ANALYSIS_ID,
    name: 'Zebra Analysis',
    source: 'builtin',
    kind: 'analysis',
    analysisMode: 'zebra',
    stripeScale: 16,
  },
  {
    id: MATERIAL_WIREFRAME_ID,
    name: 'Wireframe',
    source: 'builtin',
    kind: 'analysis',
    analysisMode: 'wireframe',
    color: { r: 0x38 / 255, g: 0xbd / 255, b: 0xf8 / 255 },
  },
];

function defaultBlockMaterials(): AssetMaterialSlots {
  return {
    blockMaterialId: MATERIAL_PAPER_ID,
  };
}

function defaultCylinderMaterials(): AssetMaterialSlots {
  return {
    cylinderMaterialId: MATERIAL_PAPER_ID,
  };
}

function defaultSphereMaterials(): AssetMaterialSlots {
  return {
    sphereMaterialId: MATERIAL_PAPER_ID,
  };
}

function defaultFabricClothMaterials(): AssetMaterialSlots {
  return {
    fabricClothMaterialId: MATERIAL_FABRIC_ID,
  };
}

function defaultBookMaterials(): AssetMaterialSlots {
  return {
    bookPagesMaterialId: MATERIAL_PAPER_ID,
    bookCoverMaterialId: MATERIAL_PAPER_ID,
    bookPagesTint: { r: 0.96, g: 0.95, b: 0.92 },
    bookCoverTint: { r: 1, g: 1, b: 1 },
  };
}

function defaultWallMaterials(): AssetMaterialSlots {
  return {
    wallMaterialId: MATERIAL_PAPER_ID,
    frontMaterialId: MATERIAL_PAPER_ID,
    slotGloss: { frontMaterialId: PAPER_GLOSS_GLOSSY },
  };
}

function defaultPictureMaterials(): AssetMaterialSlots {
  return {
    frameMaterialId: MATERIAL_GOLD_ID,
    backWallMaterialId: MATERIAL_PAPER_ID,
    frontMaterialId: MATERIAL_PAPER_ID,
    glazingMaterialId: MATERIAL_GLASS_PANE_ID,
    slotGloss: { frontMaterialId: PAPER_GLOSS_GLOSSY },
  };
}

function defaultFloaterPictureMaterials(): AssetMaterialSlots {
  return {
    frameMaterialId: MATERIAL_WOOD_POROUS_BEIGE_ID,
    backWallMaterialId: MATERIAL_FABRIC_ID,
  };
}

function defaultPrintMaterials(): AssetMaterialSlots {
  return {
    frontMaterialId: MATERIAL_PAPER_ID,
    backMaterialId: MATERIAL_PAPER_ID,
    sideMaterialId: MATERIAL_PAPER_ID,
    faceTints: {},
    slotGloss: {
      frontMaterialId: PAPER_GLOSS_GLOSSY,
      backMaterialId: PAPER_GLOSS_GLOSSY,
    },
  };
}

function defaultHandheldMaterials(): AssetMaterialSlots {
  return {
    frameMaterialId: MATERIAL_ALUMINUM_BRUSHED_ID,
    sideButtonMaterialId: MATERIAL_ALUMINUM_BRUSHED_ID,
    backWallMaterialId: MATERIAL_CHROME_ID,
    backGlassMaterialId: MATERIAL_CHROME_ID,
    frontMaterialId: MATERIAL_PAPER_ID,
    glazingMaterialId: MATERIAL_GLASS_PANE_ID,
    slotGloss: { frontMaterialId: PAPER_GLOSS_GLOSSY },
  };
}

function defaultBeverageCanMaterials(): AssetMaterialSlots {
  return {
    metalMaterialId: MATERIAL_ALUMINUM_BRUSHED_ID,
  };
}

function defaultWineBottleMaterials(): AssetMaterialSlots {
  return {
    glassMaterialId: MATERIAL_GLASS_WINE_BOTTLE_ID,
    corkMaterialId: MATERIAL_WOOD_POROUS_ID,
    capsuleFoilMaterialId: MATERIAL_GOLD_BRUSHED_ID,
    capsuleDiscMaterialId: MATERIAL_GOLD_BRUSHED_ID,
  };
}

function defaultPenMaterials(): AssetMaterialSlots {
  return {
    capMaterialId: MATERIAL_PLASTIC_MATTE_ID,
    ringMaterialId: MATERIAL_ALUMINUM_BRUSHED_ID,
    bodyMaterialId: MATERIAL_PLASTIC_SMOOTH_ID,
  };
}

function defaultExtrusionMaterials(): AssetMaterialSlots {
  const slots: AssetMaterialSlots = {};
  for (let slot = 0; slot < 10; slot++) {
    slots[`pathMaterial${slot}Id` as 'pathMaterial0Id'] = MATERIAL_PLASTIC_MATTE_ID;
  }
  return slots;
}

function defaultWheelCarMaterials(): AssetMaterialSlots {
  return {
    tireMaterialId: MATERIAL_PLASTIC_MATTE_ID,
    rimMaterialId: MATERIAL_CHROME_ID,
  };
}

function defaultTrianglePatchMaterials(): AssetMaterialSlots {
  return {
    patchMaterialId: MATERIAL_ALUMINUM_BRUSHED_ID,
  };
}

function defaultMonitorMaterials(): AssetMaterialSlots {
  return {
    frameMaterialId: MATERIAL_ALUMINUM_BRUSHED_ID,
    sideButtonMaterialId: MATERIAL_ALUMINUM_BRUSHED_ID,
    backWallMaterialId: MATERIAL_ALUMINUM_BRUSHED_ID,
    backGlassMaterialId: MATERIAL_ALUMINUM_BRUSHED_ID,
    standBaseMaterialId: MATERIAL_ALUMINUM_BRUSHED_ID,
    standFootMaterialId: MATERIAL_ALUMINUM_BRUSHED_ID,
    frontMaterialId: MATERIAL_PAPER_ID,
    glazingMaterialId: MATERIAL_GLASS_PANE_ID,
    slotGloss: { frontMaterialId: PAPER_GLOSS_GLOSSY },
  };
}

export function defaultMaterialsForKind(assetKind: AssetKind): AssetMaterialSlots {
  if (assetKind === 'block') {return defaultBlockMaterials();}
  if (assetKind === 'cylinder') {return defaultCylinderMaterials();}
  if (assetKind === 'sphere') {return defaultSphereMaterials();}
  if (assetKind === 'wheel-car') {return defaultWheelCarMaterials();}
  if (assetKind === 'extrusion') {return defaultExtrusionMaterials();}
  if (assetKind === 'fabric-cloth') {return defaultFabricClothMaterials();}
  if (assetKind === 'book-softcover' || assetKind === 'book-hardcover') {
    return defaultBookMaterials();
  }
  if (assetKind === 'wall' || assetKind === 'wall-door') {return defaultWallMaterials();}
  if (assetKind === 'picture') {return defaultPictureMaterials();}
  if (assetKind === 'picture-floater') {return defaultFloaterPictureMaterials();}
  if (assetKind === 'print') {return defaultPrintMaterials();}
  if (isHandheldAssetKind(assetKind)) {return defaultHandheldMaterials();}
  if (isMonitorAssetKind(assetKind)) {return defaultMonitorMaterials();}
  if (assetKind === 'beverage-can') {return defaultBeverageCanMaterials();}
  if (assetKind === 'tin-can') {return defaultBeverageCanMaterials();}
  if (assetKind === 'wine-bottle') {return defaultWineBottleMaterials();}
  if (assetKind === 'pen') {return defaultPenMaterials();}
  if (assetKind === 'triangle-patch' || assetKind === 'quad-patch') {return defaultTrianglePatchMaterials();}
  return {};
}

export function resolveBuiltinMaterialPreset(materialId: string): MaterialPreset | null {
  const resolvedId = migrateMaterialId(materialId);
  const preset = MATERIAL_PRESETS.find((entry) => entry.id === resolvedId);
  return preset ? cloneMaterialPreset(preset) : null;
}

/** Legacy profile id before Concrete Stained / Porous split. */
export function migrateMaterialPreset(preset: MaterialPreset): MaterialPreset {
  if (
    preset.proceduralProfile === 'concrete-porous' &&
    preset.id !== MATERIAL_CONCRETE_POROUS_ID
  ) {
    return { ...preset, proceduralProfile: 'concrete-stained' };
  }
  return preset;
}

export function cloneMaterialPreset(preset: MaterialPreset): MaterialPreset {
  const migrated = migrateMaterialPreset(preset);
  return {
    ...migrated,
    color: migrated.color ? { ...migrated.color } : undefined,
    lineColor: migrated.lineColor ? { ...migrated.lineColor } : undefined,
    tint: migrated.tint ? { ...migrated.tint } : undefined,
  };
}

/** Former Print Glossy in a slot → Paper with gloss 1 on that slot (stored gloss wins). */
function migrateSlotGloss(
  slots: AssetMaterialSlots,
): AssetMaterialSlots['slotGloss'] {
  let slotGloss = slots.slotGloss ? { ...slots.slotGloss } : undefined;
  for (const [key, value] of Object.entries(slots)) {
    if (value !== LEGACY_MATERIAL_GLOSSY_PRINT_ID) {continue;}
    const slot = key as MaterialEntitySlot;
    if (slotGloss?.[slot] !== undefined) {continue;}
    slotGloss = { ...slotGloss, [slot]: PAPER_GLOSS_GLOSSY };
  }
  return slotGloss;
}

export function migrateMaterialSlots(slots: AssetMaterialSlots): AssetMaterialSlots {
  const migrateId = (id?: string) => (id ? migrateMaterialId(id) : id);

  return {
    frameMaterialId: migrateId(slots.frameMaterialId),
    backWallMaterialId: migrateId(slots.backWallMaterialId),
    backGlassMaterialId: migrateId(slots.backGlassMaterialId),
    sideButtonMaterialId: migrateId(slots.sideButtonMaterialId),
    glazingMaterialId: migrateId(slots.glazingMaterialId),
    frontMaterialId: migrateId(slots.frontMaterialId),
    backMaterialId: migrateId(slots.backMaterialId),
    sideMaterialId: migrateId(slots.sideMaterialId),
    wallMaterialId: migrateId(slots.wallMaterialId),
    blockMaterialId: migrateId(slots.blockMaterialId),
    cylinderMaterialId: migrateId(slots.cylinderMaterialId),
    sphereMaterialId: migrateId(slots.sphereMaterialId),
    fabricClothMaterialId: migrateId(slots.fabricClothMaterialId),
    bookPagesMaterialId: migrateId(slots.bookPagesMaterialId),
    bookCoverMaterialId: migrateId(slots.bookCoverMaterialId),
    bookPagesTint: slots.bookPagesTint ? { ...slots.bookPagesTint } : undefined,
    bookCoverTint: slots.bookCoverTint ? { ...slots.bookCoverTint } : undefined,
    metalMaterialId: migrateId(slots.metalMaterialId),
    patchMaterialId: migrateId(slots.patchMaterialId),
    faceTints: slots.faceTints,
    slotGloss: migrateSlotGloss(slots),
  };
}
