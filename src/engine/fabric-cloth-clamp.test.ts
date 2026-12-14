import { Mesh, Object3D, PlaneGeometry, BufferAttribute } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { defaultFabricClothSimParams, FABRIC_CLOTH_REST_PLANE_XY_ATTR } from '@/scene/asset-fabric-cloth';
import { clampTargets, type FabricClothVerletBinding } from './fabric-cloth-verlet-session';

/** Three vertices in a row, 1 cm apart; the last one is the corner. */
function setup(radiusM: number, rotationZ = 0) {
  const clothMesh = new Mesh(new PlaneGeometry(0.02, 0.01));
  clothMesh.geometry.setAttribute(
    FABRIC_CLOTH_REST_PLANE_XY_ATTR,
    new BufferAttribute(new Float32Array([0, 0, 0.01, 0, 0.02, 0]), 2),
  );
  const binding = {
    clothMesh,
    numVertices: 3,
    pinnedFlags: new Uint8Array(3),
    cornerIndexMap: [2, 0, 0, 0],
    originalLocal: new Float32Array([0, 0, 0, 0.01, 0, 0, 0.02, 0, 0]),
  } as unknown as FabricClothVerletBinding;
  const sim = defaultFabricClothSimParams();
  sim.pinnedCornersCount = 1;
  sim.pins[0] = { position: { x: 0, y: 1, z: 0 }, rotation: { x: 0, y: 0, z: rotationZ }, radiusM };
  return { binding, targets: clampTargets(binding, new Object3D(), sim) };
}

describe('clampTargets', () => {
  it('holds only the corner with a needle', () => {
    const { binding, targets } = setup(0);
    expect(targets).toEqual([{ vertex: 2, x: 0, y: 1, z: 0 }]);
    expect([...binding.pinnedFlags]).toEqual([0, 0, 1]);
  });

  it('keeps the clamped patch flat and turns it with the pin', () => {
    const { targets } = setup(0.012, Math.PI / 2);
    expect(targets.map((t) => t.vertex)).toEqual([1, 2]);
    expect(targets[0].x).toBeCloseTo(0);
    expect(targets[0].y).toBeCloseTo(0.99);
  });
});
