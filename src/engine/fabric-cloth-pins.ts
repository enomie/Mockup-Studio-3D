import { markEditorHelper } from './export-hide-helpers';
import {
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  type Object3D,
  type Scene,
} from 'three/webgpu';
import { vec3Get, vec3Set } from '@/physics/cloth/float-buffer';

const FABRIC_CLOTH_PIN_MESH_ROLE = 'fabricClothPin';

const PIN_RADIUS_M = 0.009;
const PIN_COLOR = 0x0284c7;
const ACTIVE_PIN_COLOR = 0xf59e0b;

export class FabricClothPinSet {
  readonly pinAnchors: Mesh[] = [];

  constructor(
    private readonly scene: Scene,
    readonly entityId: string,
  ) {
    const pinGeo = new SphereGeometry(PIN_RADIUS_M, 16, 16);

    for (let c = 0; c < 4; c++) {
      // One material per pin so the active one can be coloured.
      const pinMesh = new Mesh(
        pinGeo,
        new MeshStandardMaterial({ color: PIN_COLOR, roughness: 0.2, metalness: 0.8 }),
      );
      pinMesh.castShadow = true;
      pinMesh.userData.assetMeshRole = FABRIC_CLOTH_PIN_MESH_ROLE;
      pinMesh.userData.fabricClothEntityId = entityId;
      pinMesh.userData.cornerIndex = c;
      markEditorHelper(pinMesh);
      this.scene.add(pinMesh);
      this.pinAnchors.push(pinMesh);
    }
  }

  syncFromWorldCenterline(
    cornerIndexMap: readonly number[],
    pos: Float32Array,
  ): void {
    for (let c = 0; c < 4; c++) {
      const vIdx = cornerIndexMap[c];
      const pin = this.pinAnchors[c];
      const [x, y, z] = vec3Get(pos, vIdx);
      pin.position.set(x, y, z);
    }
  }

  snapPinsToClothCorners(
    cornerIndexMap: readonly number[],
    pos: Float32Array,
    pinnedCornersCount: number,
    fromCorner = 0,
    oldPos?: Float32Array,
  ): void {
    for (let c = fromCorner; c < pinnedCornersCount; c++) {
      const vIdx = cornerIndexMap[c];
      const pin = this.pinAnchors[c];
      const [x, y, z] = vec3Get(pos, vIdx);
      pin.position.set(x, y, z);
      if (oldPos) {
        vec3Set(oldPos, vIdx, x, y, z);
      }
    }
  }

  applyVisibility(pinnedCornersCount: number, visible = true): void {
    for (let c = 0; c < 4; c++) {
      this.pinAnchors[c].visible = visible && c < pinnedCornersCount;
    }
  }

  setActivePin(cornerIndex: number | null): void {
    this.pinAnchors.forEach((pin, corner) => {
      (pin.material as MeshStandardMaterial).color.setHex(
        corner === cornerIndex ? ACTIVE_PIN_COLOR : PIN_COLOR,
      );
    });
  }

  getPickables(): Mesh[] {
    return this.pinAnchors.filter((pin) => pin.visible);
  }

  getPinMesh(index: number): Mesh | undefined {
    return this.pinAnchors[index];
  }

  getPinWorldPositions(): FabricClothPinWorldPosition[] {
    return this.pinAnchors.map((p) => ({
      x: p.position.x,
      y: p.position.y,
      z: p.position.z,
    }));
  }

  dispose(): void {
    for (const pin of this.pinAnchors) {
      this.scene.remove(pin);
      (pin.material as MeshStandardMaterial).dispose();
    }
    const first = this.pinAnchors[0];
    first.geometry.dispose();
    this.pinAnchors.length = 0;
  }
}

export interface FabricClothPinWorldPosition {
  x: number;
  y: number;
  z: number;
}

interface FabricClothPinUserData {
  assetMeshRole?: string;
  cornerIndex?: number;
  fabricClothEntityId?: string;
}

function pinUserData(object: Object3D): FabricClothPinUserData {
  return object.userData as FabricClothPinUserData;
}

function isFabricClothPinObject(object: Object3D): boolean {
  return pinUserData(object).assetMeshRole === FABRIC_CLOTH_PIN_MESH_ROLE;
}

export function fabricClothPinCornerIndex(object: Object3D): number | null {
  if (!isFabricClothPinObject(object)) {return null;}
  const corner = pinUserData(object).cornerIndex;
  if (typeof corner !== 'number') {return null;}
  return corner;
}

export function fabricClothPinEntityId(object: Object3D): string | null {
  if (!isFabricClothPinObject(object)) {return null;}
  const id = pinUserData(object).fabricClothEntityId;
  if (typeof id !== 'string') {return null;}
  return id;
}
