import type { FabricClothPhysicsParams } from '@/config/fabric-physics-presets';
import type { SceneColliderSnapshot } from '@/physics/cloth/scene-colliders';
import type { PinTarget, VerletParams } from '@/physics/cloth/types';

export interface VerletParamsFromFabricClothInput {
  physics: FabricClothPhysicsParams;
  sceneColliders: SceneColliderSnapshot;
  pins: readonly PinTarget[];
}

export function verletParamsFromFabricCloth(
  input: VerletParamsFromFabricClothInput,
): VerletParams {
  const { physics, sceneColliders, pins } = input;
  return {
    gravityMagnitude: physics.gravityMagnitude,
    damping: physics.damping,
    bendingStiffness: physics.bendingStiffness,
    friction: physics.friction,
    solverIterations: physics.solverIterations,
    sceneColliders,
    pins,
  };
}
