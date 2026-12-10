import { Download } from 'lucide-react';
import { Icon } from '@/ui/components/Icon';
import { exportLibraryItemFile } from '@/ui/persistence/project-persistence';

interface LibraryExportButtonProps {
  id: string;
  name: string;
}

/** Downloads one user library entry, with the entries it needs, as a `.mockup.json` file. */
export function LibraryExportButton({ id, name }: LibraryExportButtonProps) {
  return (
    <button
      type="button"
      className="btn"
      title="Download this entry with the images and presets it uses"
      onClick={() => {
        exportLibraryItemFile(id, name).catch((error: unknown) => {
          window.alert(`Export failed: ${error instanceof Error ? error.message : String(error)}`);
        });
      }}
    >
      <Icon icon={Download} size={16} strokeWidth={1.75} />
      Export
    </button>
  );
}
