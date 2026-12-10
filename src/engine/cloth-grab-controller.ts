/** Pointer side of cloth grabbing: picking, drag mapping and the radius ring. */
import {
  BufferGeometry,
  Line,
  LineBasicNodeMaterial,
  OrthographicCamera,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Vector2,
  Vector3,
  type Camera,
  type Intersection,
  type Scene,
} from 'three/webgpu';
import { DEFAULT_CLOTH_GRAB_SETTINGS, type ClothGrabSettings } from '@/scene/cloth-grab';
import { markEditorHelper } from './export-hide-helpers';
import type { FabricClothSimulationParticipant } from './fabric-cloth-simulation-participant';

const RING_SEGMENTS = 64;

export interface ClothGrabControllerDeps {
  domElement: HTMLElement;
  scene: Scene;
  getCamera: () => Camera;
  participant: FabricClothSimulationParticipant;
  /** True while the grab tool is selected and the simulation is frozen. */
  isActive: () => boolean;
  /** True while the simulation is frozen; a released cloth settles even after tool changes. */
  isFrozen: () => boolean;
  invalidate: () => void;
  onStrokeEnd: () => void;
}

export interface GrabPointer {
  clientX: number;
  clientY: number;
  shiftKey: boolean;
  altKey: boolean;
}

interface Drag {
  entityId: string;
  flatten: boolean;
  startClientY: number;
  start: Vector3;
  startOnPlane: Vector3;
  plane: Plane;
}

interface ClothHit {
  entityId: string;
  vertex: number;
  hit: Intersection;
}

export class ClothGrabController {
  private settings: ClothGrabSettings = { ...DEFAULT_CLOTH_GRAB_SETTINGS };
  private drag: Drag | null = null;
  private frame: number | null = null;
  private readonly raycaster = new Raycaster();
  private readonly ring: Line;

  constructor(private readonly deps: ClothGrabControllerDeps) {
    const points = Array.from({ length: RING_SEGMENTS + 1 }, (_, i) => {
      const angle = (i / RING_SEGMENTS) * Math.PI * 2;
      return new Vector3(Math.cos(angle), Math.sin(angle), 0);
    });
    this.ring = new Line(
      new BufferGeometry().setFromPoints(points),
      new LineBasicNodeMaterial({ color: 0x38bdf8, depthTest: false, depthWrite: false, toneMapped: false }),
    );
    this.ring.renderOrder = 1000;
    this.ring.frustumCulled = false;
    this.ring.visible = false;
    markEditorHelper(this.ring);
    deps.scene.add(this.ring);
  }

  setSettings(settings: ClothGrabSettings): void {
    this.settings = { ...settings };
    this.ring.scale.setScalar(settings.radiusM);
    this.deps.invalidate();
  }

  hideRing(): void {
    this.ring.visible = false;
    this.deps.invalidate();
  }

  hover(pointer: GrabPointer): void {
    if (!this.deps.isActive()) {
      if (this.ring.visible) {this.hideRing();}
      return;
    }
    this.placeRing(this.pick(pointer));
  }

  /** Returns true when the pointer grabbed a cloth (the camera must not orbit then). */
  begin(pointer: GrabPointer): boolean {
    if (!this.deps.isActive()) {return false;}
    const picked = this.pick(pointer);
    if (!picked) {return false;}
    const { entityId, vertex } = picked;
    const start = pointer.altKey
      ? [picked.hit.point.x, picked.hit.point.y, picked.hit.point.z] as const
      : this.deps.participant.beginGrab(entityId, vertex, this.settings.radiusM);
    if (!start) {return false;}
    const normal = this.deps.getCamera().getWorldDirection(new Vector3());
    const plane = new Plane().setFromNormalAndCoplanarPoint(normal, picked.hit.point);
    this.drag = {
      entityId,
      flatten: pointer.altKey,
      startClientY: pointer.clientY,
      start: new Vector3(...start),
      startOnPlane: picked.hit.point.clone(),
      plane,
    };
    if (pointer.altKey) {
      this.deps.participant.flattenGrab(entityId, vertex, this.settings.radiusM, true);
      this.deps.invalidate();
    } else {
      this.run();
    }
    return true;
  }

