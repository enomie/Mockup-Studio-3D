import { describe, expect, it } from 'vitest';
import type { SceneSessionState } from '@/scene/scene-api';
import { getAppState } from '@/ui/store/app-store-internals';
import { captureProjectSnapshot, parseProjectSnapshot, type ProjectSnapshot } from '../project-snapshot';
import { findCollisions, mergeProjectSnapshots } from './bundle-merge';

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

const OLD = '11111111-1111-4111-8111-111111111111';
const NEW = '22222222-2222-4222-8222-222222222222';
const image = (name: string, uuid = OLD) => ({
  id: `user-${uuid}`, name, width: 1, height: 1, orientation: 'square' as const, source: 'user' as const,
});

function project(overrides: (snapshot: ProjectSnapshot) => ProjectSnapshot = (snapshot) => snapshot): ProjectSnapshot {
  return overrides(captureProjectSnapshot(getAppState(), session, '2026-01-01T00:00:00.000Z'));
}

function withImage(snapshot: ProjectSnapshot, entry: ReturnType<typeof image>): ProjectSnapshot {
  return { ...snapshot, libraries: { ...snapshot.libraries, images: [...snapshot.libraries.images, entry] } };
}

function withScene(snapshot: ProjectSnapshot, id: string, imageId?: string): ProjectSnapshot {
  const [first] = snapshot.scenes;
  const data = imageId
    ? { ...first.data, settings: { ...first.data.settings, marker: imageId } }
    : first.data;
  return { ...snapshot, scenes: [...snapshot.scenes, { ...first, id, name: id, data }] };
}

describe('findCollisions', () => {
  it('ignores identical and new entries and counts different ones', () => {
    const local = withImage(project(), image('mine'));
    expect(findCollisions(local, withImage(project(), image('mine')))).toEqual({});
    expect(findCollisions(local, withImage(project(), image('theirs', NEW)))).toEqual({});
    expect(findCollisions(local, withImage(project(), image('theirs')))).toEqual({ images: 1 });
  });
});

describe('mergeProjectSnapshots', () => {
  it('adds new entries and keeps local settings and the active scene', () => {
    const local = project();
    const incoming = withScene(withImage(project(), image('new', NEW)), 'scene-x');
    const { snapshot, importedImages } = mergeProjectSnapshots(local, incoming, 'skip');
    expect(snapshot.libraries.images.map((entry) => entry.name)).toEqual(['new']);
    expect(snapshot.scenes.map((entry) => entry.id)).toEqual([local.scenes[0].id, 'scene-x']);
    expect(snapshot.activeSceneId).toBe(local.activeSceneId);
    expect([...importedImages]).toEqual([[`user-${NEW}`, `user-${NEW}`]]);
    expect(parseProjectSnapshot(structuredClone(snapshot))).not.toBeNull();
  });

  it('skip keeps the local entry, overwrite takes the imported one', () => {
    const local = withImage(project(), image('mine'));
    const incoming = withImage(project(), image('theirs'));
    const skipped = mergeProjectSnapshots(local, incoming, 'skip');
    expect(skipped.snapshot.libraries.images.map((entry) => entry.name)).toEqual(['mine']);
    expect(skipped.importedImages.size).toBe(0);
    const overwritten = mergeProjectSnapshots(local, incoming, 'overwrite');
    expect(overwritten.snapshot.libraries.images.map((entry) => entry.name)).toEqual(['theirs']);
    expect(overwritten.importedImages.size).toBe(1);
  });

  it('copy gives clashing entries new IDs and rewrites references to them', () => {
    const local = withImage(project(), image('mine'));
    const incoming = withScene(withImage(project(), image('theirs')), 'scene-x', `user-${OLD}`);
    const { snapshot, importedImages } = mergeProjectSnapshots(local, incoming, 'copy', () => NEW);
    expect(snapshot.libraries.images.map((entry) => [entry.id, entry.name])).toEqual([
      [`user-${OLD}`, 'mine'],
      [`user-${NEW}`, 'theirs'],
    ]);
    expect(importedImages.get(`user-${NEW}`)).toBe(`user-${OLD}`);
    const added = snapshot.scenes.find((entry) => entry.id === 'scene-x');
    expect((added?.data.settings as unknown as Record<string, unknown>).marker).toBe(`user-${NEW}`);
  });

  it('copies a clashing scene with a new ID', () => {
    const local = withScene(project(), 'scene-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    const clash = withScene(project(), 'scene-aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    clash.scenes[1] = { ...clash.scenes[1], name: 'Other' };
    const { snapshot } = mergeProjectSnapshots(local, clash, 'copy', () => NEW);
    expect(snapshot.scenes.map((entry) => entry.name)).toEqual([local.scenes[0].name, local.scenes[1].name, 'Other']);
    expect(snapshot.scenes[2].id).toBe(`scene-${NEW}`);
  });

  it('cannot copy a built-in entry: it stays as the local one', () => {
    const local = project();
    const [first] = local.libraries.materials;
    const incoming = project();
    incoming.libraries.materials = [{ ...first, name: 'Edited elsewhere' }, ...local.libraries.materials.slice(1)];
    const copied = mergeProjectSnapshots(local, incoming, 'copy');
    expect(copied.snapshot.libraries.materials).toEqual(local.libraries.materials);
    const overwritten = mergeProjectSnapshots(local, incoming, 'overwrite');
    expect(overwritten.snapshot.libraries.materials[0].name).toBe('Edited elsewhere');
  });
});
