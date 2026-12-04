import { existsSync, readdirSync } from 'node:fs';
import { readFile, readdir, rm } from 'node:fs/promises';
import path from 'node:path';

import { checkPullRequest } from '../../policy/policy.mjs';
import { git, run, tail } from '../exec.js';
import { diffGenerated } from '../generator/index.js';
import { loadBrief, loadSpec, readJson, ValidationError } from '../io.js';
import { p, repoRoot } from '../paths.js';
import type { Spec } from '../schema/spec.js';
import { lintSpec } from '../schema/spec-lint.js';
import { pagePathOf } from '../../astro/site-basics.mjs';
import { checkBasics } from './basics.js';
import { judgeDiffBudget, type DiffBudget } from './diff-budget.js';
import type { GateContext, GateResult } from './types.js';

type Check = (ctx: GateContext) => Promise<Omit<GateResult, 'name' | 'durationMs'>>;

const ok = (summary: string, extra: Partial<GateResult> = {}) => ({ status: 'pass' as const, summary, ...extra });
const fail = (summary: string, details?: string, extra: Partial<GateResult> = {}) => ({
  status: 'fail' as const,
  summary,
  details,
  ...extra,
});
const skip = (summary: string) => ({ status: 'skip' as const, summary });

const siteRel = (site: string) => `sites/${site}`;

/** Region: the PR's diff against its base stays inside what this PR kind may touch. */
export const region: Check = async ({ site, kind, base }) => {
  if (!base) return skip('no base ref (local run) — region check runs in CI');
  const mergeBase = await git(`merge-base ${base} HEAD`);
  const changed = (await git(`diff --name-only ${mergeBase} HEAD`)).split('\n').filter(Boolean);
  const verdict = checkPullRequest({ kind, site, changedFiles: changed });
  if (verdict.ok) return ok(`${changed.length} changed file(s), all inside the ${kind} PR's area`);
  return fail(
    `${kind} PR touches files it does not own`,
    `Out-of-area changes:\n${verdict.violations.map((v: string) => `- ${v}`).join('\n')}\n\n` +
      (kind === 'implement'
        ? 'Implementation PRs may only change src/. Tests, spec and config belong to the approved spec PR.'
        : kind === 'regen'
          ? 'Regeneration PRs may only change factory-generated files (config, headers, generated tests).'
          : kind === 'fix'
            ? 'Fix PRs may only change src/ and the factory-generated files of the regen they continue.'
            : 'Spec PRs may only change the brief and the site folder.'),
    { repairable: false },
  );
};

/**
 * Diff budget (fix PRs): the src/ change to a live site stays small and edits existing files only.
 * The prompt asks for a minimal change; this gate is what holds it. Over budget is not repairable —
 * a repair round would only add to the diff — so the PR goes straight to a human.
 */
export const diffBudget: Check = async ({ site, base }) => {
  if (!base) return skip('no base ref (local run) — the diff budget is judged in CI');
  const mergeBase = await git(`merge-base ${base} HEAD`);
  const src = `${siteRel(site)}/src`;
  const [nameStatus, numstat] = await Promise.all([
    git(`diff --name-status -M ${mergeBase} HEAD -- ${src}`),
    git(`diff --numstat -M ${mergeBase} HEAD -- ${src}`),
  ]);
  const budget = JSON.parse(await readFile(p.thresholds, 'utf8')).fix as DiffBudget;
  const v = judgeDiffBudget(nameStatus, numstat, budget);
  const size = `${v.files}/${budget.maxFiles} file(s), ${v.lines}/${budget.maxChangedLines} changed line(s)`;
  if (v.ok) return ok(`src change within budget: ${size}`);
  return fail(
    `src change over the fix budget (${size})`,
    `${v.problems.map((x) => `- ${x}`).join('\n')}\n\n` +
      'A fix PR may only make a small edit to existing files in src/ (limits: factory/policy/thresholds.json "fix"). ' +
      'A bigger change to a live site is a human decision: take over this branch, or change the spec.',
    { repairable: false },
  );
};

