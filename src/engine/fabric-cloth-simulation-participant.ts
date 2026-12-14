import {
  defaultFabricClothParams,
  FABRIC_CLOTH_REST_PLANE_XY_ATTR,
  isFabricClothAssetKind,
  type FabricClothPins,
  type FabricClothSimParams,
} from '@/scene/asset-fabric-cloth';
import { verletParamsFromFabricCloth } from '@/physics/cloth/verlet-params';
import { buildSceneColliderSnapshot } from '@/physics/cloth/build-scene-collider-snapshot';
import type { EntityRegistry } from './entity-registry';
import {
  beginClothGrip,
  flattenCloth,
  freezeClothGrab,
  stepClothGrab,
  type ClothGrabTarget,
  type ClothGrip,
} from './fabric-cloth-grab';
import { FabricClothPinSet } from './fabric-cloth-pins';
import {
  applyPinWorldPositionsToBinding,
  buildPinsEntityLocal,
  clampTargets,
  pinWorldQuaternion,
  createFabricClothVerletBinding,
  flushBindingPlane,
  pinPositionsWorldFromEntity,
  restoreFabricClothVerletMesh,
  setCornerWorldPosition,
  stepFabricClothVerletBinding,
  wakeFabricClothVerletBinding,
  type FabricClothVerletBinding,
} from './fabric-cloth-verlet-session';
import { Box3, Euler, Mesh, Quaternion, Vector3, type Object3D, type Scene } from 'three/webgpu';

const GRAB_UNDO_LIMIT = 40;
/** Frames the released cloth keeps falling before it is frozen again. */
const GRAB_SETTLE_FRAMES = 60;

interface SessionEntry {
  grip?: ClothGrip | null;
  /** Frames left until a released cloth is frozen again. */
  settle?: number;
  binding: FabricClothVerletBinding;
  pinSet: FabricClothPinSet;
}

function findFabricClothMesh(root: Object3D): Mesh | null {
  let found: Mesh | null = null;
  root.traverse((child) => {
    if (found) {return;}
    if (child instanceof Mesh && child.userData.assetMeshRole === 'fabricCloth') {
      found = child;
    }
  });
  return found;
}

/** CPU Verlet fabric cloth during world physics session. */
export class FabricClothSimulationParticipant {
  private readonly entries = new Map<string, SessionEntry>();

  constructor(
    private readonly registry: EntityRegistry,
    private readonly scene: Scene,
  ) {}

  /** Positions before each hand-shaping stroke, newest last. */
  private grabUndo: { entityId: string; pos: Float32Array }[] = [];
  /** Cloths shaped by hand since their last bake. */
  private readonly unbaked = new Set<string>();
  private grabRevision = 0;
  private lastGrabbedId: string | null = null;

  getGrabbableCloths(): { entityId: string; mesh: Mesh }[] {
    return [...this.entries]
      .filter(([entityId]) => this.registry.getRuntime(entityId)?.entity.visible)
      .map(([entityId, entry]) => ({ entityId, mesh: entry.binding.clothMesh }));
  }

  nearestVertex(entityId: string, candidates: readonly number[], point: readonly number[]): number | null {
    const binding = this.entries.get(entityId)?.binding;
    if (!binding) {return null;}
    const distance = (i: number) => Math.hypot(
      binding.pos[i * 3] - point[0], binding.pos[i * 3 + 1] - point[1], binding.pos[i * 3 + 2] - point[2],
    );
    const inGrid = candidates.map((i) => i % binding.numVertices);
    return inGrid.reduce((best, i) => (distance(i) < distance(best) ? i : best), inGrid[0]);
  }

  /** Holds a patch around the vertex and returns its world position. */
  beginGrab(entityId: string, vertex: number, radiusM: number): [number, number, number] | null {
    const entry = this.entries.get(entityId);
    if (!entry) {return null;}
    this.saveGrabUndo(entityId, entry);
    entry.grip = beginClothGrip(this.grabTarget(entry), vertex, radiusM);
    entry.settle = 0;
    return entry.grip.start;
  }

  moveGrab(entityId: string, to: readonly [number, number, number]): void {
    const grip = this.entries.get(entityId)?.grip;
    if (grip) {grip.to = [...to];}
  }

