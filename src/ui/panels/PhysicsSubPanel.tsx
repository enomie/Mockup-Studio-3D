import { GRAVITY_SCALE_MAX, GRAVITY_SCALE_MIN } from '@/scene/physics-settings';
import { NORMALIZED_DECIMALS, NORMALIZED_STEP } from '@/units/normalized';
import { RangeSlider } from '@/ui/components/RangeSlider';
import { SubPanel } from '@/ui/components/SubPanel';
import { SubPanelSection } from '@/ui/components/SubPanelSection';
import { formatFabricClothBakePhysicsHint } from '@/scene/user-baked-asset';
import {
  bakeSelectedToUserAsset,
  canBakeSelectedEntity,
  resetWorldPhysics,
  setGravityScale,
  startPhysicsRigidTest,
  startWorldPhysics,
  stopPhysicsRigidTest,
  toggleWorldPhysicsPause,
  canGrabCloth,
  setMode,
} from '@/ui/store/app-store';
import { useAppStore } from '@/ui/store/use-app-store';

export function PhysicsSubPanel() {
  const gravityScale = useAppStore((s) => s.physics.gravityScale);
  const rigidTestPhase = useAppStore((s) => s.physics.rigidTestPhase);
  const worldPhysicsPhase = useAppStore((s) => s.physics.worldPhysicsPhase);
  const worldPhysicsHasSnapshot = useAppStore((s) => s.physics.worldPhysicsHasSnapshot);
  useAppStore((s) => s.selectedEntityId);
  const discardFoldsArmed = useAppStore((s) => s.discardFoldsArmedAt !== null);
  const grabActive = useAppStore((s) => s.mode === 'grab');
  useAppStore((s) => s.entities);
  const canStopRigidTest = rigidTestPhase === 'running';
  const canTogglePause =
    worldPhysicsPhase === 'simulating' || worldPhysicsPhase === 'paused';
  const freezeLabel = worldPhysicsPhase === 'paused' ? 'Unfreeze' : 'Freeze';
  const canBake =
    worldPhysicsPhase === 'paused' && canBakeSelectedEntity();
  const lastBakeHint = useAppStore((s) => {
    const summary = s.physics.lastFabricClothBakeSummary;
    if (!summary) {return null;}
    return formatFabricClothBakePhysicsHint(
      summary.assetName,
      summary.sourceSegmentsW,
      summary.sourceSegmentsH,
      {
        segmentsW: summary.bakedSegmentsW,
        segmentsH: summary.bakedSegmentsH,
      },
    );
  });

  return (
    <SubPanel title="Physics" side="right">
      <div className="panel-stack">
        <SubPanelSection title="World physics">
          <div className="side-toggle side-toggle--stacked">
            <button
              type="button"
              className="btn btn--outline side-toggle__btn"
              onClick={() => { startWorldPhysics(); }}
            >
              Start
            </button>
            <button
              type="button"
              className="btn btn--outline side-toggle__btn"
              disabled={!canTogglePause}
              aria-pressed={worldPhysicsPhase === 'paused'}
              onClick={() => { toggleWorldPhysicsPause(); }}
            >
              {freezeLabel}
            </button>
            <button
              type="button"
              className="btn btn--outline side-toggle__btn"
              disabled={worldPhysicsPhase !== 'paused' || !canGrabCloth()}
              aria-pressed={grabActive}
              title="Shape the frozen cloth with the mouse (G)"
              onClick={() => { setMode(grabActive ? 'select' : 'grab'); }}
            >
              Grab
            </button>
            <button
              type="button"
              className="btn btn--outline side-toggle__btn"
              disabled={!canBake}
              title={
                canBake
                  ? 'Keep the cloth as it is: save it and put it in the scene'
                  : 'Freeze a fabric cloth to bake (with several, select one)'
              }
              onClick={() => { bakeSelectedToUserAsset(); }}
            >
              Bake
            </button>
            <button
              type="button"
              className="btn btn--outline side-toggle__btn"
              disabled={!worldPhysicsHasSnapshot}
              onClick={() => { resetWorldPhysics(); }}
            >
              Reset
            </button>
          </div>
          {discardFoldsArmed ? (
            <p className="panel-hint" role="alert">
              Folds shaped by hand will be lost. Press the same button again to continue, or Bake first.
            </p>
          ) : null}
          {lastBakeHint ? (
            <p className="panel-hint">{lastBakeHint}</p>
          ) : null}
        </SubPanelSection>
        <SubPanelSection title="Test">
          <div className="panel-field-row">
            <span className="panel-field-label">Rigid fall</span>
            <span className="panel-field-controls side-toggle">
              <button
                type="button"
                className="btn btn--outline side-toggle__btn"
                onClick={() => { startPhysicsRigidTest(); }}
              >
                Start
              </button>
              <button
                type="button"
                className="btn btn--outline side-toggle__btn"
                disabled={!canStopRigidTest}
                onClick={() => { stopPhysicsRigidTest(); }}
              >
                Stop
              </button>
            </span>
          </div>
        </SubPanelSection>
        <SubPanelSection title="Simulation">
          <RangeSlider
            label="Gravity scale"
            min={GRAVITY_SCALE_MIN}
            max={GRAVITY_SCALE_MAX}
            step={NORMALIZED_STEP}
            value={gravityScale}
            valueInputLabel="Scale"
            valueInputDecimals={NORMALIZED_DECIMALS}
            onChange={setGravityScale}
          />
        </SubPanelSection>
      </div>
    </SubPanel>
  );
}
