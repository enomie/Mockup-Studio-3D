/**
 * Removes local-only job output (public/jobs, ~1 GB of renders/exports) from dist/ so the
 * build can be uploaded to a server as is. Runs as `postbuild`.
 */
import { existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
const jobsDir = join(projectRoot, 'dist', 'jobs');

if (existsSync(jobsDir)) {
  rmSync(jobsDir, { recursive: true, force: true });
  console.log('Removed dist/jobs (local job output is not deployed)');
}
