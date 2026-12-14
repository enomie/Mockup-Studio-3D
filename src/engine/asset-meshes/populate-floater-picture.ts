import { BoxGeometry, Mesh, type Group, type Texture } from 'three/webgpu';
import { createExtrudedFrameGeometry } from '@/engine/frame-geometry';
import type { MaterialResolver } from '@/engine/material-resolver';
import {
  defaultFloaterPictureParams,
  FLOATER_CANVAS_DEPTH_M,
  FLOATER_CANVAS_RECESS_M,
  FLOATER_FRAME_DEPTH_M,
  type FloaterPictureParams,
} from '@/scene/asset-floater-picture';
import type { AssetFaceId } from '@/scene/asset-faces';
import { isGeometryVisible, type AssetGeometryVisibility } from '@/scene/geometry-visibility';
import { resolveImageSurfaceSettings, type ImageSurfaceSettings } from '@/scene/image-surface';
import { MATERIAL_PAPER_ID, MATERIAL_WOOD_POROUS_BEIGE_ID } from '@/scene/material-ids';
import type { AssetMaterialSlots } from '@/scene/material-types';
import { createPassepartoutDisplayMeshes } from '@/engine/passepartout-meshes';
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
  imageSurfaces?: Partial<Record<AssetFaceId, ImageSurfaceSettings>>;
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
 * Stretched canvas floating inside a slim wooden moulding (L profile): frame front at z = 0,
 * canvas front recessed, visible gap all around down to the board at the back.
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

  // Stops just short of the image plane so the two front faces never z-fight.
  const canvasBodyDepth = canvasDepth - 0.0001 * sizeScale;
  const canvas = new Mesh(
    new BoxGeometry(faceWidth, faceHeight, canvasBodyDepth),
    resolveSlotMeshMaterial(resolver, materials, 'backWallMaterialId', MATERIAL_PAPER_ID),
  );
  canvas.position.z = canvasFrontZ - canvasDepth + canvasBodyDepth * 0.5;
  canvas.userData.assetMeshRole = 'backWall';

  const screenMeshes = createPassepartoutDisplayMeshes({
    resolver,
    surface: resolveImageSurfaceSettings(build.imageSurfaces, 'front', {
      assetKind: 'picture-floater',
    }),
    outerW: faceWidth,
    outerH: faceHeight,
    outerRadiusM: 0,
    imageTexture: build.imageTexture,
    imageW: build.imageWidth,
    imageH: build.imageHeight,
    zBase: canvasFrontZ,
    sizeScale,
    rounded: false,
    screenPick: true,
  });

  group.add(...screenMeshes);
  if (isGeometryVisible(build.geometryVisibility, 'frame')) {group.add(frame, board);}
  if (isGeometryVisible(build.geometryVisibility, 'backWall')) {group.add(canvas);}
}
