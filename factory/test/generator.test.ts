import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { locator, renderAcceptanceSpec, renderTestCaseTable, urlPattern } from '../src/generator/tests.js';
import { SpecSchema, type Spec } from '../src/schema/spec.js';

// The golden fixture's spec, with the first example's expectations swapped for the case under test.
const golden = JSON.parse(readFileSync(new URL('./fixtures/golden/spec.json', import.meta.url), 'utf8'));
const withExpect = (expectations: unknown[]): Spec => {
  const raw = structuredClone(golden);
  raw.acceptance[0].expect = expectations;
  return SpecSchema.parse(raw);
};

describe('generator: text checks are whole-text unless the spec says otherwise', () => {
  it('compiles `text` to toHaveText, so "250円" cannot satisfy an expected "0円"', () => {
    const out = renderAcceptanceSpec(withExpect([{ target: { role: 'status', name: '文字数' }, text: '0円' }]));
    expect(out).toContain(`toHaveText("0円")`);
    expect(out).not.toContain('toContainText');
  });

  it('keeps a substring check only when the spec opts in with contains: true', () => {
    const out = renderAcceptanceSpec(
      withExpect([{ target: { role: 'status', name: '文字数' }, text: '人件費', contains: true }]),
    );
    expect(out).toContain(`toContainText("人件費")`);
  });

  it('matches text targets exactly by default', () => {
    expect(locator({ text: '0円' })).toBe(`page.getByText("0円", { exact: true })`);
    expect(locator({ text: '0円', exact: false })).toBe(`page.getByText("0円")`);
  });
});

describe('generator: "最初の画面で" is a real check, not a note', () => {
  it('compiles inViewport to toBeInViewport with the whole element on screen', () => {
    const out = renderAcceptanceSpec(withExpect([{ target: { role: 'region', name: '開催概要' }, inViewport: true }]));
    expect(out).toContain(
      `await expect(page.getByRole("region", { name: "開催概要", exact: true })).toBeInViewport({ ratio: 1 });`,
    );
  });

  it('lists it in the table the human approves', () => {
    const table = renderTestCaseTable(withExpect([{ target: { role: 'heading', name: '見出し' }, inViewport: true }]));
    expect(table).toContain('heading「見出し」 がスクロールせずに全体が見える（1280×720）');
  });

  it('rejects inViewport: false (only the positive check exists)', () => {
    expect(() => withExpect([{ target: { role: 'heading', name: '見出し' }, inViewport: false }])).toThrow();
  });
});

describe('generator: url checks match the whole path', () => {
  it('"/" is not satisfied by a deeper page', () => {
    const re = new RegExp(urlPattern('/'));
    expect(re.test('http://localhost:4321/')).toBe(true);
    expect(re.test('http://localhost:4321/?q=1')).toBe(true);
    expect(re.test('http://localhost:4321/meetings/m-01/')).toBe(false);
  });
  it('a path is not satisfied by a longer path ending the same way', () => {
    const re = new RegExp(urlPattern('/register/'));
    expect(re.test('https://example.pages.dev/register/')).toBe(true);
    expect(re.test('https://example.pages.dev/a/register/')).toBe(false);
  });
});
