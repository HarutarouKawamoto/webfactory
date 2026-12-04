// Screenshots for the human reviewing an implementation/regen PR (factory-owned). NOT a gate:
// gates.yml runs this only after every gate passed and never lets it change the verdict.
// The first screen of the main pages (same list as a11y, at most 8) at 1280×720 and 375×812.
// File names are the contract with .github/workflows/screens.yml: NN-<slug>-<desktop|mobile>.png
import { test } from '@playwright/test';
import path from 'node:path';
import { DESKTOP, MOBILE, sitePaths } from './pages';

const site = process.env.SITE!;
const outDir = process.env.SCREENS_DIR ?? path.resolve(import.meta.dirname, '..', '..', '.factory', 'screens', site);
const MAX_PAGES = 8;

/** "/" -> "top", "/beans/kenya-nyeri/" -> "beans-kenya-nyeri" (always [a-z0-9-]). */
const slug = (p: string) =>
  p
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'top';

const screens = [
  ['desktop', DESKTOP],
  ['mobile', MOBILE],
] as const;

sitePaths(site)
  .slice(0, MAX_PAGES)
  .forEach((pagePath, i) => {
    for (const [label, size] of screens) {
      test(`screen ${label} ${pagePath}`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.goto(pagePath);
        const file = `${String(i + 1).padStart(2, '0')}-${slug(pagePath)}-${label}.png`;
        await page.screenshot({ path: path.join(outDir, file) });
      });
    }
  });
