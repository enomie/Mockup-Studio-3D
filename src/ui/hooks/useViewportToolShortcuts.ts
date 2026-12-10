import { useEffect } from 'react';
import { VIEWPORT_TOOL_BY_KEY } from '@/ui/shell/viewport-tools';
import { canGrabCloth, getAppState, setClothGrabSettings, setMode } from '@/ui/store/app-store';
import { CLOTH_GRAB_RADIUS_RANGE } from '@/scene/cloth-grab';

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {return false;}
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {return true;}
  if (target.isContentEditable) {return true;}
  return Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
}

export function useViewportToolShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) {return;}
      if (isEditableTarget(event.target)) {return;}

      const key = event.key.toLowerCase();
      const { mode: activeMode, clothGrab } = getAppState();
      if (key === 'g') {
        if (activeMode === 'grab') {setMode('select');}
        else if (canGrabCloth()) {setMode('grab');}
        return;
      }
      if (activeMode === 'grab' && (key === '[' || key === ']' || key === 'escape')) {
        event.preventDefault();
        if (key === 'escape') {setMode('select');}
        else {
          const delta = (key === ']' ? 1 : -1) * CLOTH_GRAB_RADIUS_RANGE.step;
          setClothGrabSettings({ radiusM: clothGrab.radiusM + delta });
        }
        return;
      }
      if (!(key in VIEWPORT_TOOL_BY_KEY)) {return;}
      const mode = VIEWPORT_TOOL_BY_KEY[key];

      event.preventDefault();
      setMode(mode);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => { window.removeEventListener('keydown', onKeyDown); };
  }, []);
}