  releaseGrab(entityId: string): void {
    const entry = this.entries.get(entityId);
    if (!entry?.grip) {return;}
    entry.grip = null;
    entry.settle = GRAB_SETTLE_FRAMES;
  }

  /** Advances held and settling cloths by one frame; false when everything is frozen. */
  stepGrab(): boolean {
    let busy = false;
    for (const [entityId, entry] of this.entries) {
      const runtime = this.registry.getRuntime(entityId);
      if (!runtime || (!entry.grip && !entry.settle)) {continue;}
      const fabric = runtime.entity.fabricClothParams ?? defaultFabricClothParams();
      const target = this.grabTarget(entry);
      stepClothGrab(target, entry.grip ?? null, verletParamsFromFabricCloth({
        physics: fabric.physics,
        sceneColliders: buildSceneColliderSnapshot(this.registry, { worldSessionActive: true }),
        pins: clampTargets(entry.binding, runtime.object, fabric.sim),
      }));
      if (!entry.grip) {
        entry.settle = (entry.settle ?? 1) - 1;
        if (entry.settle <= 0) {freezeClothGrab(target);}
      }
      flushBindingPlane(entry.binding);
      busy = true;
    }
    return busy;
  }

  /** Smooths around a vertex; `newStroke` records an undo step. */
  flattenGrab(entityId: string, vertex: number, radiusM: number, newStroke: boolean): void {
    const entry = this.entries.get(entityId);
    if (!entry) {return;}
    if (newStroke) {this.saveGrabUndo(entityId, entry);}
    flattenCloth(this.grabTarget(entry), vertex, radiusM);
    flushBindingPlane(entry.binding);
  }

  /** The cloth a bake applies to: the selected one, else the last grabbed, else the only one. */
  getBakeTargetId(selectedId: string | null): string | null {
    const ids = this.getGrabbableCloths().map((cloth) => cloth.entityId);
    const preferred = [selectedId, this.lastGrabbedId].find((id) => id !== null && ids.includes(id));
    return preferred ?? (ids.length === 1 ? ids[0] : null);
  }

  /** Box center (X/Z) and lowest point of a cloth in its entity space, as a world position. */
  getClothBasePosition(entityId: string): Vector3 | null {
    const binding = this.entries.get(entityId)?.binding;
    const root = this.registry.getRuntime(entityId)?.object;
    if (!binding || !root) {return null;}
    root.updateWorldMatrix(true, false);
    const box = new Box3();
    const point = new Vector3();
    for (let i = 0; i < binding.numVertices; i++) {
      box.expandByPoint(root.worldToLocal(point.fromArray(binding.pos, i * 3)));
    }
    const base = box.getCenter(new Vector3()).setY(box.min.y);
    return root.localToWorld(base);
  }

  /** Records the bake and hides the pin markers of the source cloth. */
  markBaked(entityId: string): void {
    this.unbaked.delete(entityId);
    this.entries.get(entityId)?.pinSet.applyVisibility(0, false);
  }

  getGrabRevision(): number {
    return this.grabRevision;
  }

  private touchGrab(entityId: string): void {
    this.unbaked.add(entityId);
    this.grabRevision += 1;
    this.lastGrabbedId = entityId;
  }

  private saveGrabUndo(entityId: string, entry: SessionEntry): void {
    this.touchGrab(entityId);
    this.grabUndo = [
      ...this.grabUndo.slice(1 - GRAB_UNDO_LIMIT),
      { entityId, pos: entry.binding.pos.slice() },
    ];
  }

  hasGrabEdits(): boolean {
    return this.unbaked.size > 0;
  }

  undoGrab(): boolean {
    const step = this.grabUndo.pop();
    const entry = step ? this.entries.get(step.entityId) : undefined;
    if (!step || !entry) {return false;}
    entry.grip = null;
    entry.settle = 0;
    this.touchGrab(step.entityId);
    entry.binding.pos.set(step.pos);
    entry.binding.oldPos.set(step.pos);
    flushBindingPlane(entry.binding);
    return true;
  }

  private grabTarget(entry: SessionEntry): ClothGrabTarget {
    const { binding } = entry;
    return {
      nx: binding.grid.nx,
      restPlane: binding.clothMesh.geometry.getAttribute(FABRIC_CLOTH_REST_PLANE_XY_ATTR).array,
      state: {
        numVertices: binding.numVertices,
        pos: binding.pos,
        oldPos: binding.oldPos,
        pinnedFlags: binding.pinnedFlags,
        constraints: binding.constraints,
        contactFlags: binding.contactFlags,
        contactNormals: binding.contactNormals,
      },
    };
  }

