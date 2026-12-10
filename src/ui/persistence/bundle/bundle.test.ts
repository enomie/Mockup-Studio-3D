import { describe, expect, it } from 'vitest';
import type { SceneSessionState } from '@/scene/scene-api';
import { getAppState } from '@/ui/store/app-store-internals';
import { captureProjectSnapshot } from '../project-snapshot';
import { BundleError } from './bundle-format';
import { parseProjectBundle } from './bundle-read';
import { buildProjectBundle, serializeBundle } from './bundle-write';

const session: SceneSessionState = {
  entities: [],
  patchNodes: [],
  cameraView: {
    projection: 'perspective',
    position: { x: 1, y: 1, z: 1 },
    target: { x: 0, y: 0, z: 0 },
    fov: 40,
    orthoZoom: 1,
  },
  cameraSlots: [null, null, null],
  gravityScale: 1,
};

function snapshotWithImage() {
  const state = getAppState();
  return captureProjectSnapshot({
    ...state,
    images: [
      ...state.images,
      {
        id: 'user-1', name: 'a.png', url: 'blob:x', objectUrl: 'blob:x',
        width: 1, height: 1, orientation: 'square', source: 'user',
      },
    ],
  }, session, '2026-01-01T00:00:00.000Z');
}

describe('project bundle', () => {
  it('round-trips the snapshot and the image files', async () => {
    const snapshot = snapshotWithImage();
    const file = new Blob(['hello image'], { type: 'image/png' });
    const bundle = await buildProjectBundle(snapshot, (id) => (id === 'user-1' ? file : undefined));
    const parsed = parseProjectBundle(serializeBundle(bundle));
    expect(parsed.snapshot).toEqual(snapshot);
    const restored = parsed.images.get('user-1');
    expect(restored?.type).toBe('image/png');
    expect(await (restored!).text()).toBe('hello image');
  });

  it('keeps the scope of a scene bundle', async () => {
    const bundle = await buildProjectBundle(snapshotWithImage(), () => new Blob(['x'], { type: 'image/png' }), 'scene');
    expect(parseProjectBundle(serializeBundle(bundle)).scope).toBe('scene');
  });

  it('reads library entries without scenes', async () => {
    const snapshot = { ...snapshotWithImage(), scenes: [], activeSceneId: '' };
    const bundle = await buildProjectBundle(snapshot, () => new Blob(['x'], { type: 'image/png' }), 'items');
    const parsed = parseProjectBundle(serializeBundle(bundle));
    expect(parsed.scope).toBe('items');
    expect(parsed.snapshot.scenes).toEqual([]);
    expect(parsed.images.size).toBe(1);
    const withScene = { ...bundle, data: snapshotWithImage() };
    expect(() => parseProjectBundle(JSON.stringify(withScene))).toThrow('damaged');
  });

  it('fails to build when an image file is missing', async () => {
    await expect(buildProjectBundle(snapshotWithImage(), () => undefined)).rejects.toThrow(BundleError);
  });

  it('rejects files that are not valid bundles', async () => {
    const snapshot = snapshotWithImage();
    const bundle = await buildProjectBundle(snapshot, () => new Blob(['x'], { type: 'image/png' }));
    const parse = (value: unknown) => () => parseProjectBundle(JSON.stringify(value));

    expect(() => parseProjectBundle('not json')).toThrow('not valid JSON');
    expect(parse({ hello: 1 })).toThrow('not a Mockup Studio project file');
    expect(parse({ ...bundle, bundleVersion: 99 })).toThrow('incompatible version');
    expect(parse({ ...bundle, scope: 'everything' })).toThrow('library entries');
    expect(parse({ ...bundle, data: { ...bundle.data, schemaVersion: 99 } })).toThrow('incompatible version');
    expect(parse({ ...bundle, data: { ...bundle.data, scenes: [] } })).toThrow('damaged');
    expect(parse({ ...bundle, images: {} })).toThrow('is missing');
    expect(parse({ ...bundle, images: { 'user-1': { mimeType: 'text/html', base64: 'eA==' } } })).toThrow('is missing');
    expect(parse({ ...bundle, images: { 'user-1': { mimeType: 'image/png', base64: '***' } } })).toThrow('damaged');
  });
});
