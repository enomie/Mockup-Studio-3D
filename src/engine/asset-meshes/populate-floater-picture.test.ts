import { Box3, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import type { MaterialResolver } from '@/engine/material-resolver';
import { assetFootprintHeight } from '@/scene/asset-sizing';
import { addFloaterPicture } from './populate-floater-picture';

const resolver = {
  create: () => new MeshStandardMaterial(),
  resolvePreset: () => null,
} as unknown as MaterialResolver;

function build(): Group {
  const group = new Group();
  addFloaterPicture(group, {
    faceWidth: 0.5,
    faceHeight: 0.6,
    resolver,
    imageTexture: null,
    materials: {},
    sizeScale: 1,
  });
  return group;
}

function meshBounds(group: Group, role: string): Box3 {
  const box = new Box3();
  for (const child of group.children) {
    if (child instanceof Mesh && child.userData.assetMeshRole === role) {
      box.expandByObject(child);
    }
  }
  return box;
}

describe('addFloaterPicture', () => {
  it('surrounds the canvas with gap plus moulding width', () => {
    const size = meshBounds(build(), 'frame').getSize(new Vector3());
    expect(size.x).toBeCloseTo(0.5 + 2 * 0.016);
    expect(size.y).toBeCloseTo(0.6 + 2 * 0.016);
    expect(size.z).toBeCloseTo(0.03);
  });

  it('recesses the canvas behind the frame front and keeps its footprint', () => {
    const group = build();
    const canvas = meshBounds(group, 'screen').union(meshBounds(group, 'backWall'));
    expect(canvas.max.z).toBeCloseTo(-0.004);
    expect(canvas.min.z).toBeCloseTo(-0.024);
    const size = canvas.getSize(new Vector3());
    expect(size.x).toBeCloseTo(0.5);
    expect(size.y).toBeCloseTo(0.6);
  });

  it('puts the image on a screen mesh with planar UVs over the whole face', () => {
    const screen = build().children.find(
      (child): child is Mesh => child instanceof Mesh && child.userData.assetMeshRole === 'screen',
    );
    expect(screen?.userData.isAssetScreen).toBe(true);
    const uv = screen!.geometry.getAttribute('uv');
    let minU = 1;
    let maxU = 0;
    for (let i = 0; i < uv.count; i++) {
      minU = Math.min(minU, uv.getX(i));
      maxU = Math.max(maxU, uv.getX(i));
    }
    expect(minU).toBeCloseTo(0);
    expect(maxU).toBeCloseTo(1);
  });

  it('reports the outer height as footprint', () => {
    expect(assetFootprintHeight('picture-floater', { width: 0.5, height: 0.6 })).toBeCloseTo(0.632);
  });
});