/** Spec schema + traceability (every brief must-have is covered by an example) + data validation. */
export const specSchema: Check = async ({ site }) => {
  try {
    const brief = await loadBrief(site);
    const spec = await loadSpec(site, brief);
    // Lint errors already failed loadSpec; warnings pass but are shown to the reviewer and the human.
    const { warnings } = lintSpec(spec, brief);
    return ok(
      `spec valid: ${spec.acceptance.length} examples, ${spec.pages.length} page(s), all ${brief.must.length} must-haves covered` +
        (warnings.length ? ` (${warnings.length} lint warning(s))` : ''),
      warnings.length ? { details: warnings.map((w) => `⚠ ${w}`).join('\n') } : {},
    );
  } catch (err) {
    if (err instanceof ValidationError) return fail(err.message.split('\n')[0], err.problems.join('\n'));
    throw err;
  }
};

/** Tamper check: generated tests/config are byte-identical to a fresh generation from spec.json. */
export const generated: Check = async ({ site }) => {
  const spec = await loadSpec(site);
  const drift = await diffGenerated(spec);
  if (!drift.length) return ok('generated tests and config match spec.json');
  return fail(
    'generated files differ from what spec.json produces',
    `Edited or stale generated files:\n${drift.map((d) => `- ${d}`).join('\n')}`,
    { repairable: false },
  );
};

/** Type check (astro check) + ESLint over src and tests. */
export const staticCheck: Check = async ({ site }) => {
  const root = siteRel(site);
  await run(`npx astro sync --root ${root}`, { quiet: true });
  const check = await run(`npx astro check --root ${root}`, { timeoutMs: 180_000 });
  if (check.code !== 0) return fail('astro check reported type errors', tail(check.output));
  const targets = [`${root}/src`, existsSync(path.join(repoRoot, root, 'tests')) ? `${root}/tests` : ''].filter(
    Boolean,
  );
  const lint = await run(`npx eslint --max-warnings 0 ${targets.join(' ')}`, { timeoutMs: 120_000 });
  if (lint.code !== 0) return fail('ESLint found problems', tail(lint.output));
  return ok('types and lint clean');
};

const hasUnitTests = (site: string) =>
  ['unit', 'extra'].some((d) => {
    const dir = path.join(p.site(site), 'tests', d);
    return existsSync(dir) && readdirSync(dir).some((f) => f.endsWith('.test.ts'));
  });

export const unit: Check = async ({ site }) => {
  if (!hasUnitTests(site)) return skip('no unit tests for this archetype');
  const r = await run(`npx vitest run --config factory/testing/vitest.site.config.ts`, {
    env: { SITE: site },
    timeoutMs: 120_000,
  });
  if (r.code !== 0) return fail('unit tests failed (worked examples from the spec)', tail(r.output));
  return ok('all worked examples hold');
};

export const build: Check = async ({ site }) => {
  await rm(p.dist(site), { recursive: true, force: true });
  const r = await run(`npx astro build --root ${siteRel(site)}`, { timeoutMs: 240_000 });
  if (r.code !== 0) return fail('astro build failed', tail(r.output));
  return ok('static build succeeded');
};

interface PwResult {
  title: string;
  status: string;
  error?: string;
}

/** Flatten Playwright's JSON report into one row per test. */
async function playwrightResults(site: string): Promise<PwResult[]> {
  const report = await readJson<{ suites?: unknown[] }>(
    path.join(repoRoot, '.factory', 'reports', `${site}-playwright.json`),
    {},
  );
  const out: PwResult[] = [];
  const walk = (suite: Record<string, unknown>, prefix: string[]) => {
    const title =
      typeof suite.title === 'string' && suite.title && !suite.title.endsWith('.ts')
        ? [...prefix, suite.title]
        : prefix;
    for (const spec of (suite.specs as Record<string, unknown>[] | undefined) ?? []) {
      for (const t of (spec.tests as Record<string, unknown>[] | undefined) ?? []) {
        const results = (t.results as Record<string, unknown>[] | undefined) ?? [];
        const last = results.at(-1) ?? {};
        const err = (last.error as { message?: string } | undefined)?.message;
        out.push({
          title: [...title, spec.title as string].join(' › '),
          status: (last.status as string) ?? 'unknown',
          error: err,
        });
      }
    }
    for (const child of (suite.suites as Record<string, unknown>[] | undefined) ?? []) walk(child, title);
  };
  for (const s of (report.suites as Record<string, unknown>[] | undefined) ?? []) walk(s, []);
  return out;
}

