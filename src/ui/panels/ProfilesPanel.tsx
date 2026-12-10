import { Copy, Download, PenLine, Plus, Trash2 } from 'lucide-react';
import { LATHE_PATH_SLOT_STROKES } from '@/engine/lathe-svg-path-slots';
import {
  allProfiles,
  getProfile,
  profileSizeLabel,
  profileUrl,
  type ProfileEntry,
} from '@/scene/profile-library';
import type { ProfilePath } from '@/scene/profile-model';
import { countProfileUsage } from '@/scene/profile-usage';
import { downloadProfileSvg } from '@/ui/persistence/project-persistence';
import { LibraryExportButton } from '@/ui/components/LibraryExportButton';
import { Icon } from '@/ui/components/Icon';
import { PanelTextField } from '@/ui/components/PanelTextField';
import { SubPanel } from '@/ui/components/SubPanel';
import { SubPanelSection } from '@/ui/components/SubPanelSection';
import {
  addProfile,
  closeProfileEditor,
  duplicateProfile,
  getAppState,
  openProfileEditor,
  removeProfile,
  renameProfile,
  renameProfilePath,
  selectProfile,
} from '@/ui/store/app-store';
import { useAppStore } from '@/ui/store/use-app-store';
import { sortBuiltinThenUserByName } from '@/ui/utils/library-list-order';

function profileDetail(entry: ProfileEntry): string {
  const origin = entry.source === 'builtin' ? 'Built-in' : null;
  return [origin, entry.usedBy, profileSizeLabel(entry)].filter(Boolean).join(' · ');
}

function pathDetail(path: ProfilePath): string {
  return `${path.closed ? 'Closed' : 'Open'} · ${path.nodes.length} points`;
}

function PathSwatch({ path }: { path: ProfilePath }) {
  return (
    <span
      className="info-list__swatch"
      style={{ background: LATHE_PATH_SLOT_STROKES[path.slot] }}
    />
  );
}

function usageLabel(count: number): string {
  return count === 1 ? '1 asset' : `${count} assets`;
}

function ProfileInfo({ entry }: { entry: ProfileEntry }) {
  const usage = useAppStore((s) => countProfileUsage(s.entities, entry.id));
  return (
    <dl className="info-list">
      <dt>Size</dt>
      <dd>{profileSizeLabel(entry) ?? '–'}</dd>
      <dt>In scene</dt>
      <dd>{usageLabel(usage)}</dd>
      {entry.usedBy ? (
        <>
          <dt>Used by</dt>
          <dd>{entry.usedBy}</dd>
        </>
      ) : null}
      {entry.file ? (
        <>
          <dt>File</dt>
          <dd>{entry.file}</dd>
        </>
      ) : null}
    </dl>
  );
}

function ReadOnlyPaths({ entry }: { entry: ProfileEntry }) {
  return (
    <ul className="profile-path-list" aria-label="Paths">
      {entry.paths.map((path) => (
        <li key={path.id} className="profile-path-list__item">
          <PathSwatch path={path} />
          <span className="profile-path-list__name">{path.name}</span>
          <span className="profile-path-list__detail">{pathDetail(path)}</span>
        </li>
      ))}
    </ul>
  );
}

function EditablePaths({ entry }: { entry: ProfileEntry }) {
  return (
    <ul className="profile-path-list" aria-label="Paths">
      {entry.paths.map((path) => (
        <li key={path.id} className="profile-path-list__item">
          <PathSwatch path={path} />
          <input
            type="text"
            className="panel-field-input profile-path-list__name"
            aria-label={`Name of path ${path.name}`}
            value={path.name}
            onChange={(event) => { renameProfilePath(entry.id, path.id, event.target.value); }}
          />
          <span className="profile-path-list__detail">{pathDetail(path)}</span>
        </li>
      ))}
    </ul>
  );
}

