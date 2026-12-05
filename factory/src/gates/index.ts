import { writeFileEnsured } from '../io.js';
import { git } from '../exec.js';
import path from 'node:path';
import { repoRoot } from '../paths.js';
import {
  a11y,
  basics,
  acceptance,
  build,
  diffBudget,
  generated,
  lighthouse,
  redCheck,
  region,
  security,
  specSchema,
  staticCheck,
  unit,
} from './checks.js';
import type { GateContext, GateName, GateReport, GateResult, PrKind } from './types.js';

/** Cheapest first, fail fast: seconds-long checks run before minute-long ones. */
const PIPELINES: Record<PrKind, [GateName, (ctx: GateContext) => ReturnType<typeof region>][]> = {
  spec: [
    ['region', region],
    ['spec-schema', specSchema],
    ['generated', generated],
    ['static', staticCheck],
    ['red-check', redCheck],
  ],
  implement: [
    ['region', region],
    ['generated', generated],
    ['static', staticCheck],
    ['unit', unit],
    ['build', build],
    ['security', security],
    ['basics', basics],
    ['acceptance', acceptance],
    ['a11y', a11y],
    ['lighthouse', lighthouse],
  ],
  // A failed regen plus a budgeted src change: the regen bar, and the change must stay small.
  fix: [
    ['region', region],
    ['diff-budget', diffBudget],
    ['generated', generated],
    ['static', staticCheck],
    ['unit', unit],
    ['build', build],
    ['security', security],
    ['basics', basics],
    ['acceptance', acceptance],
    ['a11y', a11y],
    ['lighthouse', lighthouse],
  ],
  // Same bar as an implementation PR: the existing site must pass the regenerated tests.
  regen: [
    ['region', region],
    ['generated', generated],
    ['static', staticCheck],
    ['unit', unit],
    ['build', build],
    ['security', security],
    ['basics', basics],
    ['acceptance', acceptance],
    ['a11y', a11y],
    ['lighthouse', lighthouse],
  ],
};

export async function runGates(
  ctx: GateContext,
  opts: { only?: GateName[]; onGate?: (r: GateResult) => void } = {},
): Promise<GateReport> {
  const startedAt = new Date().toISOString();
  const gates: GateResult[] = [];
  let firstFailure: GateName | null = null;
  for (const [name, check] of PIPELINES[ctx.kind]) {
    if (opts.only && !opts.only.includes(name)) continue;
    if (firstFailure) {
      gates.push({ name, status: 'skip', durationMs: 0, summary: `not run: ${firstFailure} failed first` });
      continue;
    }
    const t0 = Date.now();
    let result: GateResult;
    try {
      result = { name, durationMs: 0, ...(await check(ctx)) };
    } catch (err) {
      result = {
        name,
        durationMs: 0,
        status: 'fail',
        summary: 'gate crashed',
        details: String((err as Error).stack ?? err),
      };
    }
    result.durationMs = Date.now() - t0;
    gates.push(result);
    opts.onGate?.(result);
    if (result.status === 'fail') firstFailure = name;
  }
  const commit = await git('rev-parse HEAD').catch(() => null);
  const report: GateReport = {
    site: ctx.site,
    kind: ctx.kind,
    commit,
    startedAt,
    finishedAt: new Date().toISOString(),
    passed: firstFailure === null,
    firstFailure,
    gates,
  };
  await writeFileEnsured(
    path.join(repoRoot, '.factory', 'reports', `${ctx.site}-gates.json`),
    JSON.stringify(report, null, 2),
  );
  return report;
}

const ICON = { pass: '✅', fail: '❌', skip: '⏭️' } as const;

export function reportMarkdown(report: GateReport): string {
  const head = report.passed
    ? `### ✅ All ${report.kind} gates passed`
    : `### ❌ Stopped at gate \`${report.firstFailure}\``;
  const rows = report.gates.map(
    (g) =>
      `| ${ICON[g.status]} | \`${g.name}\` | ${(g.durationMs / 1000).toFixed(1)}s | ${g.summary.replace(/\|/g, '\\|')} |`,
  );
  const failed = report.gates.find((g) => g.status === 'fail');
  return [
    head,
    '',
    '| | Gate | Time | Result |',
    '|---|---|---|---|',
    ...rows,
    ...(failed?.details
      ? [
          '',
          '<details><summary>Failure details</summary>',
          '',
          '```',
          failed.details.slice(0, 6000),
          '```',
          '',
          '</details>',
        ]
      : []),
    '',
    `<!-- webfactory:gate-report ${JSON.stringify({ site: report.site, kind: report.kind, passed: report.passed, firstFailure: report.firstFailure, commit: report.commit })} -->`,
  ].join('\n');
}

/** Implement-PR gate names in pipeline order (the portal lists every one, failures or not). */
export const IMPLEMENT_GATES: GateName[] = PIPELINES.implement.map(([name]) => name);
