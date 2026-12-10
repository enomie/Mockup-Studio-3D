import { describe, expect, it } from 'vitest';
import { Group, Object3D, Scene } from 'three/webgpu';
import { hideEditorHelpers, markEditorHelper } from './export-hide-helpers';

describe('hideEditorHelpers', () => {
  it('hides tagged objects and restores only those that were visible', () => {
    const scene = new Scene();
    const content = new Object3D();
    const shown = new Group();
    const alreadyHidden = new Object3D();
    alreadyHidden.visible = false;
    markEditorHelper(shown);
    markEditorHelper(alreadyHidden);
    scene.add(content, shown, alreadyHidden);

    const restore = hideEditorHelpers(scene);
    expect([content.visible, shown.visible, alreadyHidden.visible]).toEqual([true, false, false]);

    restore();
    expect([content.visible, shown.visible, alreadyHidden.visible]).toEqual([true, true, false]);
  });
});