  move(pointer: GrabPointer): void {
    const drag = this.drag;
    if (!drag) {return;}
    if (drag.flatten) {
      const picked = this.pick(pointer);
      this.placeRing(picked);
      if (picked?.entityId === drag.entityId) {
        this.deps.participant.flattenGrab(drag.entityId, picked.vertex, this.settings.radiusM, false);
      }
      this.deps.invalidate();
      return;
    }
    const target = this.dragTarget(drag, pointer);
    if (!target) {return;}
    this.deps.participant.moveGrab(drag.entityId, [target.x, target.y, target.z]);
    this.ring.position.copy(target);
  }

  end(): void {
    const drag = this.drag;
    if (!drag) {return;}
    this.drag = null;
    if (!drag.flatten) {this.deps.participant.releaseGrab(drag.entityId);}
    this.deps.onStrokeEnd();
  }

  /** Runs the fabric physics frame by frame until the cloth is frozen again. */
  private run(): void {
    if (this.frame !== null) {return;}
    const tick = (): void => {
      const busy = this.deps.isFrozen() && this.deps.participant.stepGrab();
      this.deps.invalidate();
      this.frame = busy ? requestAnimationFrame(tick) : null;
    };
    this.frame = requestAnimationFrame(tick);
  }

  dispose(): void {
    if (this.frame !== null) {cancelAnimationFrame(this.frame);}
    this.ring.removeFromParent();
    this.ring.geometry.dispose();
  }

  private ndcRay(pointer: GrabPointer): Raycaster {
    const rect = this.deps.domElement.getBoundingClientRect();
    const ndc = new Vector2(
      ((pointer.clientX - rect.left) / rect.width) * 2 - 1,
      -((pointer.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.deps.getCamera());
    return this.raycaster;
  }

  private dragTarget(drag: Drag, pointer: GrabPointer): Vector3 | null {
    if (pointer.shiftKey) {
      const lift = (drag.startClientY - pointer.clientY) * this.metersPerPixel(drag.start);
      return drag.start.clone().add(new Vector3(0, lift, 0));
    }
    const onPlane = this.ndcRay(pointer).ray.intersectPlane(drag.plane, new Vector3());
    return onPlane ? onPlane.sub(drag.startOnPlane).add(drag.start) : null;
  }

  private metersPerPixel(at: Vector3): number {
    const camera = this.deps.getCamera();
    const height = this.deps.domElement.getBoundingClientRect().height;
    if (camera instanceof OrthographicCamera) {
      return (camera.top - camera.bottom) / camera.zoom / height;
    }
    const fov = camera instanceof PerspectiveCamera ? camera.fov : 45;
    return (2 * camera.position.distanceTo(at) * Math.tan((fov * Math.PI) / 360)) / height;
  }

  private pick(pointer: GrabPointer): ClothHit | null {
    const cloths = this.deps.participant.getGrabbableCloths();
    const hit = this.ndcRay(pointer).intersectObjects(cloths.map((c) => c.mesh), false).at(0);
    const cloth = cloths.find((c) => c.mesh === hit?.object);
    if (!hit?.face || !cloth) {return null;}
    const vertex = this.deps.participant.nearestVertex(
      cloth.entityId,
      [hit.face.a, hit.face.b, hit.face.c],
      [hit.point.x, hit.point.y, hit.point.z],
    );
    return vertex === null ? null : { entityId: cloth.entityId, vertex, hit };
  }

  private placeRing(picked: ClothHit | null): void {
    this.ring.visible = picked !== null;
    if (picked?.hit.face) {
      const normal = picked.hit.face.normal.clone().transformDirection(picked.hit.object.matrixWorld);
      this.ring.position.copy(picked.hit.point);
      this.ring.lookAt(picked.hit.point.clone().add(normal));
      this.ring.scale.setScalar(this.settings.radiusM);
    }
    this.deps.invalidate();
  }
}
