// axe-core on every page of the site (factory-owned). Fails on serious/critical violations
// regardless of archetype: an unusable page is a defect, not a style choice.
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test, expect } from './fixtures';

const root = path.resolve(import.meta.dirname, '..', '..');
const site = process.env.SITE!;
const spec = JSON.parse(readFileSync(path.join(root, 'sites', site, 'spec', 'spec.json'), 'utf8'));
const thresholds = JSON.parse(readFileSync(path.join(root, 'factory', 'policy', 'thresholds.json'), 'utf8'));

/** Static pages from the spec, plus the concrete paths used by acceptance examples (covers dynamic routes). */
const paths: string[] = [
  ...new Set<string>([
    ...spec.pages.map((p: { path: string }) => p.path).filter((p: string) => !p.includes('[')),
    ...spec.acceptance.map((a: { page: string }) => a.page),
  ]),
];

for (const pagePath of paths) {
  test(`axe ${pagePath}`, async ({ page }) => {
    await page.goto(pagePath);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    const blocking = results.violations
      .filter((v) => thresholds.axe.failOn.includes(v.impact ?? ''))
      .map(
        (v) =>
          `${v.impact} ${v.id}: ${v.help} (${v.nodes.length} node(s): ${v.nodes
            .slice(0, 3)
            .map((n) => n.target.join(' '))
            .join(' | ')})`,
      );
    expect(blocking, `axe violations on ${pagePath}`).toEqual([]);
  });
}
