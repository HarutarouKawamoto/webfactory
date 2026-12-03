// The factory portal: one static page built from dashboard/src/data/metrics.json
// (produced by `npm run factory -- metrics` from GitHub history). Hand-built, NOT factory-built:
// the thing being measured does not get to draw its own report card. It still meets the same
// browser-security bar as every factory site: both read factory/policy/security.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';

const security = JSON.parse(readFileSync(new URL('../factory/policy/security.json', import.meta.url), 'utf8'));

/** Write Cloudflare Pages' _headers into the build output from the shared policy. */
const securityHeaders = {
  name: 'webfactory-security-headers',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const body = ['/*', ...security.headers.map((h) => `  ${h}`)].join('\n') + '\n';
      writeFileSync(new URL('_headers', dir), body);
    },
  },
};

export default defineConfig({
  output: 'static',
  build: { inlineStylesheets: 'always' },
  integrations: [securityHeaders],
  // Astro hashes the page's inline <style> into a CSP <meta>, so no style="" attributes on the page.
  security: { csp: { directives: security.cspDirectives } },
});
