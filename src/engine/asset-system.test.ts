import { Group, Scene } from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { defaultTransform } from '@/scene/entity-types';
import { assetFootprintHeight, computeEntityFaceSize } from '@/scene/asset-sizing';
import { AssetSystem } from './asset-system';
import { EntityRegistry } from './entity-registry';
import { ImageTextureLoader } from './image-texture-loader';

/**
 * The UI store mirrors entities from the engine instead of patching its own copy,
 * so controlled inputs rely on the registry being patched and emitting synchronously,
 * before any async rebuild starts.
 */
describe('AssetSystem param setters patch the registry synchronously', () => {
  function setup(kind: 'block' | 'wall' | 'book-softcover') {
    const registry = new EntityRegistry();
    const assets = new AssetSystem(new Scene(), registry, new ImageTextureLoader());
    registry.addEntity('e1', kind, new Group(), defaultTransform());
    const listener = vi.fn();
    registry.subscribeEntities(listener);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    return { registry, assets, listener };
  }

  it('setKindParams', () => {
    const { registry, assets, listener } = setup('block');
    void assets.setKindParams('block', 'e1', { widthM: 0.42 });
    expect(listener).toHaveBeenCalled();
    expect(registry.getRuntime('e1')?.entity.blockParams?.widthM).toBe(0.42);
  });

  it('setPhysicsDensityKgPerM3', () => {
    const { registry, assets, listener } = setup('block');
    assets.setPhysicsDensityKgPerM3('e1', 2500);
    expect(listener).toHaveBeenCalled();
    expect(registry.getRuntime('e1')?.entity.physicsDensityKgPerM3).toBe(2500);
  });

  it('setWallpaperPattern', () => {
    const { registry, assets, listener } = setup('wall');
    void assets.setWallpaperPattern('e1', { stripWidthM: 0.6 });
    expect(listener).toHaveBeenCalled();
    expect(registry.getRuntime('e1')?.entity.wallpaperPattern?.stripWidthM).toBe(0.6);
  });

  it('setBookSpineImageId', () => {
    const { registry, assets, listener } = setup('book-softcover');
    void assets.setBookSpineImageId('e1', 'img-1');
    expect(listener).toHaveBeenCalled();
    expect(registry.getRuntime('e1')?.entity.bookSpineImageId).toBe('img-1');
  });
});

describe('AssetSystem rebuilds', () => {
  it('keeps a height set while a rebuild is still running', async () => {
    const registry = new EntityRegistry();
    const assets = new AssetSystem(new Scene(), registry, new ImageTextureLoader());
    registry.addEntity('e1', 'fabric-cloth-baked', new Group(), defaultTransform());

    const rebuild = assets.rebuildEntity('e1');
    registry.updateTransform('e1', { position: { x: 0, y: 0.005, z: 0 } });
    await rebuild;

    expect(registry.getRuntime('e1')?.entity.transform.position.y).toBe(0.005);
  });
});

describe('AssetSystem.setAssetImage', () => {
  it.each(['picture', 'picture-floater'] as const)('keeps the foot of %s on the ground', (kind) => {
    const registry = new EntityRegistry();
    const assets = new AssetSystem(new Scene(), registry, new ImageTextureLoader());
    assets.setImageResolver((id) => ({ id, width: 100, height: id === 'tall' ? 200 : 100 }) as never);
    registry.addEntity('e1', kind, new Group(), defaultTransform());
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const footY = () => {
      const entity = registry.getRuntime('e1')!.entity;
      const face = computeEntityFaceSize(entity, (id) => ({ width: 100, height: id === 'tall' ? 200 : 100 }) as never);
      return entity.transform.position.y - assetFootprintHeight(kind, face, 1, entity) / 2;
    };
    const before = footY();
    void assets.setAssetImage('e1', 'tall');
    void assets.setAssetImage('e1', 'square');

    expect(footY()).toBeCloseTo(before);
  });
});

describe('AssetSystem.setKindParams', () => {
  it('keeps the foot of a floater frame on the ground when the moulding grows', () => {
    const registry = new EntityRegistry();
    const assets = new AssetSystem(new Scene(), registry, new ImageTextureLoader());
    registry.addEntity('e1', 'picture-floater', new Group(), defaultTransform());
    vi.spyOn(console, 'error').mockImplementation(() => {});

    void assets.setKindParams('floaterPicture', 'e1', { frameWidthM: 0.03 });

    // Default border is 18 mm, the new one 38 mm: the center moves up by the difference.
    expect(registry.getRuntime('e1')?.entity.transform.position.y).toBeCloseTo(0.02);
  });
});
