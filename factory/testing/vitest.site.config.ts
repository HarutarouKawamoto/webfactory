// Vitest config for one site's generated unit tests (SITE env var). Factory-owned.
import path from 'node:path';
import { defineConfig } from 'vitest/config';

const site = process.env.SITE;
if (!site) throw new Error('SITE env var is required');
const root = path.resolve(import.meta.dirname, '..', '..');

export default defineConfig({
  root,
  test: {
    include: [`sites/${site}/tests/unit/**/*.test.ts`, `sites/${site}/tests/extra/**/*.test.ts`],
    reporters: ['default', 'json'],
    outputFile: { json: path.join(root, '.factory', 'reports', `${site}-unit.json`) },
  },
});
