// The factory portal: one static page built from dashboard/src/data/metrics.json
// (produced by `npm run factory -- metrics` from GitHub history). Hand-built, NOT factory-built:
// the thing being measured does not get to draw its own report card.
import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  build: { inlineStylesheets: 'always' },
});