function ProfileActions({ entry, editing }: { entry: ProfileEntry; editing: boolean }) {
  return (
    <div className="material-editor-actions">
      {entry.source === 'user' ? (
        <button
          type="button"
          className="btn"
          aria-pressed={editing}
          onClick={() => { if (editing) {closeProfileEditor();} else {openProfileEditor(entry.id);} }}
        >
          <Icon icon={PenLine} size={16} strokeWidth={1.75} />
          {editing ? 'Close editor' : 'Edit'}
        </button>
      ) : null}
      <button type="button" className="btn" onClick={() => duplicateProfile(entry.id)}>
        <Icon icon={Copy} size={16} strokeWidth={1.75} />
        Duplicate
      </button>
      <button type="button" className="btn" title="Download as SVG" onClick={() => { downloadProfileSvg(entry); }}>
        <Icon icon={Download} size={16} strokeWidth={1.75} />
        SVG
      </button>
      {entry.source === 'user' ? <LibraryExportButton id={entry.id} name={entry.name} /> : null}
      {entry.source === 'user' ? (
        <button
          type="button"
          className="btn btn--danger"
          onClick={() => {
            const usage = countProfileUsage(getAppState().entities, entry.id);
            const ok = usage === 0 || window.confirm(
              `"${entry.name}" is used by ${usageLabel(usage)} in the scene. ` +
              'Remove it anyway? Those assets will use the Bordeaux profile.',
            );
            if (ok) {removeProfile(entry.id);}
          }}
        >
          <Icon icon={Trash2} size={16} strokeWidth={1.75} />
          Remove
        </button>
      ) : null}
    </div>
  );
}

function ProfileDetail({ entry }: { entry: ProfileEntry }) {
  const editing = useAppStore((s) => s.editingProfileId === entry.id);
  if (entry.source === 'builtin') {
    return (
      <SubPanelSection title="Info">
        <ProfileInfo entry={entry} />
        <ReadOnlyPaths entry={entry} />
        <p className="profile-hint">Built-in profiles are read-only. Duplicate to edit.</p>
        <ProfileActions entry={entry} editing={false} />
      </SubPanelSection>
    );
  }
  return (
    <SubPanelSection title="Editor">
      <PanelTextField
        id="profile-name"
        label="Name"
        value={entry.name}
        onChange={(name) => { renameProfile(entry.id, name); }}
      />
      <ProfileInfo entry={entry} />
      {/* While the editor is open, paths are managed in the right inspector. */}
      {editing ? null : <EditablePaths entry={entry} />}
      <ProfileActions entry={entry} editing={editing} />
    </SubPanelSection>
  );
}

export function ProfilesPanel() {
  const selectedProfileId = useAppStore((s) => s.selectedProfileId);
  const userProfiles = useAppStore((s) => s.userProfiles);
  const profiles = sortBuiltinThenUserByName(
    allProfiles(userProfiles),
    (entry) => entry.name,
    (entry) => entry.source === 'builtin',
  );
  const selected = selectedProfileId ? getProfile(selectedProfileId, userProfiles) : undefined;

  return (
    <SubPanel
      title="Profiles"
      side="left"
      footer={
        <button
          type="button"
          className="btn btn--add"
          aria-label="Add new profile"
          title="Create a new profile"
          onClick={() => addProfile()}
        >
          <Icon icon={Plus} />
          Add new
        </button>
      }
    >
      <ul className="tile-list">
        {profiles.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              className="tile"
              aria-current={selectedProfileId === entry.id ? 'true' : undefined}
              aria-label={entry.name}
              title={entry.name}
              onClick={() => { selectProfile(entry.id); }}
            >
              <span className="tile__thumb tile__thumb--profile">
                <img src={profileUrl(entry)} alt="" />
              </span>
              <span className="tile__meta">
                <span className="tile__name">{entry.name}</span>
                <span className="tile__detail">{profileDetail(entry)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      {selected ? <ProfileDetail entry={selected} /> : null}
    </SubPanel>
  );
}
