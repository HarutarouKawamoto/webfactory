// Playwright config used by the gate runner for one site at a time (SITE env var).
// Projects map to gates: "acceptance" (approved examples + extra tests + console guard),
// "a11y" (axe on every static page) and "basics" (no sideways scrolling at 375px). The site is served from dist/ with its _headers.
import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

const site = process.env.SITE;
if (!site) throw new Error('SITE env var is required');
const port = Number(process.env.PORT ?? 4173);
const root = path.resolve(import.meta.dirname, '..', '..');
const siteDir = path.join(root, 'sites', site);

// Playwright's actions (fill/click) have no timeout of their own by default, so on a page that
// lacks the element each test waits the full test timeout. Bound them everywhere; in the red
// check (every test must fail on the empty scaffold) fail within a second.
const expectRed = process.env.FACTORY_EXPECT_RED === '1';

export default defineConfig({
  outputDir: path.join(root, 'test-results', site),
  timeout: expectRed ? 10_000 : 30_000,
  expect: { timeout: expectRed ? 1_000 : 5_000 },
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list'], ['json', { outputFile: path.join(root, '.factory', 'reports', `${site}-playwright.json`) }]],
  // BASE_URL lets the weekly monitor run the same tests against production.
  use: {
    baseURL: process.env.BASE_URL ?? `http://127.0.0.1:${port}`,
    ...devices['Desktop Chrome'],
    trace: 'off',
    actionTimeout: expectRed ? 1_000 : 5_000,
  },
  webServer: process.env.BASE_URL
    ? undefined
    : {
        command: `node "${path.join(root, 'factory', 'testing', 'serve.mjs')}" "${path.join(siteDir, 'dist')}" ${port}`,
        url: `http://127.0.0.1:${port}/`,
        reuseExistingServer: false,
        timeout: 30_000,
      },
  projects: [
    {
      name: 'acceptance',
      testDir: path.join(siteDir, 'tests'),
      testMatch: ['acceptance/**/*.spec.ts', 'extra/**/*.spec.ts'],
    },
    { name: 'a11y', testDir: path.join(root, 'factory', 'testing'), testMatch: ['a11y.spec.ts'] },
    // basics gate, browser half: no horizontal overflow at 375px on any page.
    { name: 'basics', testDir: path.join(root, 'factory', 'testing'), testMatch: ['basics.spec.ts'] },
    // Not a gate: screenshots attached to the PR for the human (gates.yml -> screens.yml).
    { name: 'screens', testDir: path.join(root, 'factory', 'testing'), testMatch: ['screens.spec.ts'] },
  ],
});
