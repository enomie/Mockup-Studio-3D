import { describe, expect, it } from 'vitest';
import type { SceneSessionState } from '@/scene/scene-api';
import { getAppState } from '@/ui/store/app-store-internals';
import { captureProjectSnapshot, parseProjectSnapshot, type ProjectSnapshot } from '../project-snapshot';
import { extractLibraryItems, extractSceneSnapshot } from './bundle-closure';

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

const image = (id: string) => ({
  id, name: id, width: 1, height: 1, orientation: 'square' as const, source: 'user' as const,
});

function project(): ProjectSnapshot {
  const base = captureProjectSnapshot(getAppState(), session, '2026-01-01T00:00:00.000Z');
  const [first] = base.scenes;
  return {
    ...base,
    libraries: {
      ...base.libraries,
      images: [image('user-a'), image('user-b'), image('user-c')],
      // An arrangement that the scene uses brings the image it uses along.
      arrangements: [
        { id: 'user-arr-1', source: 'user', name: 'Arr', cover: 'user-b' } as never,
        { id: 'user-arr-2', source: 'user', name: 'Other', cover: 'user-c' } as never,
      ],
    },
    scenes: [
      {
        ...first,
        data: { ...first.data, settings: { ...first.data.settings, activeArrangementId: 'user-arr-1' },
          session: { ...session, entities: [{ id: 'e1', imageId: 'user-a' }] as never } },
      },
      { ...first, id: 'scene-2', name: 'Second' },
    ],
  };
}

describe('extractSceneSnapshot', () => {
  it('keeps only the scene and the user entries it needs, also through other entries', () => {
    const source = project();
    const extracted = extractSceneSnapshot(source, source.scenes[0].id);
    expect(extracted.scenes.map((entry) => entry.id)).toEqual([source.scenes[0].id]);
    expect(extracted.activeSceneId).toBe(source.scenes[0].id);
    expect(extracted.libraries.images.map((entry) => entry.id)).toEqual(['user-a', 'user-b']);
    expect(extracted.libraries.arrangements.map((entry) => entry.id)).toEqual(['user-arr-1']);
    expect(parseProjectSnapshot(structuredClone(extracted))).not.toBeNull();
  });

  it('leaves out built-in materials and colors', () => {
    const source = project();
    const extracted = extractSceneSnapshot(source, source.scenes[0].id);
    expect(extracted.libraries.materials).toEqual([]);
    expect(extracted.libraries.colors).toEqual([]);
  });

  it('fails for an unknown scene', () => {
    expect(() => extractSceneSnapshot(project(), 'nope')).toThrow('does not exist');
  });
});

describe('extractLibraryItems', () => {
  it('takes an entry with the entries it needs and no scenes', () => {
    const extracted = extractLibraryItems(project(), ['user-arr-1']);
    expect(extracted.scenes).toEqual([]);
    expect(extracted.libraries.arrangements.map((entry) => entry.id)).toEqual(['user-arr-1']);
    expect(extracted.libraries.images.map((entry) => entry.id)).toEqual(['user-b']);
  });

  it('fails for an unknown entry', () => {
    expect(() => extractLibraryItems(project(), ['nope'])).toThrow('does not exist');
  });
});
