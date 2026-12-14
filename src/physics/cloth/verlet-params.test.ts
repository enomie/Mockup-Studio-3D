import { describe, expect, it } from 'vitest';
import { fabricClothPhysicsParamsFromPresetKey } from '@/config/fabric-physics-presets';
import { verletParamsFromFabricCloth } from '@/physics/cloth/verlet-params';

describe('verletParamsFromFabricCloth', () => {
  it('maps silk preset physics into VerletParams', () => {
    const physics = fabricClothPhysicsParamsFromPresetKey('silk');
    const params = verletParamsFromFabricCloth({
      physics,
      sceneColliders: { colliders: [] },
      pins: [],
    });
    expect(params.gravityMagnitude).toBe(4.2);
    expect(params.solverIterations).toBe(5);
    expect(params.pins).toHaveLength(0);
  });
});