  spawnSessionDynamics(): void {
    this.clearSessionDynamics();
    for (const entity of this.registry.getEntities()) {
      if (!entity.visible || !isFabricClothAssetKind(entity.assetKind)) {continue;}
      this.spawnOne(entity.id);
    }
  }

  spawnOne(entityId: string): void {
    const runtime = this.registry.getRuntime(entityId);
    if (!runtime || !isFabricClothAssetKind(runtime.entity.assetKind)) {return;}

    const clothMesh = findFabricClothMesh(runtime.object);
    if (!clothMesh) {return;}

    const binding = createFabricClothVerletBinding(
      clothMesh,
      runtime.entity,
      runtime.object,
    );
    const pinSet = new FabricClothPinSet(this.scene, entityId);
    const sim = runtime.entity.fabricClothParams?.sim ?? defaultFabricClothParams().sim;
    this.syncPinsAfterSimChange(entityId, binding, pinSet, runtime.object, sim, 0);
    this.entries.set(entityId, { binding, pinSet });
  }

  hasBinding(entityId: string): boolean {
    return this.entries.has(entityId);
  }

  getClothMeshForBake(entityId: string): Mesh | null {
    return this.entries.get(entityId)?.binding.clothMesh ?? null;
  }

  /** Flushes the cloth plane from Verlet state and returns the binding for bake. */
  getBindingForBake(entityId: string): FabricClothVerletBinding | null {
    const entry = this.entries.get(entityId);
    if (!entry) {
      return null;
    }
    flushBindingPlane(entry.binding);
    return entry.binding;
  }

  getPinMesh(entityId: string, cornerIndex: number): Mesh | undefined {
    return this.entries.get(entityId)?.pinSet.getPinMesh(cornerIndex);
  }

  getPinPickables(): Mesh[] {
    return [...this.entries.values()].flatMap((entry) => entry.pinSet.getPickables());
  }

  /** Colours one pin as active; every other pin gets the normal colour. */
  setActivePin(entityId: string | null, cornerIndex: number): void {
    for (const [id, entry] of this.entries) {
      entry.pinSet.setActivePin(id === entityId ? cornerIndex : null);
    }
  }

  removeOne(entityId: string): void {
    const entry = this.entries.get(entityId);
    if (!entry) {return;}
    this.grabUndo = this.grabUndo.filter((step) => step.entityId !== entityId);
    this.unbaked.delete(entityId);
    restoreFabricClothVerletMesh(entry.binding);
    entry.pinSet.dispose();
    this.entries.delete(entityId);
  }

  clearSessionDynamics(): void {
    for (const entityId of [...this.entries.keys()]) {
      this.removeOne(entityId);
    }
  }

  refreshOne(entityId: string): void {
    if (!this.entries.has(entityId)) {return;}
    this.removeOne(entityId);
    this.spawnOne(entityId);
  }

  setAllSleeping(_sleeping: boolean): void {
    // Pause stops WorldPhysicsSession.tick; no Rapier soft body to disable.
  }

  wakeSimulation(entityId: string): void {
    const entry = this.entries.get(entityId);
    if (!entry) {return;}
    wakeFabricClothVerletBinding(entry.binding);
  }

  /** Turns a clamp to the orientation of its marker. */
  applyPinRotate(entityId: string, cornerIndex: number, pinObject: Object3D): void {
    const entry = this.entries.get(entityId);
    const runtime = this.registry.getRuntime(entityId);
    const sim = runtime?.entity.fabricClothParams?.sim;
    if (!entry || !runtime || !sim) {return;}
    const local = runtime.object.getWorldQuaternion(new Quaternion()).invert()
      .multiply(pinObject.quaternion);
    const euler = new Euler().setFromQuaternion(local);
    const pins = sim.pins.map((pin, c) =>
      c === cornerIndex ? { ...pin, rotation: { x: euler.x, y: euler.y, z: euler.z } } : pin,
    ) as FabricClothPins;
    this.registry.setKindParams('fabricCloth', entityId, { sim: { ...sim, pins } });
    wakeFabricClothVerletBinding(entry.binding);
  }

