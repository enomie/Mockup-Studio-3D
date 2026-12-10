import { useRef, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { Icon } from '@/ui/components/Icon';
import { SubPanel } from '@/ui/components/SubPanel';
import { SubPanelSection } from '@/ui/components/SubPanelSection';
import { BUNDLE_FILE_EXTENSION } from '@/ui/persistence/bundle/bundle-format';
import { exportProjectFile, importProjectFile, resetProject } from '@/ui/persistence/project-persistence';
import { ViewportHelpersBlock } from './ViewportHelpersBlock';

export function SettingsSubPanel() {
  const [resetting, setResetting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

  const handleExport = () => {
    setBusy(true);
    setMessage(null);
    exportProjectFile()
      .catch((error: unknown) => { setMessage(`Export failed: ${messageOf(error)}`); })
      .finally(() => { setBusy(false); });
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) {return;}
    const confirmed = window.confirm(
      'Import project?\n\nThis replaces everything in this browser (scenes, libraries and images) '
      + 'with the content of the file. This cannot be undone.',
    );
    if (!confirmed) {return;}
    setBusy(true);
    setMessage(null);
    importProjectFile(file).catch((error: unknown) => {
      setMessage(`Import failed: ${messageOf(error)}`);
      setBusy(false);
    });
  };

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

  return (
    <SubPanel title="Settings" side="right">
      <div className="panel-stack">
        <ViewportHelpersBlock />
      </div>
      <SubPanelSection title="Project">
        <p className="panel-hint">
          Your work is saved automatically in this browser and restored on reload.
        </p>
        <button type="button" className="btn" disabled={busy || resetting} onClick={handleExport}>
          <Icon icon={Download} size={16} strokeWidth={1.75} />
          Export project…
        </button>
        <button
          type="button"
          className="btn"
          disabled={busy || resetting}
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
            handleImportFile(event.target.files?.[0]);
            event.target.value = '';
          }}
        />
        {message && <p className="panel-hint" role="alert">{message}</p>}
        <button
          type="button"
          className="btn btn--danger"
          disabled={resetting || busy}
          onClick={handleReset}
        >
          <Icon icon={RotateCcw} size={16} strokeWidth={1.75} />
          Reset all…
        </button>
      </SubPanelSection>
    </SubPanel>
  );
}
