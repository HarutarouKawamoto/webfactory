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