  /** Frozen cloth: lets the cloth follow changed pins for a while (see `stepGrab`). */
  followPins(entityId: string): void {
    const entry = this.entries.get(entityId);
    if (!entry) {return;}
    entry.grip = null;
    entry.settle = GRAB_SETTLE_FRAMES;
    this.touchGrab(entityId);
  }

  applyPinDrag(entityId: string, cornerIndex: number, pinObject: Object3D): void {
    const entry = this.entries.get(entityId);
    const runtime = this.registry.getRuntime(entityId);
    if (!entry || !runtime) {return;}

    setCornerWorldPosition(
      entry.binding,
      cornerIndex,
      pinObject.position.x,
      pinObject.position.y,
      pinObject.position.z,
      true,
    );
    entry.pinSet.syncFromWorldCenterline(
      entry.binding.cornerIndexMap,
      entry.binding.pos,
    );

    const currentSim =
      runtime.entity.fabricClothParams?.sim ?? defaultFabricClothParams().sim;
    const pins = buildPinsEntityLocal(
      runtime.object,
      entry.pinSet.getPinWorldPositions(),
      currentSim.pins,
    );
    this.registry.setKindParams('fabricCloth', entityId, {
      sim: { ...currentSim, pins },
    });
  }


  onSimPinsChanged(
    entityId: string,
    prevCount: number,
    nextSim: FabricClothSimParams,
  ): void {
    const entry = this.entries.get(entityId);
    const runtime = this.registry.getRuntime(entityId);
    if (!entry || !runtime) {return;}

    const { binding, pinSet } = entry;
    const nextCount = nextSim.pinnedCornersCount;

    if (nextCount > prevCount) {
      pinSet.snapPinsToClothCorners(
        binding.cornerIndexMap,
        binding.pos,
        nextCount,
        prevCount,
        binding.oldPos,
      );
      const pins = buildPinsEntityLocal(
        runtime.object,
        pinSet.getPinWorldPositions(),
        nextSim.pins,
      );
      const currentSim =
        runtime.entity.fabricClothParams?.sim ?? defaultFabricClothParams().sim;
      this.registry.setKindParams('fabricCloth', entityId, {
        sim: { ...currentSim, pins },
      });
      applyPinWorldPositionsToBinding(
        binding,
        nextCount,
        pinPositionsWorldFromEntity(runtime.object, {
          ...nextSim,
          pins,
        }),
      );
    } else if (nextCount < prevCount) {
      applyPinWorldPositionsToBinding(
        binding,
        nextCount,
        pinPositionsWorldFromEntity(runtime.object, nextSim),
      );
    }

    this.syncPinsAfterSimChange(
      entityId,
      binding,
      pinSet,
      runtime.object,
      nextSim,
      prevCount,
    );
  }

  private syncPinsAfterSimChange(
    _entityId: string,
    binding: FabricClothVerletBinding,
    pinSet: FabricClothPinSet,
    entityRoot: Object3D,
    sim: FabricClothSimParams,
    _prevCount: number,
  ): void {
    pinSet.applyVisibility(sim.pinnedCornersCount, true);
    sim.pins.forEach((pin, corner) => {
      pinSet.setClamp(corner, pin.radiusM, pinWorldQuaternion(entityRoot, pin.rotation));
    });
    pinSet.syncFromWorldCenterline(binding.cornerIndexMap, binding.pos);
    applyPinWorldPositionsToBinding(
      binding,
      sim.pinnedCornersCount,
      pinPositionsWorldFromEntity(entityRoot, sim),
    );
    flushBindingPlane(binding);
  }

  syncEntityTransformsFromPhysics(): void {
    const snapshot = buildSceneColliderSnapshot(this.registry, {
      worldSessionActive: true,
    });

    for (const [entityId, entry] of this.entries) {
      const runtime = this.registry.getRuntime(entityId);
      if (!runtime) {continue;}
      stepFabricClothVerletBinding(
        entry.binding,
        runtime.entity,
        runtime.object,
        snapshot,
      );
      entry.pinSet.syncFromWorldCenterline(
        entry.binding.cornerIndexMap,
        entry.binding.pos,
      );
    }
  }

  dispose(): void {
    this.clearSessionDynamics();
  }
}
