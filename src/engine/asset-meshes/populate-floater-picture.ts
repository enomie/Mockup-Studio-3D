import { BoxGeometry, Mesh, type Group, type Texture } from 'three/webgpu';
import { createFloaterCanvasGeometries } from '@/engine/floater-canvas-geometry';
import { createExtrudedFrameGeometry } from '@/engine/frame-geometry';
import { createImageOnPresetMaterial, type MaterialResolver } from '@/engine/material-resolver';
import {
  defaultFloaterPictureParams,
  FLOATER_CANVAS_DEPTH_M,
  FLOATER_CANVAS_EDGE_RADIUS_M,
  FLOATER_CANVAS_RECESS_M,
  FLOATER_FRAME_DEPTH_M,
  type FloaterPictureParams,
} from '@/scene/asset-floater-picture';
import { isGeometryVisible, type AssetGeometryVisibility } from '@/scene/geometry-visibility';
import { MATERIAL_FABRIC_ID, MATERIAL_WOOD_POROUS_BEIGE_ID } from '@/scene/material-ids';
import type { AssetMaterialSlots } from '@/scene/material-types';
import { resolveSlotGloss } from '@/scene/paper-gloss';
import { resolveMeshMaterial, resolveSlotMeshMaterial } from './shared';

export interface FloaterPictureBuild {
  faceWidth: number;
  faceHeight: number;
  resolver: MaterialResolver;
  imageTexture: Texture | null;
  materials: AssetMaterialSlots;
  imageWidth?: number;
  imageHeight?: number;
  sizeScale: number;
  params?: FloaterPictureParams;
  geometryVisibility?: AssetGeometryVisibility;
}

/** Board that closes the shadow gap; UVs in meters so the wood grain keeps its scale. */
function createGapBoardGeometry(width: number, height: number, thickness: number): BoxGeometry {
  const geometry = new BoxGeometry(width, height, thickness);
  const uv = geometry.getAttribute('uv');
  const normal = geometry.getAttribute('normal');
  for (let i = 0; i < uv.count; i++) {
    const spanU = Math.abs(normal.getX(i)) > 0.5 ? thickness : width;
    const spanV = Math.abs(normal.getY(i)) > 0.5 ? thickness : height;
    uv.setXY(i, uv.getX(i) * spanU, uv.getY(i) * spanV);
  }
  return geometry;
}

/**
 * Stretched linen canvas floating inside a slim wooden moulding (L profile): frame front at
 * z = 0, canvas front recessed, visible gap all around down to the board at the back.
 * The image is printed on the linen material (one mesh for front and rounded edge band).
 */
export function addFloaterPicture(group: Group, build: FloaterPictureBuild): void {
  const { faceWidth, faceHeight, resolver, materials, sizeScale } = build;
  const params = build.params ?? defaultFloaterPictureParams();
  const frameWidth = params.frameWidthM * sizeScale;
  const gap = params.gapM * sizeScale;
  const frameDepth = FLOATER_FRAME_DEPTH_M * sizeScale;
  const canvasDepth = FLOATER_CANVAS_DEPTH_M * sizeScale;
  const canvasFrontZ = -FLOATER_CANVAS_RECESS_M * sizeScale;
  const boardThickness = frameDepth + canvasFrontZ - canvasDepth;
  const openingWidth = faceWidth + gap * 2;
  const openingHeight = faceHeight + gap * 2;

  const frameMaterial = resolveMeshMaterial(
    resolver,
    materials.frameMaterialId ?? MATERIAL_WOOD_POROUS_BEIGE_ID,
    {
      gloss: resolveSlotGloss(materials, 'frameMaterialId'),
      meshDepthM: frameDepth,
      surfaceRole: 'frame',
      grainAlongU: true,
    },
  );
  const frame = new Mesh(
    createExtrudedFrameGeometry(openingWidth, openingHeight, frameWidth, frameDepth),
    frameMaterial,
  );
  frame.userData.assetMeshRole = 'frame';

  const board = new Mesh(
    createGapBoardGeometry(openingWidth, openingHeight, boardThickness),
    frameMaterial,
  );
  board.position.z = -frameDepth + boardThickness * 0.5;
  board.userData.assetMeshRole = 'frame';

  const canvasCenterZ = canvasFrontZ - canvasDepth * 0.5;
  const canvasParts = createFloaterCanvasGeometries(
    faceWidth,
    faceHeight,
    canvasDepth,
    FLOATER_CANVAS_EDGE_RADIUS_M * sizeScale,
  );

  const screen = new Mesh(
    canvasParts.front,
    createImageOnPresetMaterial(
      resolver.resolvePreset.bind(resolver),
      materials.backWallMaterialId ?? MATERIAL_FABRIC_ID,
      build.imageTexture,
      faceWidth,
      faceHeight,
      build.imageWidth,
      build.imageHeight,
    ),
  );
  screen.position.z = canvasCenterZ;
  screen.userData.assetMeshRole = 'screen';
  screen.userData.isAssetScreen = true;

  const canvasSides = new Mesh(
    canvasParts.sides,
    resolveSlotMeshMaterial(resolver, materials, 'backWallMaterialId', MATERIAL_FABRIC_ID),
  );
  canvasSides.position.z = canvasCenterZ;
  canvasSides.userData.assetMeshRole = 'backWall';

  group.add(screen);
  if (isGeometryVisible(build.geometryVisibility, 'frame')) {group.add(frame, board);}
  if (isGeometryVisible(build.geometryVisibility, 'backWall')) {group.add(canvasSides);}
}
