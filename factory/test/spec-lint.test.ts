import { readFileSync } from 'node:fs';
import YAML from 'yaml';
import { describe, expect, it } from 'vitest';
import { parseSpec, ValidationError } from '../src/io.js';
import { BriefSchema, type Brief } from '../src/schema/brief.js';
import { lintSpec } from '../src/schema/spec-lint.js';
import { SpecSchema } from '../src/schema/spec.js';

const goldenSpec = JSON.parse(readFileSync(new URL('./fixtures/golden/spec.json', import.meta.url), 'utf8'));
const goldenBrief = BriefSchema.parse(
  YAML.parse(readFileSync(new URL('./fixtures/golden/brief.yaml', import.meta.url), 'utf8')),
);

/** A small two-variant landing page: first screen, FAQ toggle, CTA. Each test breaks one thing. */
const LANDING_MUSTS = ['開催日が最初の画面でわかる', 'よくある質問を開閉できる', '申込ボタンがある'];
const landingBrief: Brief = BriefSchema.parse({
  id: 'lint-lp',
  archetype: 'landing',
  title: 'テストLP',
  goal: 'spec lint のテスト用のランディングページ',
  audience: 'テスト',
  tone: 'テスト',
  must: LANDING_MUSTS,
  variants: 2,
});
const [FIRST, FAQ, CTA] = LANDING_MUSTS;
const q = { role: 'button', name: '学生割引はありますか？' } as const;
const answer = { text: 'はい、学生は無料です。' } as const;
const landingRaw = () => ({
  id: 'lint-lp',
  archetype: 'landing',
  title: 'テストLP',
  description: 'spec lint のユニットテストで使う、二つの案を持つ架空のランディングページです。',
  lang: 'ja',
  audience: 'テスト',
  tone: 'テスト',
  pages: [
    { path: '/a/', title: 'A案', purpose: 'A案のページ' },
    { path: '/b/', title: 'B案', purpose: 'B案のページ' },
  ],
  variants: [
    { id: 'a', path: '/a/', angle: '登壇者で訴求する' },
    { id: 'b', path: '/b/', angle: '学びで訴求する' },
  ],
  acceptance: [
    {
      id: 'AC-01',
      title: '開催日が最初の画面に収まる',
      kind: 'boundary',
      covers: [FIRST],
      page: '/a/',
      expect: [{ target: { role: 'region', name: '開催概要' }, inViewport: true }],
    },
    {
      id: 'AC-02',
      title: '開催概要に開催日が書いてある',
      kind: 'normal',
      covers: [FIRST],
      page: '/b/',
      expect: [{ target: { role: 'region', name: '開催概要' }, text: '2027年3月13日', contains: true }],
    },
    {
      id: 'AC-03',
      title: '質問を押すと答えが開く（A案）',
      kind: 'normal',
      covers: [FAQ],
      page: '/a/',
      steps: [{ action: 'click', target: q }],
      expect: [{ target: answer, visible: true }],
    },
    {
      id: 'AC-04',
      title: 'もう一度押すと答えが閉じる（B案）',
      kind: 'boundary',
      covers: [FAQ],
      page: '/b/',
      steps: [
        { action: 'click', target: q },
        { action: 'click', target: q },
      ],
      expect: [{ target: answer, hidden: true }],
    },
    {
      id: 'AC-05',
      title: '申込ボタンがある',
      kind: 'normal',
      covers: [CTA],
      page: '/a/',
      expect: [{ target: { role: 'link', name: '参加を申し込む' }, count: 1 }],
    },
  ],
});

type Raw = ReturnType<typeof landingRaw>;
const lint = (mutate: (raw: Raw) => void = () => {}) => {
  const raw = landingRaw();
  mutate(raw);
  return lintSpec(SpecSchema.parse(raw), landingBrief);
};
const ac = (raw: Raw, id: string) => raw.acceptance.find((a) => a.id === id)! as Record<string, unknown>;

describe('spec lint', () => {
  it('passes a spec that proves everything', () => {
    expect(lint()).toEqual({ errors: [], warnings: [] });
    expect(lintSpec(SpecSchema.parse(goldenSpec), goldenBrief)).toEqual({ errors: [], warnings: [] });
  });

  it('A: a "最初の画面" must needs an inViewport check', () => {
    const { errors } = lint((raw) => {
      ac(raw, 'AC-01').expect = [{ target: { role: 'region', name: '開催概要' }, visible: true }];
    });
    expect(errors).toEqual([expect.stringContaining(`must "${FIRST}" is about the first screen`)]);
  });

  it('B: a toggle needs the open state and the close-by-clicking-again state', () => {
    // Only the end state ("closed") — a dead button passes.
    const onlyClosed = lint((raw) => {
      ac(raw, 'AC-03').expect = [{ target: answer, hidden: true }];
    });
    expect(onlyClosed.errors).toEqual([expect.stringContaining(`must "${FAQ}" opens and closes`)]);
    // Never clicked twice — closing is not proven.
    const neverClosed = lint((raw) => {
      ac(raw, 'AC-04').steps = [{ action: 'click', target: q }];
      ac(raw, 'AC-04').expect = [{ target: answer, visible: true }];
    });
    expect(neverClosed.errors).toEqual([expect.stringContaining(`must "${FAQ}" opens and closes`)]);
  });

  it('C: an interaction proven on one variant must be proven on every variant', () => {
    const { errors } = lint((raw) => {
      ac(raw, 'AC-04').page = '/a/';
    });
    expect(errors).toEqual([
      expect.stringMatching(/must "よくある質問を開閉できる" .*add an interactive example on \/b\//),
    ]);
  });

  it('inputs: every typed-into field needs an error or boundary example', () => {
    const raw = structuredClone(goldenSpec);
    // Golden's AC-03 (boundary, nothing filled) proves the empty case; make it a normal example.
    raw.acceptance[2].kind = 'normal';
    raw.acceptance[0].kind = 'error'; // keep the schema's "≥1 error/boundary" rule satisfied
    expect(lintSpec(SpecSchema.parse(raw), goldenBrief).errors).toEqual([]); // AC-01 now fills it as an error
    raw.acceptance[0].kind = 'normal';
    raw.acceptance.push({
      ...raw.acceptance[2],
      id: 'AC-04',
      kind: 'boundary',
      page: '/other/',
      steps: [],
    });
    expect(lintSpec(SpecSchema.parse(raw), goldenBrief).errors).toEqual([
      expect.stringContaining('input textbox「文章」 has no error or boundary example'),
    ]);
  });

  it('E: warns (does not block) when a region is checked by its name only', () => {
    const { errors, warnings } = lint((raw) => {
      ac(raw, 'AC-02').expect = [{ target: { role: 'heading', name: 'B案の見出し' }, visible: true }];
    });
    expect(errors).toEqual([]);
    expect(warnings).toEqual([expect.stringContaining('AC-01: region「開催概要」 is checked by its name only')]);
  });

  it('runs inside parseSpec with a brief, so the spec AI gets it in the schema-fix loop', () => {
    const raw = landingRaw();
    ac(raw, 'AC-01').expect = [{ target: { role: 'region', name: '開催概要' }, visible: true }];
    expect(() => parseSpec(raw, landingBrief)).toThrow(ValidationError);
    // Without a brief (implementation and regen gates) the approved spec is not re-judged.
    expect(() => parseSpec(raw)).not.toThrow();
  });
});
