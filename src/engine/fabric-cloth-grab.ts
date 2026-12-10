/**
 * Hand shaping of a frozen cloth. While a stroke runs, the whole cloth is simulated
 * with its normal fabric physics and a small patch is held at the pointer; after the
 * release it settles and is frozen again.
 */
import type { VerletParams, VerletState } from '@/physics/cloth/types';
import { simulateVerletStep } from '@/physics/cloth/verlet';

/** Farthest the held patch travels per frame (m); faster pulls would stretch the fabric. */
const GRIP_MAX_STEP_M = 0.012;
/** Share of the way towards the neighbour average per smoothing pass. */
const FLATTEN_STRENGTH = 0.35;
/** How far smoothing reaches, as a multiple of the grip radius. */
const FLATTEN_REACH = 3;

export interface ClothGrabTarget {
  nx: number;
  state: VerletState;
  restPlane: ArrayLike<number>;
}

export interface ClothGrip {
  /** World position of the grabbed vertex when the stroke began. */
  start: [number, number, number];
  /** Current and wanted position of the grabbed vertex. */
  at: [number, number, number];
  to: [number, number, number];
  held: { vertex: number; offset: [number, number, number] }[];
}

function restDistance(target: ClothGrabTarget, a: number, b: number): number {
  const { restPlane } = target;
  return Math.hypot(restPlane[a * 2] - restPlane[b * 2], restPlane[a * 2 + 1] - restPlane[b * 2 + 1]);
}

export function beginClothGrip(target: ClothGrabTarget, vertex: number, radiusM: number): ClothGrip {
  const { pos, pinnedFlags, numVertices } = target.state;
  const start: [number, number, number] = [pos[vertex * 3], pos[vertex * 3 + 1], pos[vertex * 3 + 2]];
  const held: ClothGrip['held'] = [];
  for (let i = 0; i < numVertices; i++) {
    if (pinnedFlags[i] === 1 || (i !== vertex && restDistance(target, i, vertex) > radiusM)) {continue;}
    held.push({
      vertex: i,
      offset: [pos[i * 3] - start[0], pos[i * 3 + 1] - start[1], pos[i * 3 + 2] - start[2]],
    });
  }
  return { start, at: [...start], to: [...start], held };
}

/** One simulation frame; `grip` is null while the released cloth settles. */
export function stepClothGrab(target: ClothGrabTarget, grip: ClothGrip | null, params: VerletParams): void {
  const { state } = target;
  if (!grip) {
    simulateVerletStep(state, params);
    return;
  }
  const delta = grip.to.map((v, axis) => v - grip.at[axis]);
  const length = Math.hypot(...delta);
  const share = length > GRIP_MAX_STEP_M ? GRIP_MAX_STEP_M / length : 1;
  grip.at = [grip.at[0] + delta[0] * share, grip.at[1] + delta[1] * share, grip.at[2] + delta[2] * share];

  const pinnedFlags = state.pinnedFlags.slice();
  for (const { vertex, offset } of grip.held) {
    pinnedFlags[vertex] = 1;
    for (let axis = 0; axis < 3; axis++) {
      state.pos[vertex * 3 + axis] = grip.at[axis] + offset[axis];
      state.oldPos[vertex * 3 + axis] = state.pos[vertex * 3 + axis];
    }
  }
  simulateVerletStep({ ...state, pinnedFlags }, params);
}

/** Removes all velocity, so the cloth stays exactly as it is. */
export function freezeClothGrab(target: ClothGrabTarget): void {
  target.state.oldPos.set(target.state.pos);
}

/** Smooths folds around a vertex, strongest at its center. */
export function flattenCloth(target: ClothGrabTarget, vertex: number, radiusM: number): void {
  const { nx, state } = target;
  const { pos, numVertices, pinnedFlags } = state;
  const reach = radiusM * FLATTEN_REACH;
  const source = pos.slice();
  for (let i = 0; i < numVertices; i++) {
    const distance = restDistance(target, i, vertex);
    if (distance > reach || pinnedFlags[i] === 1) {continue;}
    const x = i % nx;
    const neighbours = [
      x > 0 ? i - 1 : -1,
      x < nx - 1 ? i + 1 : -1,
      i - nx,
      i + nx < numVertices ? i + nx : -1,
    ].filter((n) => n >= 0);
    const amount = FLATTEN_STRENGTH * Math.sqrt(1 - distance / reach);
    for (let axis = 0; axis < 3; axis++) {
      const average = neighbours.reduce((sum, n) => sum + source[n * 3 + axis], 0) / neighbours.length;
      pos[i * 3 + axis] += (average - source[i * 3 + axis]) * amount;
    }
  }
  freezeClothGrab(target);
}
