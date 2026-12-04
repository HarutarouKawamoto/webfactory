---
name: extra-tests
description: Rules and patterns for the test stage's extra Playwright tests in sites/<id>/tests/extra (black-box, spec-only). Use when writing extra tests.
---

# Extra tests

```ts
import { test, expect } from '../../../../factory/testing/fixtures';

test('extra: 参加人数の上限1000を超えるとエラー', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('spinbutton', { name: '参加人数', exact: true }).fill('1001');
  await page.getByRole('button', { name: '計算する', exact: true }).click();
  await expect(page.getByRole('alert')).toBeVisible();
});
```

- Title starts with `extra:` (generated tests start with `AC-`; the gates count them separately).
- The fixture already fails any test that logs a console error — do not re-implement that.
- Good targets: values just outside the spec's boundaries, keyboard-only use of the main action,
  every page reachable by link from `/`, the CTA href on each LP variant.
- Values: assert the element's whole text with `toHaveText('0円')`, never `toContainText('0円')`
  (a substring check lets `250円` pass). Locate by text with `getByText('…', { exact: true })`.
- Not allowed (lint-enforced): mocks / `page.route`, `waitForTimeout`, `if` in tests, `.skip`,
  `.only`, `.fixme`, `test.fail`, `force: true`.
- Only test what the spec implies. If you think the spec misses something important, do not test
  it — mention it in your final message so the reviewer can raise it.
- **Every test must be passable by a correct site.** The red check only proves a test fails on the
  empty scaffold; an impossible locator is also "red" and will block the implementation forever.
  - `locator(sel, { has: inner })` searches **inside** each match: `inner` must be relative to it
    (`page.locator('dt', { has: page.locator('dt') })` looks for a `dt` inside a `dt` — never matches).
  - Sibling/neighbour: start from the element itself, e.g.
    `page.locator('dt').getByText('産地', { exact: true }).locator('xpath=following-sibling::dd[1]')`.
  - Prefer roles and names the spec defines over CSS/XPath structure the spec never mentions.

## Fixing a test after an escalation (`factory retest`)

You get the CI failure of an implementation that could not pass. You still never see the
implementation. Change a test only if it is wrong by the spec (impossible locator, contradicts an
example); fix it to check the **same** behaviour — never delete assertions, loosen exact text or skip.
If the test is right, change nothing and say why.
