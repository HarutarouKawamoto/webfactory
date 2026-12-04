import { ESLint } from 'eslint';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from '../src/paths.js';

// The extra-test lint runs in the spec PR's `static` gate (and on every edit of the test stage),
// so a structurally broken locator is stopped before the implementation stage ever sees it.
const eslint = new ESLint({ cwd: repoRoot });

async function ruleIds(body: string, file = 'sites/some-site/tests/extra/edge-cases.spec.ts') {
  const code = `import { test, expect } from '../../../../factory/testing/fixtures';\n\ntest('extra: x', async ({ page }) => {\n${body}\n});\n`;
  const [result] = await eslint.lintText(code, { filePath: path.join(repoRoot, file) });
  return result.messages.map((m) => m.ruleId);
}

describe('extra-test lint: has/hasNot', () => {
  it('rejects a raw CSS locator from page inside has (a dt inside a dt never matches)', async () => {
    expect(await ruleIds(`  await expect(page.locator('dt', { has: page.locator('dt') })).toHaveCount(1);`)).toContain(
      'webfactory-tests/no-css-inner-locator',
    );
    expect(
      await ruleIds(
        `  await expect(page.getByRole('listitem').filter({ hasNot: page.locator('.sold-out').first() })).toHaveCount(3);`,
      ),
    ).toContain('webfactory-tests/no-css-inner-locator');
  });

  it('allows role/text inner locators — Playwright resolves them inside each match', async () => {
    expect(
      await ruleIds(
        `  await expect(page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: '産地', exact: true }) })).toHaveCount(1);`,
      ),
    ).toEqual([]);
    expect(await ruleIds(`  await expect(page.locator('dt', { hasText: '産地' })).toHaveCount(1);`)).toEqual([]);
  });
});

describe('extra-test lint: XPath', () => {
  it.each([
    `page.locator('dt').locator('xpath=following-sibling::dd[1]')`,
    `page.locator('//dt[1]')`,
    'page.locator(`..`)',
  ])('rejects %s', async (loc) => {
    expect(await ruleIds(`  await expect(${loc}).toHaveText('エチオピア');`)).toContain(
      'webfactory-tests/no-xpath-locator',
    );
  });

  it('allows role and css locators', async () => {
    expect(await ruleIds(`  await expect(page.getByRole('definition').first()).toHaveText('エチオピア');`)).toEqual([]);
  });

  it('grandfathers only the one merged test written before the ban', async () => {
    const xpath = `  await expect(page.locator('dt').locator('xpath=following-sibling::dd[1]')).toHaveText('x');`;
    expect(await ruleIds(xpath, 'sites/sorahane-coffee/tests/extra/edge-cases.spec.ts')).toEqual([]);
    expect(await ruleIds(xpath, 'sites/sorahane-coffee/tests/extra/more.spec.ts')).toContain(
      'webfactory-tests/no-xpath-locator',
    );
  });

  it('does not apply to factory code', async () => {
    const [result] = await eslint.lintText(`export const x = (page: any) => page.locator('//dt');\n`, {
      filePath: path.join(repoRoot, 'factory/testing/x.ts'),
    });
    expect(result.messages.map((m) => m.ruleId)).not.toContain('webfactory-tests/no-xpath-locator');
  });
});
