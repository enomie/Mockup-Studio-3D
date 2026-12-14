import { parseHexColor, rgbToHex } from '@/colors/color-format';
import { defaultBlockParams } from '@/scene/asset-block';
import {
  defaultFabricClothParams,
  isFabricClothAssetKind,
  isFabricClothBakedAssetKind,
  type FabricClothPin,
  type FabricClothPins,
} from '@/scene/asset-fabric-cloth';
import { formatDegreesDisplay, parseDegreesDisplayInput } from '@/units/angle';
import { formatFabricClothBakedMeshSubtitle } from '@/scene/user-baked-asset';
import {
  computeFaceSize,
  sizeScaleFromFaceWidth,
  resolveAssetAspectRatio,
  resolveEntityImagePixels,
} from '@/scene/asset-ui-helpers';
import { defaultWallParams } from '@/scene/asset-wall';
import { formatMmAsMeters, LENGTH_DECIMALS, mmToM, mToMm } from '@/units/length';
import { PanelAxisField } from '@/ui/components/PanelAxisField/PanelAxisField';
import { MATERIAL_FABRIC_ID } from '@/scene/material-ids';
import { ColorPicker } from '@/ui/components/ColorPicker';
import { PanelCheckbox } from '@/ui/components/PanelCheckbox';
import { PanelSelect, type PanelSelectOption } from '@/ui/components/PanelSelect';
import { RangeSlider } from '@/ui/components/RangeSlider';
import { SubPanelSection } from '@/ui/components/SubPanelSection';
import {
  FABRIC_CLOTH_PHYSICS_TUNING,
  FABRIC_PHYSICS_PRESET_KEYS,
  FABRIC_PHYSICS_PRESETS,
  fabricClothPhysicsParamsFromPresetKey,
  fabricClothPhysicsWithCustomScalar,
  type FabricPhysicsPresetKey,
} from '@/config/fabric-physics-presets';
import { ImageSelect } from '@/ui/panels/ImageSurfaceFields';
import { MaterialSelect } from '@/ui/panels/MaterialSelect';
import { EntityDimensionsSection } from '@/ui/panels/entity-fields/EntityDimensionsSection';
import { parseMmInput } from '@/ui/panels/entity-fields/field-input-helpers';
import {
  setKindParams,
  setAssetScreenImage,
  setAssetSizeScale,
  setFabricClothActivePinCorner,
} from '@/ui/store/app-store';
import { useAppStore } from '@/ui/store/use-app-store';
import type { PictureFieldsProps } from './entity-fields-types';

const PINNED_CORNER_OPTIONS: readonly PanelSelectOption[] = [
  { value: '0', label: 'None (free fall)' },
  { value: '1', label: '1 corner' },
  { value: '2', label: '2 corners (hanging)' },
  { value: '3', label: '3 corners' },
  { value: '4', label: '4 corners' },
];

const PIN_CORNER_OPTIONS: readonly PanelSelectOption[] = [0, 1, 2, 3].map((idx) => ({
  value: String(idx),
  label: `Corner ${idx + 1}`,
}));

const FABRIC_PRESET_OPTIONS: readonly PanelSelectOption[] = FABRIC_PHYSICS_PRESET_KEYS.map(
  (key) => ({ value: key, label: FABRIC_PHYSICS_PRESETS[key].name }),
);

/** "Custom" is listed only while active (after editing a slider); it cannot be picked. */
const FABRIC_CUSTOM_OPTION: PanelSelectOption = { value: 'custom', label: 'Custom' };

const RAD_TO_DEG = 180 / Math.PI;

function PinClampFields({ pin, onChange }: { pin: FabricClothPin; onChange: (pin: FabricClothPin) => void }) {
  return (
    <>
      <PanelAxisField
        label="Clamp size"
        unit="m"
        value={mToMm(pin.radiusM)}
        format={(mm) => formatMmAsMeters(mm, LENGTH_DECIMALS)}
        parse={parseMmInput}
        onChange={(mm) => { onChange({ ...pin, radiusM: mmToM(mm) }); }}
      />
      {pin.radiusM > 0 ? (['x', 'y', 'z'] as const).map((axis) => (
        <PanelAxisField
          key={axis}
          label={`Clamp rot ${axis.toUpperCase()}`}
          unit="°"
          value={pin.rotation[axis] * RAD_TO_DEG}
          format={formatDegreesDisplay}
          parse={parseDegreesDisplayInput}
          onChange={(degrees) => {
            onChange({ ...pin, rotation: { ...pin.rotation, [axis]: degrees / RAD_TO_DEG } });
          }}
        />
      )) : null}
    </>
  );
}

