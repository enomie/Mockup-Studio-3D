import { parseHexColorRequired } from '@/colors/color-format';
import type { Rgb } from '@/colors/rgb';
import {
  CAMERA_DEFAULT_AZIMUTH_DEG,
  CAMERA_DEFAULT_ELEVATION_DEG,
  CAMERA_FOV,
  CAMERA_ORBIT_DEFAULT_RADIUS,
  CAMERA_TARGET_Y,
  LIGHT_FILL_AZIMUTH_DEFAULT,
  LIGHT_FILL_ELEVATION_DEFAULT,
  LIGHT_KEY_AZIMUTH_DEFAULT,
  LIGHT_KEY_ELEVATION_DEFAULT,
} from '@/constants';
import { DEG_TO_RAD } from '@/units/angle';
import { MATERIAL_PAPER_ID } from '@/scene/material-ids';
import type {
  CameraSettings,
  GroundSettings,
  LightingSettings,
  ReflectionSource,
  ViewportHelpersState,
} from '@/scene/scene-api';
import { defaultTransform } from '@/scene/entity-types';

export interface EnvironmentDefaults {
  skyEnabled: boolean;
  skyHorizonColor: Rgb;
  skyZenithColor: Rgb;
  skyGradientFade: number;
  fogEnabled: boolean;
  fogColor: Rgb;
  fogNear: number;
  fogFar: number;
  reflectionEnabled: boolean;
  reflectionIntensity: number;
  reflectionSource: ReflectionSource;
}

export type GroundDefaults = GroundSettings;

export type LightingDefaults = LightingSettings;

export interface CameraNormalViewDefaults {
  target: { x: number; y: number; z: number };
  spherical: { radius: number; phi: number; theta: number };
  fov: number;
  orthoZoom: number;
}

export interface CameraDefaults {
  normalView: CameraNormalViewDefaults;
  settings: CameraSettings;
}

export type ViewportHelpersDefaults = ViewportHelpersState;

const SKY_HORIZON_NEUTRAL = parseHexColorRequired('#D8DCE0');
const SKY_ZENITH_NEUTRAL = parseHexColorRequired('#A8B0B8');
const AMBIENT_COLOR = parseHexColorRequired('#FFF9F5');
/** Softer than the generic softness default; the secondary shadow is softer still. */
const KEY_SHADOW_SOFTNESS = 6;
const FILL_SHADOW_SOFTNESS = 14;
const KEY_COLOR = parseHexColorRequired('#FFFAF5');
const FILL_COLOR = parseHexColorRequired('#F0F4FA');

/** Single source of truth for panel + engine initial scene values. */
export const SCENE_DEFAULTS = {
  environment: {
    skyEnabled: true,
    /** Neutral light gray studio backdrop — does not tint glass or metal. */
    skyHorizonColor: { ...SKY_HORIZON_NEUTRAL },
    skyZenithColor: { ...SKY_ZENITH_NEUTRAL },
    skyGradientFade: 0.45,
    fogEnabled: false,
    fogColor: { ...SKY_HORIZON_NEUTRAL },
    fogNear: 25,
    fogFar: 100,
    reflectionEnabled: true,
    reflectionIntensity: 0.5,
    reflectionSource: 'studio',
  },
  ground: {
    visible: true,
    materialId: MATERIAL_PAPER_ID,
    receiveShadow: true,
    mirrorEnabled: false,
    mirrorOpacity: 1,
  },
  viewportHelpers: {
    floorGrid: false,
    worldOrigin: false,
    compassArrows: false,
    quadrantGrid: false,
    lightHandles: false,
  },
  lighting: {
    showFixtures: true,
    fixturesReflectInMirror: true,
    ambient: {
      enabled: true,
      color: { ...AMBIENT_COLOR },
      intensity: 0.08,
    },
    key: {
      enabled: true,
      azimuthDeg: LIGHT_KEY_AZIMUTH_DEFAULT,
      elevationDeg: LIGHT_KEY_ELEVATION_DEFAULT,
      color: { ...KEY_COLOR },
      intensity: 1,
      castShadow: true,
      shadowSoftness: KEY_SHADOW_SOFTNESS,
      transformOffset: defaultTransform(),
    },
    fill: {
      enabled: true,
      color: { ...FILL_COLOR },
      azimuthDeg: LIGHT_FILL_AZIMUTH_DEFAULT,
      elevationDeg: LIGHT_FILL_ELEVATION_DEFAULT,
      intensity: 0.5,
      distance: 1,
      castShadow: true,
      shadowSoftness: FILL_SHADOW_SOFTNESS,
      transformOffset: defaultTransform(),
    },
  },
  camera: {
    normalView: {
      target: { x: 0, y: CAMERA_TARGET_Y, z: 0 },
      spherical: {
        radius: CAMERA_ORBIT_DEFAULT_RADIUS,
        phi: Math.PI / 2 - CAMERA_DEFAULT_ELEVATION_DEG * DEG_TO_RAD,
        theta: CAMERA_DEFAULT_AZIMUTH_DEG * DEG_TO_RAD,
      },
      fov: CAMERA_FOV,
      orthoZoom: 1,
    },
    settings: {
      projection: 'perspective',
      fov: CAMERA_FOV,
      orthoZoom: 1,
      slots: [null, null, null],
    },
  },
} as const satisfies {
  environment: EnvironmentDefaults;
  ground: GroundDefaults;
  viewportHelpers: ViewportHelpersDefaults;
  lighting: LightingDefaults;
  camera: CameraDefaults;
};
