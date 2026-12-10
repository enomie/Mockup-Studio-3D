/**
 * Fine silk — the brushed-metal streaks in two directions crossed at 90° (warp
 * and weft), plus tiny irregular flecks where the thread is uneven. Gloss and
 * contrast follow brushed aluminum; the preset adds no sheen or clearcoat.
 */
import type { Node } from 'three/webgpu';
import { bumpMap, clamp, float, fwidth, smoothstep, vec2, vec3 } from 'three/tsl';
import { buildProceduralSampleUv } from './procedural-sample-uv';
import { triplanarScalar } from './procedural-triplanar-meters';
import {
  ROUGHNESS_MIN,
  type ProceduralMaterialNodes,
  type ProceduralMaterialParams,
} from './procedural-types';
import { proceduralNoise3 } from './tsl-noise';

/** Brush lines per tileScale unit across the grain; ~40 × tileScale 28 ≈ 0.9 mm spacing. */
const STREAKS_ACROSS_PER_TILE = 40;
/** Streak length: low frequency along the grain. */
const STREAKS_ALONG_PER_TILE = 0.6;
/** Bump strength per normalScale unit, as on brushed metal. */
const SILK_BUMP_PER_NORMAL_SCALE = 0.008;
/** Fleck cells per tileScale unit; ~30 × tileScale 28 ≈ 1.2 mm. */
const FLECKS_PER_TILE = 30;

function silkSeedOffset(seed: Node<'float'>) {
  return vec2(seed.mul(11.3), seed.mul(3.7));
}

/** One brushed layer in about [-1, 1]. */
function brushedLayer(along: Node<'float'>, across: Node<'float'>, seed: Node<'float'>) {
  const coord = vec3(
    along.mul(float(STREAKS_ALONG_PER_TILE)),
    across.mul(float(STREAKS_ACROSS_PER_TILE)),
    seed,
  );
  const fine = proceduralNoise3(coord);
  const coarse = proceduralNoise3(coord.mul(vec3(1, 0.23, 1)).add(vec3(0, 0, 9.1)));
  return fine.mul(0.7).add(coarse.mul(0.3));
}

function crossedStreaks(sampleUv: Node<'vec2'>, seed: Node<'float'>) {
  const warp = brushedLayer(sampleUv.x, sampleUv.y, seed);
  const weft = brushedLayer(sampleUv.y, sampleUv.x, seed.add(4.7));
  return warp.add(weft).mul(0.5);
}

/** Sparse tiny spots in [0, 1]; faded once they get close to pixel size. */
function flecks(sampleUv: Node<'vec2'>, seed: Node<'float'>) {
  const cell = sampleUv.mul(float(FLECKS_PER_TILE));
  const spots = smoothstep(float(0.5), float(0.7), proceduralNoise3(vec3(cell, seed.add(13.7))));
  const fade = float(1).sub(smoothstep(float(0.5), float(1), fwidth(cell.x)));
  return spots.mul(fade);
}

export function buildSilkFineNodes(params: ProceduralMaterialParams): ProceduralMaterialNodes {
  const seed = float(params.seed);
  const offset = silkSeedOffset(seed);
  const sample = (pattern: (uv: Node<'vec2'>) => Node<'float'>) =>
    params.samplingSpace === 'uv' || params.samplingSpace === 'planar-meters'
      ? pattern(buildProceduralSampleUv(params).add(offset))
      : triplanarScalar(params.tileScale, offset, pattern);
  const streaks = sample((uv) => crossedStreaks(uv, seed));
  const spots = sample((uv) => flecks(uv, seed));

  const colorNode = params.uniforms.color.mul(
    float(1).add(streaks.mul(0.02)).sub(spots.mul(0.12)),
  );
  const normalNode = bumpMap(
    streaks.mul(0.5).add(0.5).add(spots.mul(0.5)),
    float(params.normalScale * SILK_BUMP_PER_NORMAL_SCALE),
  );
  const roughnessNode = clamp(
    params.uniforms.roughness.add(streaks.mul(0.05)).add(spots.mul(0.25)),
    ROUGHNESS_MIN,
    1,
  );

  return { colorNode, normalNode, roughnessNode };
}
