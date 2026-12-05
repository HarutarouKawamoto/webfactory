import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { locator, renderAcceptanceSpec, renderTestCaseTable, urlPattern } from '../src/generator/tests.js';
import { FAVICON_COLORS, factoryOwnedFiles, pagesDomain, stubFiles } from '../src/generator/scaffold.js';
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

describe('generator: viewport "mobile" runs an example on a phone screen', () => {
  const mobile = (raw: Record<string, unknown>) => {
    const spec = structuredClone(golden);
    Object.assign(spec.acceptance[2], raw);
    return SpecSchema.parse(spec);
  };

  it('sets the 375×812 viewport before the first navigation', () => {
    const out = renderAcceptanceSpec(mobile({ viewport: 'mobile' }));
    const test = out.slice(out.indexOf('AC-03'));
    expect(test).toContain(
      `await page.setViewportSize({ width: 375, height: 812 });\n    await page.goto("/");\n    await expect(page.getByRole("heading", { name: "文字数カウンター", exact: true })).toBeInViewport({ ratio: 1 });`,
    );
    // Only the example that asked for it.
    expect(out.match(/setViewportSize/g)).toHaveLength(1);
  });

  it('leaves examples without a viewport exactly as before', () => {
    expect(renderAcceptanceSpec(SpecSchema.parse(structuredClone(golden)))).not.toContain('setViewportSize');
  });

  it('tells the human which screen an inViewport check is judged on', () => {
    const table = renderTestCaseTable(mobile({ viewport: 'mobile' }));
    expect(table).toContain('| AC-03 | boundary | 何も入力していないときは0を表示する | / 📱375×812 |');
    expect(table).toContain('heading「文字数カウンター」 がスクロールせずに全体が見える（375×812）');
  });

  it('accepts only "mobile"', () => {
    expect(() => mobile({ viewport: 'tablet' })).toThrow();
  });
});

describe('prototype: dummy records in spec/data with dynamic detail pages', () => {
  const prototype = (data: unknown, archetype = 'prototype') => {
    const raw = structuredClone(golden);
    raw.archetype = archetype;
    delete raw.logic;
    raw.pages.push({ path: '/meetings/[id]/', title: '議事録', purpose: '会議ごとの議事録の詳細' });
    raw.data = data;
    return SpecSchema.parse(raw);
  };
  const meetings = {
    collection: 'meetings',
    key: 'id',
    fields: [
      { name: 'id', type: 'string' },
      { name: 'title', type: 'string' },
    ],
    minEntries: 5,
  };

  it('accepts data on a prototype, and keeps it optional', () => {
    expect(prototype(meetings).data?.collection).toBe('meetings');
    expect(prototype(undefined).data).toBeUndefined();
  });

  it('still rejects data on archetypes without a collection', () => {
    expect(() => prototype(meetings, 'landing')).toThrow(/only catalog and prototype/);
  });

  it('wires getStaticPaths of the [id] page to spec/data, like a catalog', () => {
    const stub = stubFiles(prototype(meetings)).get('sites/golden-counter/src/pages/meetings/[id]/index.astro');
    expect(stub).toContain(`import entries from '../../../../spec/data/meetings.json';`);
    expect(stub).toContain('params: { id: entry.id }');
  });
});

describe('generator: per-site favicon and robots.txt are factory-owned', () => {
  const spec = (patch: Record<string, unknown> = {}) => SpecSchema.parse({ ...structuredClone(golden), ...patch });
  const owned = (s: Spec) => factoryOwnedFiles(s);

  it('is deterministic: the title’s first character on a colour picked by the site id', () => {
    const a = owned(spec()).get('sites/golden-counter/public/favicon.svg');
    expect(a).toBe(owned(spec()).get('sites/golden-counter/public/favicon.svg'));
    expect(a).toContain('>文</text>');
    expect(FAVICON_COLORS.some((c) => a?.includes(`fill="${c}"`))).toBe(true);
    // Another id may land on another colour; latin initials are upper-cased; markup is escaped.
    expect(owned(spec({ title: 'sorami <notes>' })).get('sites/golden-counter/public/favicon.svg')).toContain(
      '>S</text>',
    );
    expect(owned(spec({ title: '<タグ>' })).get('sites/golden-counter/public/favicon.svg')).toContain('>&lt;</text>');
  });

  it('every tile colour keeps white text at WCAG AA (≥ 4.5:1)', () => {
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const c of FAVICON_COLORS) expect(1.05 / (lum(c) + 0.05), c).toBeGreaterThanOrEqual(4.5);
  });

  it('robots.txt points search engines at the sitemap — and keeps a prototype out (noindex)', () => {
    expect(owned(spec()).get('sites/golden-counter/public/robots.txt')).toBe(
      `User-agent: *\nAllow: /\n\nSitemap: https://${pagesDomain('golden-counter')}/sitemap.xml\n`,
    );
    const proto = owned(spec({ archetype: 'prototype', logic: undefined })).get(
      'sites/golden-counter/public/robots.txt',
    );
    expect(proto).toContain('Disallow: /');
    expect(proto).not.toContain('Sitemap');
  });

  it('the config wires the factory build step, with no sitemap for a prototype', () => {
    const config = owned(spec()).get('sites/golden-counter/astro.config.mjs')!;
    expect(config).toContain(`import siteBasics from '../../factory/astro/site-basics.mjs';`);
    expect(config).toContain(
      `integrations: [preact(), siteBasics({"title":"文字数カウンター","lang":"ja","locale":"ja_JP","sitemap":true})],`,
    );
    expect(
      owned(spec({ archetype: 'prototype', logic: undefined })).get('sites/golden-counter/astro.config.mjs'),
    ).toContain('"sitemap":false');
  });

  it('src stubs no longer carry the favicon (it is regenerated, never hand-made)', () => {
    expect([...stubFiles(spec()).keys()].some((f) => f.includes('public/'))).toBe(false);
  });

  it('logic stubs keep the type parameters of a generic signature', () => {
    const base = spec();
    if (!base.logic) throw new Error('golden fixture has no logic');
    const fn = { ...base.logic.functions[0], name: 'shuffle', signature: '<T>(items: T[], randoms: number[]) => T[]' };
    const generic = spec({ logic: { ...base.logic, functions: [fn] } });
    const lib = [...stubFiles(generic).entries()].find(([f]) => f.includes('/src/lib/'))?.[1];
    expect(lib).toContain('export function shuffle<T>(items: T[], randoms: number[]): T[] {');
  });
});
