import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { locator, renderAcceptanceSpec } from '../src/generator/tests.js';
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
