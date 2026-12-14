import { markEditorHelper } from './export-hide-helpers';
import {
  CircleGeometry,
  DoubleSide,
  Mesh,
  MeshBasicNodeMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  type Object3D,
  type Quaternion,
  type Scene,
} from 'three/webgpu';
import { vec3Get, vec3Set } from '@/physics/cloth/float-buffer';

const FABRIC_CLOTH_PIN_MESH_ROLE = 'fabricClothPin';

const PIN_RADIUS_M = 0.009;
const PIN_COLOR = 0x0284c7;
const ACTIVE_PIN_COLOR = 0xf59e0b;

export class FabricClothPinSet {
  readonly pinAnchors: Mesh[] = [];
  /** Flat disc per pin that shows size and orientation of its clamp. */
  private readonly clamps: Mesh<CircleGeometry, MeshBasicNodeMaterial>[] = [];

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
      const clamp = new Mesh(
        new CircleGeometry(1, 48).rotateX(-Math.PI / 2),
        new MeshBasicNodeMaterial({
          color: PIN_COLOR,
          side: DoubleSide,
          transparent: true,
          opacity: 0.3,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      clamp.visible = false;
      markEditorHelper(clamp);
      pinMesh.add(clamp);
      this.clamps.push(clamp);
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

  /** Shows the clamp disc (hidden for a needle) and turns the marker with it. */
  setClamp(cornerIndex: number, radiusM: number, quaternion: Quaternion): void {
    this.pinAnchors[cornerIndex].quaternion.copy(quaternion);
    const clamp = this.clamps[cornerIndex];
    clamp.visible = radiusM > 0;
    clamp.scale.setScalar(Math.max(radiusM, PIN_RADIUS_M));
  }

  setActivePin(cornerIndex: number | null): void {
    this.pinAnchors.forEach((pin, corner) => {
      const color = corner === cornerIndex ? ACTIVE_PIN_COLOR : PIN_COLOR;
      (pin.material as MeshStandardMaterial).color.setHex(color);
      this.clamps[corner].material.color.setHex(color);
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
    for (const clamp of this.clamps) {
      clamp.geometry.dispose();
      clamp.material.dispose();
    }
    this.clamps.length = 0;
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
