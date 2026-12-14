import { defaultFloaterPictureParams } from '@/scene/asset-floater-picture';
import type { AssetEntity } from '@/scene/entity-types';
import { formatLengthMeters, LENGTH_DECIMALS, parseLengthMetersInput } from '@/units/length';
import { PanelAxisField } from '@/ui/components/PanelAxisField/PanelAxisField';
import { SubPanelSection } from '@/ui/components/SubPanelSection';
import { setKindParams } from '@/ui/store/app-store';

export function FloaterPictureFields({ entity }: { entity: AssetEntity }) {
  const params = { ...defaultFloaterPictureParams(), ...entity.floaterParams };

  return (
    <SubPanelSection title="Floater frame">
      <PanelAxisField
        label="Frame width"
        unit="m"
        value={params.frameWidthM}
        format={(value) => formatLengthMeters(value, LENGTH_DECIMALS)}
        parse={parseLengthMetersInput}
        onChange={(value) => { setKindParams('floaterPicture', entity.id, { frameWidthM: value }); }}
      />
      <PanelAxisField
        label="Gap"
        unit="m"
        value={params.gapM}
        format={(value) => formatLengthMeters(value, LENGTH_DECIMALS)}
        parse={parseLengthMetersInput}
        onChange={(value) => { setKindParams('floaterPicture', entity.id, { gapM: value }); }}
      />
    </SubPanelSection>
  );
}