export function FabricClothFields({
  entity,
  images,
  screenImageFieldId,
  dimensionsReadOnly = false,
}: PictureFieldsProps & { dimensionsReadOnly?: boolean }) {
  const materials = useAppStore((s) => s.materials);
  const worldPhysicsPhase = useAppStore((s) => s.physics.worldPhysicsPhase);
  const bakedMeshSubtitle = useAppStore((s) => {
    if (!isFabricClothBakedAssetKind(entity.assetKind) || !entity.userBakedAssetId) {
      return null;
    }
    const userAsset = s.userBakedAssets.find((a) => a.id === entity.userBakedAssetId);
    return userAsset ? formatFabricClothBakedMeshSubtitle(userAsset.mesh) : null;
  });
  const slots = entity.materials;
  const fabricClothParams = {
    ...defaultFabricClothParams(),
    ...entity.fabricClothParams,
  };
  const physics = fabricClothParams.physics;
  const pinnedCornersCount = fabricClothParams.sim.pinnedCornersCount;
  const selectedPinCorner = useAppStore((s) => s.activeClothPinCorner);
  const showPins = isFabricClothAssetKind(entity.assetKind);
  const activePinCorner = Math.min(selectedPinCorner, Math.max(0, pinnedCornersCount - 1));

  const borderRgb =
    parseHexColor(fabricClothParams.borderColor) ?? { r: 0.23, g: 0.23, b: 0.23 };
  const imagePixels = resolveEntityImagePixels(entity, images);
  const aspect = resolveAssetAspectRatio(
    entity.assetKind,
    imagePixels.width,
    imagePixels.height,
    entity,
  );
  const faceSize = computeFaceSize(
    entity.assetKind,
    imagePixels.width,
    imagePixels.height,
    entity.sizeScale,
    entity.wallParams ?? defaultWallParams(),
    entity.blockParams ?? defaultBlockParams(),
    entity,
  );

  // Without an image there is no ratio to keep: width and height are independent.
  const freeDimensions =
    isFabricClothAssetKind(entity.assetKind) &&
    !(imagePixels.width && imagePixels.height);

  return (
    <>
      <SubPanelSection title="Image">
        <ImageSelect
          id={screenImageFieldId}
          label="Image"
          value={entity.screenImageId}
          images={images}
          onChange={(imageId) => { setAssetScreenImage(entity.id, imageId); }}
        />
      </SubPanelSection>

      <SubPanelSection title="Material">
        <MaterialSelect
          entityId={entity.id}
          slot="fabricClothMaterialId"
          label="Fabric material"
          value={slots?.fabricClothMaterialId ?? MATERIAL_FABRIC_ID}
          materials={materials}
          excludeKinds={['transmission']}
        />
      </SubPanelSection>

      {showPins ? (
        <SubPanelSection title="Fabric simulation">
          <PanelSelect
            label="Pinned corners"
            value={String(pinnedCornersCount)}
            options={PINNED_CORNER_OPTIONS}
            onChange={(value) => {
              const count = Number.parseInt(value, 10);
              setKindParams('fabricCloth', entity.id, {
                sim: { ...fabricClothParams.sim, pinnedCornersCount: count },
              });
            }}
          />
          {pinnedCornersCount > 0 ? (
            <PanelSelect
              label="Active pin"
              value={String(activePinCorner)}
              options={PIN_CORNER_OPTIONS.slice(0, pinnedCornersCount)}
              onChange={(value) => {
                setFabricClothActivePinCorner(entity.id, Number.parseInt(value, 10));
              }}
            />
          ) : null}
          {pinnedCornersCount > 0 ? (
            <PinClampFields
              pin={fabricClothParams.sim.pins[activePinCorner]}
              onChange={(pin) => {
                const pins = fabricClothParams.sim.pins.map((p, i) =>
                  i === activePinCorner ? pin : p,
                ) as FabricClothPins;
                setKindParams('fabricCloth', entity.id, { sim: { ...fabricClothParams.sim, pins } });
              }}
            />
          ) : null}
          {worldPhysicsPhase !== 'idle' ? (
            <p className="panel-hint">
              During world physics, move pins with Translate — entity transform stays locked.
            </p>
          ) : null}

          <PanelSelect
            label="Fabric behavior"
            value={physics.activePreset}
            options={
              physics.activePreset === 'custom'
                ? [...FABRIC_PRESET_OPTIONS, FABRIC_CUSTOM_OPTION]
                : FABRIC_PRESET_OPTIONS
            }
            onChange={(value) => {
              if (value === 'custom') {return;}
              setKindParams('fabricCloth', entity.id, {
                physics: fabricClothPhysicsParamsFromPresetKey(value as FabricPhysicsPresetKey),
              });
            }}
          />

          <RangeSlider
            label="Bending stiffness"
            min={FABRIC_CLOTH_PHYSICS_TUNING.bendingStiffness.min}
            max={FABRIC_CLOTH_PHYSICS_TUNING.bendingStiffness.max}
            step={FABRIC_CLOTH_PHYSICS_TUNING.bendingStiffness.step}
            value={physics.bendingStiffness}
            valueInputDecimals={FABRIC_CLOTH_PHYSICS_TUNING.bendingStiffness.decimals}
            onChange={(value) => {
              setKindParams('fabricCloth', entity.id, {
                physics: fabricClothPhysicsWithCustomScalar(physics, 'bendingStiffness', value),
              });
            }}
          />
          <RangeSlider
            label="Gravity"
            min={FABRIC_CLOTH_PHYSICS_TUNING.gravityMagnitude.min}
            max={FABRIC_CLOTH_PHYSICS_TUNING.gravityMagnitude.max}
            step={FABRIC_CLOTH_PHYSICS_TUNING.gravityMagnitude.step}
            value={physics.gravityMagnitude}
            valueInputDecimals={FABRIC_CLOTH_PHYSICS_TUNING.gravityMagnitude.decimals}
            onChange={(value) => {
              setKindParams('fabricCloth', entity.id, {
                physics: fabricClothPhysicsWithCustomScalar(physics, 'gravityMagnitude', value),
              });
            }}
          />
          <RangeSlider
            label="Damping"
            min={FABRIC_CLOTH_PHYSICS_TUNING.damping.min}
            max={FABRIC_CLOTH_PHYSICS_TUNING.damping.max}
            step={FABRIC_CLOTH_PHYSICS_TUNING.damping.step}
            value={physics.damping}
            valueInputDecimals={FABRIC_CLOTH_PHYSICS_TUNING.damping.decimals}
            onChange={(value) => {
              setKindParams('fabricCloth', entity.id, {
                physics: fabricClothPhysicsWithCustomScalar(physics, 'damping', value),
              });
            }}
          />
          <RangeSlider
            label="Friction"
            min={FABRIC_CLOTH_PHYSICS_TUNING.friction.min}
            max={FABRIC_CLOTH_PHYSICS_TUNING.friction.max}
            step={FABRIC_CLOTH_PHYSICS_TUNING.friction.step}
            value={physics.friction}
            valueInputDecimals={FABRIC_CLOTH_PHYSICS_TUNING.friction.decimals}
            onChange={(value) => {
              setKindParams('fabricCloth', entity.id, {
                physics: fabricClothPhysicsWithCustomScalar(physics, 'friction', value),
              });
            }}
          />
          {worldPhysicsPhase !== 'idle' ? (
            <p className="panel-hint">
              Presets and sliders apply live during world physics.
            </p>
          ) : null}
        </SubPanelSection>
      ) : null}

      <SubPanelSection title="Border">
        <PanelCheckbox
          label="Enable"
          checked={fabricClothParams.borderEnabled}
          onChange={(checked) => {
            setKindParams('fabricCloth', entity.id, { borderEnabled: checked });
          }}
        />
        {fabricClothParams.borderEnabled ? (
          <>
            <PanelAxisField
              label="Width"
              unit="m"
              value={mToMm(fabricClothParams.borderWidthM)}
              format={(mm) => formatMmAsMeters(mm, LENGTH_DECIMALS)}
              parse={parseMmInput}
              onChange={(mm) => {
                setKindParams('fabricCloth', entity.id, { borderWidthM: mmToM(mm) });
              }}
            />
            <ColorPicker
              label="Color"
              value={borderRgb}
              onChange={(color) => {
                setKindParams('fabricCloth', entity.id, { borderColor: rgbToHex(color) });
              }}
            />
          </>
        ) : null}
      </SubPanelSection>

      <EntityDimensionsSection
        entity={entity}
        faceSize={faceSize}
        aspect={aspect}
        mode="faceOnly"
        dimensionsReadOnly={dimensionsReadOnly}
        {...(freeDimensions
          ? {
              onWidthChange: (widthM: number) => {
                const nextScale = sizeScaleFromFaceWidth(entity.assetKind, widthM, aspect, entity);
                if (nextScale === null) {return;}
                setKindParams('fabricCloth', entity.id, { placeholderAspect: widthM / faceSize.height });
                setAssetSizeScale(entity.id, nextScale);
              },
              onHeightChange: (heightM: number) => {
                if (heightM <= 0) {return;}
                setKindParams('fabricCloth', entity.id, { placeholderAspect: faceSize.width / heightM });
              },
            }
          : {})}
      />
      {bakedMeshSubtitle ? (
        <p className="panel-hint">Mesh: {bakedMeshSubtitle}</p>
      ) : null}
    </>
  );
}
