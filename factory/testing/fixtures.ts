// Shared Playwright fixture for every generated site test (factory-owned).
// Auto-fixture: any browser console error or uncaught page error fails the test —
// this is the "console errors = 0" gate, enforced on every acceptance example.
import { test as base, expect } from '@playwright/test';

export const test = base.extend<{ consoleGuard: void }>({
  consoleGuard: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
      });
      page.on('pageerror', (err) => errors.push(`uncaught: ${err.message}`));
      await use();
      expect(errors, 'the page logged errors to the browser console').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
