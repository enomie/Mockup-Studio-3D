import { SpotLight } from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { SHADOW_MAP_SIZE, SHADOW_MAP_SIZE_EXPORT } from '@/constants';
import { applyShadowMapSize } from '@/render/shadow-setup';

describe('applyShadowMapSize', () => {
  it('changes the size without disposing the shadow map', () => {
    const { shadow } = new SpotLight();
    shadow.mapSize.set(SHADOW_MAP_SIZE, SHADOW_MAP_SIZE);
    const dispose = vi.fn();
    const map = { dispose } as unknown as NonNullable<typeof shadow.map>;
    shadow.map = map;

    applyShadowMapSize(shadow, SHADOW_MAP_SIZE_EXPORT);

    expect(shadow.mapSize.x).toBe(SHADOW_MAP_SIZE_EXPORT);
    expect(shadow.map).toBe(map);
    expect(dispose).not.toHaveBeenCalled();
  });
});
