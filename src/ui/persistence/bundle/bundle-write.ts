import type { ProjectSnapshot } from '../project-snapshot';
import {
  BUNDLE_FORMAT,
  BUNDLE_VERSION,
  BundleError,
  type BundleImage,
  type BundleScope,
  type ProjectBundle,
} from './bundle-format';

const CHUNK_SIZE = 0x8000;

async function readBlobAsBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + CHUNK_SIZE));
  }
  return btoa(binary);
}

/** Builds the bundle of a project snapshot; `getBlob` supplies the file of each user image. */
export async function buildProjectBundle(
  snapshot: ProjectSnapshot,
  getBlob: (imageId: string) => Blob | undefined,
  scope: BundleScope = 'project',
  createdAt = new Date().toISOString(),
): Promise<ProjectBundle> {
  const images: Record<string, BundleImage> = {};
  for (const image of snapshot.libraries.images) {
    const blob = getBlob(image.id);
    if (!blob) {throw new BundleError(`The file of image "${image.name}" is missing.`);}
    images[image.id] = {
      mimeType: blob.type || 'application/octet-stream',
      base64: await readBlobAsBase64(blob),
    };
  }
  return {
    format: BUNDLE_FORMAT,
    bundleVersion: BUNDLE_VERSION,
    scope,
    createdAt,
    data: snapshot,
    images,
  };
}

export function serializeBundle(bundle: ProjectBundle): string {
  return JSON.stringify(bundle);
}
