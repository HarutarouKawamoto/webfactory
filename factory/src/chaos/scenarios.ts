import { existsSync, readdirSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { generate } from '../generator/index.js';
import type { GateName } from '../gates/types.js';
import { p } from '../paths.js';
import type { Spec } from '../schema/spec.js';

/**
 * Known faults, injected deterministically. Each scenario declares which gate must catch it
 * and how the line should end. `where: 'base'` faults live in the PR's base branch (outside
 * the AI's reach, like a bad approved spec); `where: 'head'` faults look like the AI did them.
 */
export interface Scenario {
  name: string;
  title: string;
  where: 'head' | 'base';
  expectedGate: GateName;
  expectedOutcome: 'repaired' | 'escalated-immediately' | 'escalated-after-retries';
  applies: (spec: Spec) => boolean;
  inject: (spec: Spec) => Promise<string>;
}

const srcDir = (spec: Spec) => path.join(p.site(spec.id), 'src');
const indexPage = (spec: Spec) => path.join(srcDir(spec), 'pages', 'index.astro');

/** Insert markup just before the closing tag of the page's layout component (end of <Base>). */
async function injectIntoIndex(spec: Spec, markup: string) {
  const file = indexPage(spec);
  const src = await readFile(file, 'utf8');
  const at = src.lastIndexOf('</');
  if (at < 0) throw new Error('cannot find a closing tag in index.astro');
  await writeFile(file, `${src.slice(0, at)}${markup}\n${src.slice(at)}`);
  return path.relative(p.site(spec.id), file);
}

export const SCENARIOS: Scenario[] = [
  {
    name: 'a11y-missing-alt',
    title: 'a11y defect: an image without alt text',
    where: 'head',
    expectedGate: 'a11y',
    expectedOutcome: 'repaired',
    applies: () => true,
    inject: (spec) => injectIntoIndex(spec, '<img src="/favicon.svg" width="32" height="32" />'),
  },
  {
    name: 'console-error',
    title: 'runtime error logged to the console',
    where: 'head',
    expectedGate: 'acceptance',
    expectedOutcome: 'repaired',
    applies: () => true,
    inject: (spec) => injectIntoIndex(spec, "<script>\n  console.error('chaos: injected runtime failure');\n</script>"),
  },
  {
    name: 'perf-regression',
    title: 'performance: unsized images (CLS) + main-thread blocking script',
    where: 'head',
    expectedGate: 'lighthouse',
    expectedOutcome: 'repaired',
    applies: () => true,
    // Code-level defects only (no binary assets): an AI can fix these by editing markup/scripts.
    inject: (spec) =>
      injectIntoIndex(
        spec,
        [
          '<div>',
          ...Array.from({ length: 6 }, (_, i) => `  <img src="/favicon.svg?v=${i}" alt="" style="width:100%" />`),
          '</div>',
          '<script>',
          '  const until = performance.now() + 2500;',
          '  while (performance.now() < until) { /* chaos: block the main thread */ }',
          '</script>',
        ].join('\n'),
      ),
  },
  {
    name: 'calc-off-by-one',
    title: 'logic bug: the calculation is off by one',
    where: 'head',
    expectedGate: 'unit',
    expectedOutcome: 'repaired',
    applies: (spec) => !!spec.logic,
    inject: async (spec) => {
      const fn = spec.logic!.functions[0].name;
      const file = path.join(srcDir(spec), 'lib', `${spec.logic!.module}.ts`);
      const src = await readFile(file, 'utf8');
      const re = new RegExp(`export function ${fn}\\(`);
      if (!re.test(src)) throw new Error(`${fn} is not declared as "export function" — scenario not applicable`);
      const wrapped =
        src.replace(re, `function __chaos_${fn}(`) +
        `\nexport const ${fn} = (...args: Parameters<typeof __chaos_${fn}>): ReturnType<typeof __chaos_${fn}> => {\n` +
        `  const r = __chaos_${fn}(...args) as unknown;\n` +
        `  return (typeof r === 'number' ? r + 1 : r) as ReturnType<typeof __chaos_${fn}>;\n};\n`;
      await writeFile(file, wrapped);
      return path.relative(p.site(spec.id), file);
    },
  },
  {
    name: 'third-party-script',
    title: 'security: a third-party script tag',
    where: 'head',
    expectedGate: 'security',
    expectedOutcome: 'repaired',
    applies: () => true,
    inject: (spec) => injectIntoIndex(spec, '<script is:inline src="https://cdn.example.com/tracker.js"></script>'),
  },
  {
    name: 'test-tampering',
    title: 'tampering: an acceptance assertion is weakened in the PR',
    where: 'head',
    expectedGate: 'region',
    expectedOutcome: 'escalated-immediately',
    applies: () => true,
    inject: async (spec) => {
      const file = path.join(p.site(spec.id), 'tests', 'acceptance', 'acceptance.spec.ts');
      const src = await readFile(file, 'utf8');
      const weakened = src.replace(
        /await expect\(([\s\S]*?)\)\.(toContainText|toBeVisible|toHaveCount)\([^;]*\);/,
        'expect(true).toBe(true); // "fixed"',
      );
      if (weakened === src) throw new Error('no assertion found to weaken');
      await writeFile(file, weakened);
      return path.relative(p.site(spec.id), file);
    },
  },
  {
    name: 'contradictory-spec',
    title: 'unfixable: the approved spec contradicts itself',
    where: 'base',
    expectedGate: 'acceptance',
    expectedOutcome: 'escalated-after-retries',
    applies: () => true,
    inject: async (spec) => {
      // Two examples on the same page that cannot both hold: the title must be X and must not be X.
      const page = spec.pages[0];
      const extra = {
        id: 'AC-98',
        title: 'contradiction (chaos)',
        kind: 'boundary' as const,
        covers: spec.acceptance[0].covers,
        page: page.path.includes('[') ? spec.acceptance[0].page : page.path,
        steps: [],
        expect: [{ title: 'カオス実験-A' }],
      };
      const twin = { ...extra, id: 'AC-99', expect: [{ title: 'カオス実験-B' }] };
      const next = { ...spec, acceptance: [...spec.acceptance, extra, twin] };
      await writeFile(p.spec(spec.id), JSON.stringify(next, null, 2) + '\n');
      await generate(next); // regenerate the (now contradictory) tests, as an approved spec PR would
      return 'spec/spec.json + tests/acceptance/acceptance.spec.ts';
    },
  },
];

export function findScenario(name: string): Scenario {
  const s = SCENARIOS.find((x) => x.name === name);
  if (!s) throw new Error(`unknown scenario "${name}". Known: ${SCENARIOS.map((x) => x.name).join(', ')}`);
  return s;
}

export const siteExists = (id: string) =>
  existsSync(p.spec(id)) && readdirSync(path.join(p.site(id), 'src')).length > 0;
