import type { AssetKind } from './asset-kind';
import { clamp } from '@/units/math';

/** Editable dimensions of the floater (shadow gap) frame, at sizeScale 1. */
export interface FloaterPictureParams {
  /** Visible face width of the moulding (meters). */
  frameWidthM: number;
  /** Shadow gap between canvas and moulding (meters). */
  gapM: number;
}

const FRAME_WIDTH_MIN_M = 0.005;
const FRAME_WIDTH_MAX_M = 0.04;
const GAP_MIN_M = 0.003;
const GAP_MAX_M = 0.02;

/** Fixed depths at sizeScale 1 (meters). */
export const FLOATER_FRAME_DEPTH_M = 0.03;
export const FLOATER_CANVAS_DEPTH_M = 0.02;
export const FLOATER_CANVAS_RECESS_M = 0.004;
/** Radius of the rounded edges around the canvas front face. */
export const FLOATER_CANVAS_EDGE_RADIUS_M = 0.003;

export function defaultFloaterPictureParams(): FloaterPictureParams {
  return { frameWidthM: 0.01, gapM: 0.008 };
}

export function cloneFloaterPictureParams(params: FloaterPictureParams): FloaterPictureParams {
  return { ...params };
}

export function isFloaterPictureAssetKind(kind: AssetKind): kind is 'picture-floater' {
  return kind === 'picture-floater';
}

export function clampFloaterPictureParams(
  partial: Partial<FloaterPictureParams>,
  base: FloaterPictureParams,
): FloaterPictureParams {
  return {
    frameWidthM: clamp(partial.frameWidthM ?? base.frameWidthM, FRAME_WIDTH_MIN_M, FRAME_WIDTH_MAX_M),
    gapM: clamp(partial.gapM ?? base.gapM, GAP_MIN_M, GAP_MAX_M),
  };
}

/** Distance from the canvas edge to the outer frame edge (meters). */
export function floaterBorderM(params: FloaterPictureParams): number {
  return params.frameWidthM + params.gapM;
}
