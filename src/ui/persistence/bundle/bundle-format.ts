import type { ProjectSnapshot } from '../project-snapshot';

/** Value of the `format` field that marks a file as a Mockup Studio bundle. */
export const BUNDLE_FORMAT = 'mockup-studio-bundle';

/** Bump when the bundle container changes incompatibly (the project data has its own version). */
export const BUNDLE_VERSION = 1;

export const BUNDLE_FILE_EXTENSION = '.mockup.json';

/** One user image file, stored as the original bytes in Base64. */
export interface BundleImage {
  mimeType: string;
  base64: string;
}

/** `project`: everything; `scene`: one scene with the library entries it needs;
 * `items`: single library entries with the entries they need. */
export type BundleScope = 'project' | 'scene' | 'items';

/** A project (or one scene of it) in one JSON file: the project snapshot plus the image files it uses. */
export interface ProjectBundle {
  format: typeof BUNDLE_FORMAT;
  bundleVersion: number;
  scope: BundleScope;
  createdAt: string;
  data: ProjectSnapshot;
  images: Record<string, BundleImage>;
}

/** A bundle that cannot be read; the message is meant to be shown to the user. */
export class BundleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BundleError';
  }
}
