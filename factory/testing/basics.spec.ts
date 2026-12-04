// Browser half of the `basics` gate (factory-owned): no page may scroll sideways on a phone.
// A page that is wider than a 375px screen hides content or breaks the layout for most visitors,
// whatever the archetype. Same page list as the a11y gate.
import { test, expect } from '@playwright/test';
import { MOBILE, sitePaths } from './pages';

for (const pagePath of sitePaths(process.env.SITE!)) {
  test(`no horizontal overflow at ${MOBILE.width}px: ${pagePath}`, async ({ page }) => {
    await page.setViewportSize(MOBILE);
    await page.goto(pagePath);
    const { scrollWidth, clientWidth, widest } = await page.evaluate(() => {
      const doc = document.documentElement;
      // Name the element that sticks out furthest, so the repair stage knows where to look.
      let widest = '';
      let right = doc.clientWidth;
      for (const el of Array.from(document.body.querySelectorAll('*'))) {
        const r = el.getBoundingClientRect().right;
        if (r > right + 0.5) {
          right = r;
          const cls =
            typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : '';
          widest = `<${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${cls}> reaches ${Math.round(r)}px`;
        }
      }
      return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, widest };
    });
    expect(
      scrollWidth,
      `${pagePath} is ${scrollWidth}px wide on a ${clientWidth}px screen${widest ? ` — ${widest}` : ''}`,
    ).toBeLessThanOrEqual(clientWidth);
  });
}
