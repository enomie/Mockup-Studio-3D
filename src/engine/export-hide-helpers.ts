/**
 * Editor aids (gizmo, pin markers, point handles, grids, light beams) share the main
 * scene with the content; tagged objects are left out of image exports.
 */
import type { Object3D } from 'three/webgpu';

const EDITOR_HELPER_FLAG = 'editorHelper';

export function markEditorHelper(object: Object3D): void {
  object.userData[EDITOR_HELPER_FLAG] = true;
}

/** Hides all visible editor helpers; returns a callback that shows exactly those again. */
export function hideEditorHelpers(scene: Object3D): () => void {
  const hidden: Object3D[] = [];
  scene.traverse((object) => {
    if (object.userData[EDITOR_HELPER_FLAG] === true && object.visible) {
      object.visible = false;
      hidden.push(object);
    }
  });
  return () => {
    for (const object of hidden) {object.visible = true;}
  };
}
