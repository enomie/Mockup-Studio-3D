import { BufferGeometry, Float32BufferAttribute } from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ensureGeometryTangents } from '@/engine/geometry-tangents';

const ROUNDED_SEGMENTS = 4;
const SPLIT_EPSILON_M = 1e-6;

export interface FloaterCanvasGeometries {
  /** Front face plus the rounded edge band; UVs are planar over the whole face (0..1). */
  front: BufferGeometry;
  /** Straight sides behind the rounded band and the back. */
  sides: BufferGeometry;
}

function buildPart(
  positions: number[],
  normals: number[],
  uvs: number[],
): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  ensureGeometryTangents(geometry);
  return geometry;
}

/**
 * Stretched canvas body, centered on the origin, with rounded edges around the front face.
 * The front part carries the image: UVs are projected planar from X/Y, so the image is never
 * distorted over the flat area and the rounded band only repeats the edge pixels.
 */
export function createFloaterCanvasGeometries(
  width: number,
  height: number,
  depth: number,
  edgeRadius: number,
): FloaterCanvasGeometries {
  const radius = Math.min(edgeRadius, depth * 0.5, width * 0.5, height * 0.5);
  const source = new RoundedBoxGeometry(width, height, depth, ROUNDED_SEGMENTS, radius).toNonIndexed();
  const position = source.getAttribute('position');
  const normal = source.getAttribute('normal');
  const splitZ = depth * 0.5 - radius + SPLIT_EPSILON_M;

  const front = { positions: [] as number[], normals: [] as number[], uvs: [] as number[] };
  const sides = { positions: [] as number[], normals: [] as number[], uvs: [] as number[] };

  for (let tri = 0; tri < position.count; tri += 3) {
    const centroidZ =
      (position.getZ(tri) + position.getZ(tri + 1) + position.getZ(tri + 2)) / 3;
    const target = centroidZ > splitZ ? front : sides;
    for (let i = tri; i < tri + 3; i++) {
      const x = position.getX(i);
      const y = position.getY(i);
      target.positions.push(x, y, position.getZ(i));
      target.normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      target.uvs.push(x / width + 0.5, y / height + 0.5);
    }
  }
  source.dispose();

  return {
    front: buildPart(front.positions, front.normals, front.uvs),
    sides: buildPart(sides.positions, sides.normals, sides.uvs),
  };
}
