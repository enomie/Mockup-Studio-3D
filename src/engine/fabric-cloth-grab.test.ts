import { describe, expect, it } from 'vitest';
import { buildFabricClothGridConstraints } from '@/physics/cloth/grid-constraints';
import type { VerletParams } from '@/physics/cloth/types';
import { beginClothGrip, flattenCloth, stepClothGrab, type ClothGrabTarget } from './fabric-cloth-grab';

const SEG = 10;
const NX = SEG + 1;
const CENTER = 5 * NX + 5;
const HEIGHT = 0.5;

function flatCloth(): ClothGrabTarget {
  const numVertices = NX * NX;
  const pos = new Float32Array(numVertices * 3);
  const restPlane = new Float32Array(numVertices * 2);
  for (let i = 0; i < numVertices; i++) {
    const x = (i % NX) * 0.02;
    const z = Math.floor(i / NX) * 0.02;
    pos.set([x, HEIGHT, z], i * 3);
    restPlane.set([x, z], i * 2);
  }
  return {
    nx: NX,
    restPlane,
    state: {
      numVertices,
      pos,
      oldPos: pos.slice(),
      pinnedFlags: new Uint8Array(numVertices),
      constraints: buildFabricClothGridConstraints(pos, SEG, SEG),
      contactFlags: new Uint8Array(numVertices),
      contactNormals: new Float32Array(numVertices * 3),
    },
  };
}

const params: VerletParams = {
  gravityMagnitude: 4,
  damping: 0.98,
  bendingStiffness: 0.25,
  friction: 0.8,
  solverIterations: 5,
  sceneColliders: { colliders: [] },
  pinnedCornersCount: 0,
  cornerIndexMap: [],
  pinPositions: [],
};

const heightAt = (cloth: ClothGrabTarget, i: number) => cloth.state.pos[i * 3 + 1];

describe('fabric cloth grab', () => {
  it('holds a patch at the pointer while the rest of the cloth falls', () => {
    const cloth = flatCloth();
    const grip = beginClothGrip(cloth, CENTER, 0.025);
    expect(grip.held.length).toBeGreaterThan(1);
    grip.to = [grip.start[0], HEIGHT + 0.03, grip.start[2]];
    for (let frame = 0; frame < 20; frame++) {stepClothGrab(cloth, grip, params);}
    expect(heightAt(cloth, CENTER)).toBeCloseTo(HEIGHT + 0.03, 4);
    expect(heightAt(cloth, 0)).toBeLessThan(HEIGHT);
  });

  it('flatten lowers a raised point towards its neighbours', () => {
    const cloth = flatCloth();
    cloth.state.pos[CENTER * 3 + 1] = HEIGHT + 0.05;
    flattenCloth(cloth, CENTER, 0.02);
    expect(heightAt(cloth, CENTER)).toBeLessThan(HEIGHT + 0.05);
  });
});
