import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const p = {
  brief: (id: string) => path.join(repoRoot, 'briefs', `${id}.yaml`),
  site: (id: string) => path.join(repoRoot, 'sites', id),
  spec: (id: string) => path.join(repoRoot, 'sites', id, 'spec', 'spec.json'),
  specData: (id: string, collection: string) => path.join(repoRoot, 'sites', id, 'spec', 'data', `${collection}.json`),
  dist: (id: string) => path.join(repoRoot, 'sites', id, 'dist'),
  runs: path.join(repoRoot, '.factory', 'runs'),
  state: (id: string) => path.join(repoRoot, '.factory', 'state', `${id}.json`),
  thresholds: path.join(repoRoot, 'factory', 'policy', 'thresholds.json'),
};

/** POSIX path relative to the repo root (what git and the policy engine speak). */
export const rel = (abs: string) => path.relative(repoRoot, abs).split(path.sep).join('/');
