/** Pointer side of cloth pins: picking them on screen and dragging them in the view plane. */
import { Plane, Raycaster, Vector2, Vector3, type Camera, type Object3D } from 'three/webgpu';
import { VIEWPORT_CLICK_DRAG_THRESHOLD_PX } from '@/constants';
import { fabricClothPinCornerIndex, fabricClothPinEntityId } from './fabric-cloth-pins';

/** Pins are only 9 mm; they are caught within this distance on screen. */
const PIN_PICK_RADIUS_PX = 14;

export interface ClothPinControllerDeps {
  domElement: HTMLElement;
  getCamera: () => Camera;
  /** Visible pin markers of the running or frozen cloth simulation. */
  getPins: () => readonly Object3D[];
  /** Moves the cloth corner to the current position of its pin marker. */
  applyPinDrag: (entityId: string, cornerIndex: number, pin: Object3D) => void;
  /** Selects the cloth and makes the pin the active one. */
  selectPin: (entityId: string, cornerIndex: number) => void;
  setDragging: (dragging: boolean) => void;
}

export interface PinPointer {
  clientX: number;
  clientY: number;
}

interface PinDrag {
  pin: Object3D;
  entityId: string;
  cornerIndex: number;
  down: Vector2;
  moved: boolean;
  plane: Plane;
  start: Vector3;
  startOnPlane: Vector3;
}

export class ClothPinController {
  private drag: PinDrag | null = null;
  private readonly raycaster = new Raycaster();

  constructor(private readonly deps: ClothPinControllerDeps) {}

  /** Returns true when the pointer is on a pin (the camera must not orbit then). */
  begin(pointer: PinPointer): boolean {
    const pin = this.pick(pointer);
    if (!pin) {return false;}
    const entityId = fabricClothPinEntityId(pin);
    const cornerIndex = fabricClothPinCornerIndex(pin);
    if (entityId === null || cornerIndex === null) {return false;}
    const normal = this.deps.getCamera().getWorldDirection(new Vector3());
    const plane = new Plane().setFromNormalAndCoplanarPoint(normal, pin.position);
    const startOnPlane = this.pointOnPlane(pointer, plane);
    if (!startOnPlane) {return false;}
    this.drag = {
      pin,
      entityId,
      cornerIndex,
      down: new Vector2(pointer.clientX, pointer.clientY),
      moved: false,
      plane,
      start: pin.position.clone(),
      startOnPlane,
    };
    this.deps.setDragging(true);
    return true;
  }

  move(pointer: PinPointer): void {
    const drag = this.drag;
    if (!drag) {return;}
    // A click must not nudge the pin.
    drag.moved ||= drag.down.distanceTo(new Vector2(pointer.clientX, pointer.clientY))
      >= VIEWPORT_CLICK_DRAG_THRESHOLD_PX;
    const onPlane = drag.moved ? this.pointOnPlane(pointer, drag.plane) : null;
    if (!onPlane) {return;}
    drag.pin.position.copy(onPlane.sub(drag.startOnPlane).add(drag.start));
    this.deps.applyPinDrag(drag.entityId, drag.cornerIndex, drag.pin);
  }

  /**
   * Selection happens on release: selecting on press would attach the gizmo
   * under the pointer while its own press handling is still running.
   */
  end(): void {
    const drag = this.drag;
    if (!drag) {return;}
    this.drag = null;
    this.deps.setDragging(false);
    this.deps.selectPin(drag.entityId, drag.cornerIndex);
  }

  private pick(pointer: PinPointer): Object3D | null {
    const rect = this.deps.domElement.getBoundingClientRect();
    const camera = this.deps.getCamera();
    camera.updateMatrixWorld();
    let best: Object3D | null = null;
    let bestDistance = PIN_PICK_RADIUS_PX;
    for (const pin of this.deps.getPins()) {
      const projected = pin.position.clone().project(camera);
      if (Math.abs(projected.z) > 1) {continue;}
      const x = rect.left + ((projected.x + 1) / 2) * rect.width;
      const y = rect.top + ((1 - projected.y) / 2) * rect.height;
      const distance = Math.hypot(x - pointer.clientX, y - pointer.clientY);
      if (distance <= bestDistance) {
        best = pin;
        bestDistance = distance;
      }
    }
    return best;
  }

  private pointOnPlane(pointer: PinPointer, plane: Plane): Vector3 | null {
    const rect = this.deps.domElement.getBoundingClientRect();
    const ndc = new Vector2(
      ((pointer.clientX - rect.left) / rect.width) * 2 - 1,
      -((pointer.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.deps.getCamera());
    return this.raycaster.ray.intersectPlane(plane, new Vector3());
  }
}
