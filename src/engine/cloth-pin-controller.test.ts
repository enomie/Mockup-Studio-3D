import { PerspectiveCamera, Scene, type Object3D } from 'three/webgpu';
import { describe, expect, it, vi } from 'vitest';
import { ClothPinController } from './cloth-pin-controller';
import { FabricClothPinSet } from './fabric-cloth-pins';

function setup() {
  const camera = new PerspectiveCamera(45, 1, 0.01, 10);
  camera.position.set(0, 0, 1);
  const pins = new FabricClothPinSet(new Scene(), 'e1');
  pins.applyVisibility(2);
  pins.pinAnchors[1].position.set(0.2, 0, 0);
  const domElement = {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 800 }),
  } as unknown as HTMLElement;
  const applyPinDrag = vi.fn<(id: string, corner: number, pin: Object3D) => void>();
  const selectPin = vi.fn<(id: string, corner: number) => void>();
  const controller = new ClothPinController({
    domElement,
    getCamera: () => camera,
    getPins: () => pins.getPickables(),
    applyPinDrag,
    selectPin,
    setDragging: () => undefined,
  });
  return { controller, pins, applyPinDrag, selectPin };
}

describe('ClothPinController', () => {
  it('catches a pin near the pointer and selects it on release without moving it', () => {
    const { controller, applyPinDrag, selectPin } = setup();
    expect(controller.begin({ clientX: 410, clientY: 400 })).toBe(true);
    controller.move({ clientX: 411, clientY: 400 });
    controller.end();
    expect(applyPinDrag).not.toHaveBeenCalled();
    expect(selectPin).toHaveBeenCalledWith('e1', 0);
  });

  it('ignores presses away from every visible pin', () => {
    const { controller } = setup();
    expect(controller.begin({ clientX: 440, clientY: 400 })).toBe(false);
  });

  it('drags the pin in the view plane, keeping the grab offset', () => {
    const { controller, pins, applyPinDrag } = setup();
    controller.begin({ clientX: 405, clientY: 400 });
    controller.move({ clientX: 405, clientY: 300 });
    expect(applyPinDrag).toHaveBeenCalledWith('e1', 0, pins.pinAnchors[0]);
    expect(pins.pinAnchors[0].position.x).toBeCloseTo(0);
    expect(pins.pinAnchors[0].position.y).toBeGreaterThan(0.05);
  });
});
