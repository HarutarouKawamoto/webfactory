// The pages the factory-owned browser checks visit (a11y, basics, screens): every static page of
// the spec plus the concrete paths the acceptance examples open (which covers dynamic routes).
import { readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');

interface SpecPages {
  pages: { path: string }[];
  acceptance: { page: string }[];
}

export function sitePaths(site: string): string[] {
  const spec = JSON.parse(readFileSync(path.join(root, 'sites', site, 'spec', 'spec.json'), 'utf8')) as SpecPages;
  return [
    ...new Set<string>([
      ...spec.pages.map((p) => p.path).filter((p) => !p.includes('[')),
      ...spec.acceptance.map((a) => a.page),
    ]),
  ];
}

/** Same numbers as the generator's `viewport: "mobile"` (factory/src/generator/tests.ts). */
export const MOBILE = { width: 375, height: 812 } as const;
export const DESKTOP = { width: 1280, height: 720 } as const;
