import { parseProjectSnapshot, PROJECT_SCHEMA_VERSION, type ProjectSnapshot } from '../project-snapshot';
import { BUNDLE_FORMAT, BUNDLE_VERSION, BundleError, type BundleScope } from './bundle-format';

export interface ParsedProjectBundle {
  scope: BundleScope;
  snapshot: ProjectSnapshot;
  /** File of every user image of the snapshot. */
  images: Map<string, Blob>;
}

const IMAGE_MIME = /^image\/[a-z0-9.+-]+$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function decodeBase64(base64: string, imageName: string): Uint8Array<ArrayBuffer> {
  try {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {bytes[index] = binary.charCodeAt(index);}
    return bytes;
  } catch {
    throw new BundleError(`The file of image "${imageName}" is damaged.`);
  }
}

const ITEM_LIBRARY_KEYS = [
  'images', 'materials', 'colors', 'environments', 'lightingPresets', 'arrangements', 'userBakedAssets',
] as const;

/** Library entries without scenes: wrapped as a snapshot that only the merge reads. */
function parseLibraryItems(data: unknown): ProjectSnapshot | null {
  if (!isRecord(data) || !isRecord(data.libraries)) {return null;}
  const { libraries } = data;
  if (!ITEM_LIBRARY_KEYS.every((key) => Array.isArray(libraries[key]))) {return null;}
  if (libraries.profiles !== undefined && !Array.isArray(libraries.profiles)) {return null;}
  if (!Array.isArray(data.scenes) || data.scenes.length > 0) {return null;}
  return data as unknown as ProjectSnapshot;
}

/**
 * Reads and fully validates a project bundle. Throws a `BundleError` with a readable message;
 * nothing is applied by this function, so a failure never changes the current project.
 */
export function parseProjectBundle(text: string): ParsedProjectBundle {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BundleError('This file is not valid JSON.');
  }
  if (!isRecord(raw) || raw.format !== BUNDLE_FORMAT) {
    throw new BundleError('This is not a Mockup Studio project file.');
  }
  if (raw.bundleVersion !== BUNDLE_VERSION) {
    throw new BundleError('This file was made by an incompatible version of Mockup Studio.');
  }
  const { scope } = raw;
  if (scope !== 'project' && scope !== 'scene' && scope !== 'items') {
    throw new BundleError('This file does not contain a project, a scene or library entries.');
  }
  if (isRecord(raw.data) && raw.data.schemaVersion !== PROJECT_SCHEMA_VERSION) {
    throw new BundleError('This project was saved by an incompatible version of Mockup Studio.');
  }
  const snapshot = scope === 'items' ? parseLibraryItems(raw.data) : parseProjectSnapshot(raw.data);
  if (!snapshot) {throw new BundleError('The project data in this file is damaged.');}

  const files = isRecord(raw.images) ? raw.images : {};
  const images = new Map<string, Blob>();
  for (const image of snapshot.libraries.images) {
    if (image.source !== 'user' || images.has(image.id)) {
      throw new BundleError('The image list in this file is damaged.');
    }
    const file = files[image.id];
    if (
      !isRecord(file) ||
      typeof file.base64 !== 'string' ||
      typeof file.mimeType !== 'string' ||
      !IMAGE_MIME.test(file.mimeType)
    ) {
      throw new BundleError(`The file of image "${image.name}" is missing.`);
    }
    images.set(image.id, new Blob([decodeBase64(file.base64, image.name)], { type: file.mimeType }));
  }
  return { scope, snapshot, images };
}