const ESC = String.fromCharCode(27);
const stripAnsi = (s: string) =>
  s
    .split(ESC)
    .map((part, i) => (i === 0 ? part : part.replace(/^\[[0-9;]*m/, '')))
    .join('');

async function playwright(site: string, project: 'acceptance' | 'a11y' | 'basics', { expectRed = false } = {}) {
  const r = await run(`npx playwright test --config factory/testing/playwright.config.ts --project ${project}`, {
    // Red check: every test is expected to fail on the empty scaffold, so let it fail fast.
    env: { SITE: site, ...(expectRed ? { FACTORY_EXPECT_RED: '1' } : {}) },
    timeoutMs: 300_000,
  });
  return { exec: r, results: await playwrightResults(site) };
}

function describeFailures(results: PwResult[]) {
  return results
    .filter((r) => r.status !== 'passed' && r.status !== 'skipped')
    .slice(0, 15)
    .map(
      (r) =>
        `✗ ${r.title}\n${stripAnsi(r.error ?? '')
          .split('\n')
          .slice(0, 12)
          .join('\n')}`,
    )
    .join('\n\n');
}

export const acceptance: Check = async ({ site }) => {
  const { exec, results } = await playwright(site, 'acceptance');
  const failed = results.filter((r) => r.status !== 'passed');
  if (exec.code !== 0 || failed.length) {
    return fail(
      `${failed.length}/${results.length} acceptance test(s) failed`,
      describeFailures(results) || tail(exec.output),
      {
        metrics: { total: results.length, failed: failed.length },
      },
    );
  }
  return ok(`${results.length} acceptance test(s) passed, 0 console errors`, { metrics: { total: results.length } });
};

export const a11y: Check = async ({ site }) => {
  const { exec, results } = await playwright(site, 'a11y');
  const failed = results.filter((r) => r.status !== 'passed');
  if (exec.code !== 0 || failed.length)
    return fail(
      `axe found blocking violations on ${failed.length} page(s)`,
      describeFailures(results) || tail(exec.output),
    );
  return ok(`axe: no serious/critical violations on ${results.length} page(s)`);
};

async function listFiles(dir: string, ext: RegExp): Promise<string[]> {
  if (!existsSync(dir)) return [];
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries.filter((e) => e.isFile() && ext.test(e.name)).map((e) => path.join(e.parentPath, e.name));
}

/**
 * Basics: what every site needs whatever its archetype — a 404 page, robots.txt, a favicon, a unique
 * title and description and the OG tags on every page (static, seconds), and no sideways scrolling
 * on a 375px phone (browser). The factory's build step supplies 404/OG/sitemap; the implementation
 * supplies titles, descriptions and a layout that fits.
 */
export const basics: Check = async ({ site }) => {
  const dist = p.dist(site);
  const html = await listFiles(dist, /\.html$/);
  if (!html.length) return fail('no built HTML to inspect (did the build run?)');
  const pages = await Promise.all(
    html.map(async (file) => ({ path: pagePathOf(path.relative(dist, file)), html: await readFile(file, 'utf8') })),
  );
  const top = new Set(await readdir(dist));
  const problems = checkBasics(pages, top);
  if (problems.length)
    return fail(`${problems.length} basic page-quality problem(s)`, problems.slice(0, 30).join('\n'));
  const { exec, results } = await playwright(site, 'basics');
  const failed = results.filter((r) => r.status !== 'passed');
  if (exec.code !== 0 || failed.length)
    return fail(
      `horizontal overflow at 375px on ${failed.length} page(s)`,
      describeFailures(results) || tail(exec.output),
    );
  return ok(
    `404, robots.txt, favicon, unique titles/descriptions and OG tags on ${pages.length} page(s); no overflow at 375px on ${results.length}`,
  );
};

const SECRET_PATTERNS: [string, RegExp][] = [
  ['AWS access key', /AKIA[0-9A-Z]{16}/],
  ['Anthropic API key', /sk-ant-[A-Za-z0-9_-]{20,}/],
  ['GitHub token', /gh[pousr]_[A-Za-z0-9]{36,}/],
  ['Slack token', /xox[baprs]-[A-Za-z0-9-]{10,}/],
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
];

/**
 * Security: only what *this PR* can introduce blocks. Pre-existing dependency advisories
 * (npm audit / CodeQL) are reported by the weekly monitor instead of stopping the line.
 */
export const security: Check = async ({ site }) => {
  const findings: string[] = [];
  for (const file of await listFiles(path.join(p.site(site), 'src'), /\.(astro|ts|tsx|js|mjs|css|json|md)$/)) {
    const text = await readFile(file, 'utf8');
    for (const [label, re] of SECRET_PATTERNS)
      if (re.test(text)) findings.push(`${path.relative(repoRoot, file)}: looks like a ${label}`);
  }
  const html = await listFiles(p.dist(site), /\.html$/);
  if (!html.length) return fail('no built HTML to inspect (did the build run?)');
  for (const file of html) {
    const rel = path.relative(p.dist(site), file);
    const text = await readFile(file, 'utf8');
    if (!/<meta[^>]+http-equiv="content-security-policy"/i.test(text))
      findings.push(`${rel}: missing CSP <meta> (Astro security.csp)`);
    for (const m of text.matchAll(/<script[^>]*\ssrc=["']?((?:https?:)?\/\/[^"' >]+)/gi))
      findings.push(`${rel}: third-party script ${m[1]}`);
    for (const m of text.matchAll(/<link[^>]*rel=["']?stylesheet[^>]*href=["']?((?:https?:)?\/\/[^"' >]+)/gi))
      findings.push(`${rel}: third-party stylesheet ${m[1]}`);
    for (const m of text.matchAll(/<[a-z][^>]*\s(on[a-z]+)=/gi))
      findings.push(`${rel}: inline event handler ${m[1]}= (blocked by CSP — use a script)`);
    if (/href=["']?\s*javascript:/i.test(text)) findings.push(`${rel}: javascript: URL`);
  }
  if (!existsSync(path.join(p.dist(site), '_headers')))
    findings.push('dist/_headers is missing (security headers would not be served)');
  if (findings.length) return fail(`${findings.length} security finding(s)`, findings.slice(0, 30).join('\n'));
  return ok(`no secrets, no third-party scripts, CSP present on ${html.length} page(s)`);
};

interface Lhr {
  requestedUrl: string;
  categories: Record<string, { score: number | null; auditRefs: { id: string; weight: number }[] }>;
  audits: Record<
    string,
    { id: string; title: string; score: number | null; displayValue?: string; scoreDisplayMode?: string }
  >;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/** Lighthouse: median of N runs per page; failing categories come back with the audits that cost points. */
export const lighthouse: Check = async ({ site }) => {
  const spec: Spec = await loadSpec(site);
  const thresholds = JSON.parse(await readFile(p.thresholds, 'utf8'));
  const bar: Record<string, number | null> = thresholds.lighthouse[spec.archetype];
  const runs: number = thresholds.lighthouse.runs;
  const outDir = path.join(repoRoot, '.lighthouseci');
  await rm(outDir, { recursive: true, force: true });
  if (!process.env.CHROME_PATH) {
    const { chromium } = await import('@playwright/test');
    process.env.CHROME_PATH = chromium.executablePath();
  }
  const r = await run(
    `npx lhci collect --staticDistDir=${siteRel(site)}/dist --numberOfRuns=${runs} --settings.chromeFlags="--headless=new --no-sandbox"`,
    { timeoutMs: 600_000 },
  );
  const files = (await readdir(outDir).catch(() => [] as string[])).filter(
    (f) => f.startsWith('lhr-') && f.endsWith('.json'),
  );
  if (r.code !== 0 || !files.length) return fail('Lighthouse could not run', tail(r.output));

  const byUrl = new Map<string, Lhr[]>();
  for (const f of files) {
    const lhr = JSON.parse(await readFile(path.join(outDir, f), 'utf8')) as Lhr;
    const key = new URL(lhr.requestedUrl).pathname;
    byUrl.set(key, [...(byUrl.get(key) ?? []), lhr]);
  }
  const problems: string[] = [];
  const scores: Record<string, Record<string, number>> = {};
  for (const [url, lhrs] of byUrl) {
    scores[url] = {};
    for (const [category, min] of Object.entries(bar)) {
      if (min === null) continue;
      const values = lhrs.map((l) => Math.round((l.categories[category]?.score ?? 0) * 100));
      const med = median(values);
      scores[url][category] = med;
      if (med < min) {
        // Hand the repair stage the audits that lost points, not just a number.
        const sample = lhrs[0];
        const losing = sample.categories[category].auditRefs
          .filter((ref) => ref.weight > 0)
          .map((ref) => sample.audits[ref.id])
          .filter((a) => a && a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== 'informative')
          .slice(0, 8)
          .map((a) => `    - ${a.id}: ${a.title}${a.displayValue ? ` (${a.displayValue})` : ''}`);
        problems.push(`${url} ${category}: median ${med} < ${min} (runs: ${values.join(', ')})\n${losing.join('\n')}`);
      }
    }
  }
  const metrics = { scores };
  if (problems.length)
    return fail(`Lighthouse below the ${spec.archetype} bar on ${problems.length} check(s)`, problems.join('\n'), {
      metrics,
    });
  return ok(`Lighthouse median of ${runs} runs meets the ${spec.archetype} bar on ${byUrl.size} page(s)`, { metrics });
};

/**
 * Red check (spec PRs): the generated acceptance tests must FAIL against the empty scaffold.
 * A test that is already green before anything is implemented proves nothing.
 */
export const redCheck: Check = async ({ site }) => {
  const b = await build({ site, kind: 'spec', base: null });
  if (b.status === 'fail') return fail('the scaffold does not build', b.details);
  const vacuous: string[] = [];
  let total = 0;
  if (hasUnitTests(site)) {
    await run(`npx vitest run --config factory/testing/vitest.site.config.ts`, {
      env: { SITE: site },
      timeoutMs: 120_000,
    });
    const unitReport = await readJson<{
      testResults?: { name: string; assertionResults: { fullName: string; status: string }[] }[];
    }>(path.join(repoRoot, '.factory', 'reports', `${site}-unit.json`), {});
    for (const file of unitReport.testResults ?? []) {
      if (!file.name.replace(/\\/g, '/').includes('/tests/unit/')) continue;
      for (const a of file.assertionResults) {
        total++;
        if (a.status === 'passed') vacuous.push(`unit: ${a.fullName}`);
      }
    }
  }
  const { results } = await playwright(site, 'acceptance', { expectRed: true });
  const generatedResults = results.filter((r) => /AC-\d+/.test(r.title));
  total += generatedResults.length;
  vacuous.push(...generatedResults.filter((r) => r.status === 'passed').map((r) => `acceptance: ${r.title}`));
  const extraGreen = results.filter((r) => !/AC-\d+/.test(r.title) && r.status === 'passed').length;
  if (vacuous.length) {
    return fail(
      `${vacuous.length} test(s) already pass on the empty scaffold`,
      vacuous.join('\n') + '\n\nThese examples do not constrain the implementation. Make them specific.',
    );
  }
  return ok(
    `all ${total} generated test(s) are red on the scaffold${extraGreen ? ` (${extraGreen} extra test(s) already green — informational)` : ''}`,
    {
      metrics: { total, extraGreen },
    },
  );
};
