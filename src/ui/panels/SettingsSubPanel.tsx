import { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { Icon } from '@/ui/components/Icon';
import { PanelSelect } from '@/ui/components/PanelSelect';
import { SubPanel } from '@/ui/components/SubPanel';
import { SubPanelSection } from '@/ui/components/SubPanelSection';
import { BUNDLE_FILE_EXTENSION } from '@/ui/persistence/bundle/bundle-format';
import type { CollisionGroup, CollisionPolicy, MergeCollisions } from '@/ui/persistence/bundle/bundle-merge';
import type { ParsedProjectBundle } from '@/ui/persistence/bundle/bundle-read';
import {
  applyProjectImport,
  exportProjectFile,
  previewImportCollisions,
  readProjectFile,
  resetProject,
} from '@/ui/persistence/project-persistence';
import { ViewportHelpersBlock } from './ViewportHelpersBlock';

type ImportKind = 'replace' | 'merge';

interface PendingImport {
  fileName: string;
  parsed: ParsedProjectBundle;
  collisions: MergeCollisions;
}

const IMPORT_KIND_OPTIONS = [
  { value: 'replace', label: 'Replace everything in this browser' },
  { value: 'merge', label: 'Merge into the current project' },
];

const POLICY_OPTIONS = [
  { value: 'copy', label: 'Keep both (import as copy)' },
  { value: 'overwrite', label: 'Overwrite mine with the imported one' },
  { value: 'skip', label: 'Skip (keep mine)' },
];

const GROUP_LABELS: Record<CollisionGroup, string> = {
  images: 'images',
  materials: 'materials',
  colors: 'colors',
  environments: 'environments',
  lightingPresets: 'light rigs',
  arrangements: 'arrangements',
  userBakedAssets: 'baked assets',
  profiles: 'profiles',
  scenes: 'scenes',
};

function describeCollisions(collisions: MergeCollisions): string {
  const parts = (Object.keys(GROUP_LABELS) as CollisionGroup[])
    .filter((group) => (collisions[group] ?? 0) > 0)
    .map((group) => `${collisions[group]} ${GROUP_LABELS[group]}`);
  return parts.join(', ');
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function SettingsSubPanel() {
  const [resetting, setResetting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [importKind, setImportKind] = useState<ImportKind>('replace');
  const [policy, setPolicy] = useState<CollisionPolicy>('copy');
  const fileInput = useRef<HTMLInputElement>(null);

  const handleReset = () => {
    const confirmed = window.confirm(
      'Reset all?\n\nThis deletes the saved scene, your arrangements, environments, '
      + 'light rigs, materials, colors and uploaded images in this browser. '
      + 'This cannot be undone.',
    );
    if (!confirmed) {return;}
    setResetting(true);
    void resetProject().catch((error: unknown) => {
      console.error(error);
      setResetting(false);
    });
  };

  const handleExport = () => {
    setBusy(true);
    setMessage(null);
    exportProjectFile()
      .catch((error: unknown) => { setMessage(`Export failed: ${messageOf(error)}`); })
      .finally(() => { setBusy(false); });
  };

  const handleFileChosen = (file: File | undefined) => {
    if (!file) {return;}
    setBusy(true);
    setMessage(null);
    setPending(null);
    readProjectFile(file)
      .then((parsed) => {
        setPending({ fileName: file.name, parsed, collisions: previewImportCollisions(parsed) });
      })
      .catch((error: unknown) => { setMessage(`Import failed: ${messageOf(error)}`); })
      .finally(() => { setBusy(false); });
  };

  const handleApplyImport = () => {
    if (!pending) {return;}
    if (effectiveKind === 'replace') {
      const confirmed = window.confirm(
        'Replace everything?\n\nScenes, libraries and images in this browser are replaced '
        + 'with the content of the file. This cannot be undone.',
      );
      if (!confirmed) {return;}
    }
    setBusy(true);
    setMessage(null);
    applyProjectImport(pending.parsed, effectiveKind === 'replace' ? { kind: 'replace' } : { kind: 'merge', policy })
      .catch((error: unknown) => {
        setMessage(`Import failed: ${messageOf(error)}`);
        setBusy(false);
      });
  };

  const sceneOnly = pending !== null && pending.parsed.scope !== 'project';
  const effectiveKind: ImportKind = sceneOnly ? 'merge' : importKind;
  const collisionText = pending ? describeCollisions(pending.collisions) : '';
  const disabled = busy || resetting;

  return (
    <SubPanel title="Settings" side="right">
      <div className="panel-stack">
        <ViewportHelpersBlock />
      </div>
      <SubPanelSection title="Project">
        <p className="panel-hint">
          Your work is saved automatically in this browser and restored on reload.
        </p>
        <button type="button" className="btn" disabled={disabled} onClick={handleExport}>
          <Icon icon={Download} size={16} strokeWidth={1.75} />
          Export project…
        </button>
        <button
          type="button"
          className="btn"
          disabled={disabled}
          onClick={() => { fileInput.current?.click(); }}
        >
          <Icon icon={Upload} size={16} strokeWidth={1.75} />
          Import project…
        </button>
        <input
          ref={fileInput}
          type="file"
          accept={`${BUNDLE_FILE_EXTENSION},application/json`}
          hidden
          onChange={(event) => {
            handleFileChosen(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        {pending && (
          <div className="panel-stack">
            <p className="panel-hint">Import “{pending.fileName}”</p>
            {sceneOnly ? (
              <p className="panel-hint">{pending.parsed.scope === 'scene' ? 'This file holds one scene.' : 'This file holds library entries.'} It is added to your project.</p>
            ) : (
            <PanelSelect
              label="Import mode"
              value={importKind}
              options={IMPORT_KIND_OPTIONS}
              disabled={disabled}
              onChange={(value) => { setImportKind(value === 'merge' ? 'merge' : 'replace'); }}
            />
            )}
            {effectiveKind === 'merge' && (
              <>
                <p className="panel-hint">
                  {collisionText
                    ? `Same ID, different content: ${collisionText}.`
                    : 'No entries clash with your current project.'}
                </p>
                {collisionText && (
                  <PanelSelect
                    label="When an entry clashes"
                    value={policy}
                    options={POLICY_OPTIONS}
                    disabled={disabled}
                    onChange={(value) => {
                      setPolicy(value === 'overwrite' || value === 'skip' ? value : 'copy');
                    }}
                  />
                )}
              </>
            )}
            <button type="button" className="btn" disabled={disabled} onClick={handleApplyImport}>
              <Icon icon={Upload} size={16} strokeWidth={1.75} />
              Import
            </button>
            <button type="button" className="btn" disabled={disabled} onClick={() => { setPending(null); }}>
              Cancel
            </button>
          </div>
        )}
        {message && <p className="panel-hint" role="alert">{message}</p>}
        <button
          type="button"
          className="btn btn--danger"
          disabled={disabled}
          onClick={handleReset}
        >
          <Icon icon={RotateCcw} size={16} strokeWidth={1.75} />
          Reset all…
        </button>
      </SubPanelSection>
    </SubPanel>
  );
}
