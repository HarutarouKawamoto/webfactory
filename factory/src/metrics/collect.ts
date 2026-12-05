import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { run } from '../exec.js';
import { writeFileEnsured } from '../io.js';
import { repoRoot } from '../paths.js';
import { pagesDomain } from '../generator/scaffold.js';
import { IMPLEMENT_GATES } from '../gates/index.js';
import { RUN_MARKER, type RunRecord } from '../orchestrator/records.js';

/**
 * Metrics are computed from GitHub's records, not from the factory's say-so:
 *  - pass/fail per attempt  ← comments posted by the CI workflow (github-actions[bot])
 *  - escalations            ← `labeled` events in the PR timeline (a removed label still counts)
 *  - approval wait          ← spec PR created → merged
 * Only tokens and API-equivalent cost come from the factory's run record (GitHub can't see them).
 */

const GATE_MARKER = 'webfactory:gate-report';

async function gh<T>(args: string): Promise<T> {
  const r = await run(`gh ${args}`, { quiet: true });
  if (r.code !== 0) throw new Error(`gh ${args} failed: ${r.output}`);
  return JSON.parse(r.output) as T;
}

interface Pr {
  number: number;
  title: string;
  headRefName: string;
  url: string;
  state: string;
  createdAt: string;
  mergedAt: string | null;
}
interface Comment {
  author: { login: string };
  body: string;
  createdAt: string;
}
interface GateComment {
  site: string;
  kind: string;
  passed: boolean;
  firstFailure: string | null;
  commit: string;
}

function markers<T>(comments: Comment[], marker: string, botOnly: boolean): T[] {
  const out: T[] = [];
  for (const c of comments) {
    if (botOnly && c.author.login !== 'github-actions') continue;
    const m = new RegExp(`<!-- ${marker} (\\{.*\\}) -->`).exec(c.body);
    if (m) out.push(JSON.parse(m[1]) as T);
  }
  return out;
}

/**
 * CI also re-runs when a draft PR turns ready, after the gates already passed, and again after a human
 * fixes an escalated PR. Only reports up to and including the first pass describe the factory's own loop.
 */
const untilFirstPass = (gates: GateComment[]) => {
  const i = gates.findIndex((g) => g.passed);
  return i === -1 ? gates : gates.slice(0, i + 1);
};

const siteOf = (branch: string) => /^factory\/([^/]+)\//.exec(branch)?.[1] ?? null;
const pct = (num: number, den: number) => (den ? Math.round((num / den) * 1000) / 10 : null);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export async function collectMetrics() {
  const slug = (await run('gh repo view --json nameWithOwner -q .nameWithOwner', { quiet: true })).output.trim();
  const list = (label: string) =>
    gh<Pr[]>(
      `pr list --state all --label ${label} --json number,title,headRefName,url,state,createdAt,mergedAt -L 500`,
    );
  const [specPrs, implPrs, chaosPrs] = await Promise.all([
    list('factory:spec'),
    list('factory:impl'),
    list('factory:chaos'),
  ]);

  const detail = async (pr: Pr) => {
    const { comments } = await gh<{ comments: Comment[] }>(`pr view ${pr.number} --json comments`);
    const timeline = await gh<{ event: string; label?: { name: string } }[]>(
      `api repos/${slug}/issues/${pr.number}/timeline --paginate`,
    );
    return {
      gates: markers<GateComment>(comments, GATE_MARKER, true),
      record: markers<RunRecord>(comments, RUN_MARKER, false).at(-1) ?? null,
      // A spec PR can carry several runs (first run + re-reviews after factory updates): sum them.
      allRecords: markers<RunRecord>(comments, RUN_MARKER, false),
      everLabeled: (name: string) => timeline.some((e) => e.event === 'labeled' && e.label?.name === name),
    };
  };

  // Every implement gate is listed (0 included), in pipeline order, so the portal shows which gates run.
  const gateFailures: Record<string, number> = Object.fromEntries(IMPLEMENT_GATES.map((g) => [g, 0]));
  const sites = [];
  for (const pr of implPrs) {
    const site = siteOf(pr.headRefName);
    if (!site) continue;
    const d = await detail(pr);
    const spec = specPrs.find((s) => siteOf(s.headRefName) === site && s.mergedAt);
    const specDetail = spec ? await detail(spec) : null;
    const specSum = (k: 'costUsd' | 'durationMs' | 'wallMs') =>
      (specDetail?.allRecords ?? []).reduce((n, r) => n + (r.totals?.[k] ?? 0), 0);
    const escalated = d.everLabeled('needs-human');
    // Counted per CI run (not per PR): each failed run adds one to the gate that stopped it.
    for (const g of d.gates)
      if (!g.passed && g.firstFailure) gateFailures[g.firstFailure] = (gateFailures[g.firstFailure] ?? 0) + 1;
    const loop = untilFirstPass(d.gates);
    const firstPass = loop.length ? loop[0].passed : null;
    const passedEventually = loop.some((g) => g.passed);
    const costUsd = (d.record?.totals?.costUsd ?? 0) + specSum('costUsd');
    sites.push({
      id: site,
      archetype: d.record?.archetype ?? null,
      title: pr.title.replace(/^impl\([^)]*\):\s*/, ''),
      url: `https://${pagesDomain(site)}/`,
      specPr: spec?.url ?? null,
      implPr: pr.url,
      merged: !!pr.mergedAt,
      ciAttempts: loop.length,
      // The gate that stopped each failed CI run of the factory's own loop, in order (the portal's detail view).
      failedGates: (escalated ? d.gates : loop).filter((g) => !g.passed).map((g) => g.firstFailure ?? 'unknown'),
      firstPass,
      // Repairs the implementation AI made: CI runs after the first, up to the first pass.
      // An escalated PR that a human later fixed counts only the AI's runs (its last pass was the human's).
      repairs: Math.max(0, (escalated ? d.gates.filter((g) => !g.passed).length : loop.length) - 1),
      // Passed on its own: a PR a human had to fix is not an auto-repair, even if it went green after.
      autoRepaired: firstPass === false && passedEventually && !escalated,
      escalated,
      aiVeto: specDetail?.everLabeled('ai-changes-requested') ?? false,
      costUsd: Math.round(costUsd * 100) / 100,
      aiMinutes: Math.round((((d.record?.totals?.durationMs ?? 0) + specSum('durationMs')) / 60000) * 10) / 10,
      // Generation time excludes the human approval wait: spec run + build run, end to end.
      wallMinutes: Math.round((((d.record?.totals?.wallMs ?? 0) + specSum('wallMs')) / 60000) * 10) / 10,
      approvalHours: spec?.mergedAt
        ? Math.round(((Date.parse(spec.mergedAt) - Date.parse(spec.createdAt)) / 3_600_000) * 10) / 10
        : null,
      localTypeChecks: d.record?.localTypeChecks ?? null,
      tokens: d.record?.totals
        ? d.record.totals.input + d.record.totals.cacheRead + d.record.totals.cacheWrite + d.record.totals.output
        : null,
    });
  }

  const chaos = [];
  for (const pr of chaosPrs) {
    const d = await detail(pr);
    const r = d.record;
    if (!r?.chaos) continue;
    const caughtBy = d.gates[0]?.firstFailure ?? null;
    const repairs = Math.max(0, untilFirstPass(d.gates).length - 1);
    const asExpected =
      r.chaos.expectedOutcome === 'repaired'
        ? r.outcome === 'chaos-repaired' && caughtBy === r.chaos.expectedGate
        : r.outcome === 'chaos-escalated' &&
          caughtBy === r.chaos.expectedGate &&
          (r.chaos.expectedOutcome === 'escalated-immediately' ? repairs === 0 : repairs > 1);
    chaos.push({
      site: r.site,
      scenario: r.scenario,
      expectedGate: r.chaos.expectedGate,
      caughtBy,
      expectedOutcome: r.chaos.expectedOutcome,
      outcome: r.outcome,
      repairs,
      asExpected,
      pr: pr.url,
    });
  }

  const finished = sites.filter((s) => s.ciAttempts > 0);
  const firstFailed = finished.filter((s) => s.firstPass === false);
  const totals = {
    sites: finished.length,
    ciFirstPassRate: pct(finished.filter((s) => s.firstPass).length, finished.length),
    autoRepairRate: pct(firstFailed.filter((s) => s.autoRepaired).length, firstFailed.length),
    escalationRate: pct(finished.filter((s) => s.escalated).length, finished.length),
    aiVetoes: sites.filter((s) => s.aiVeto).length,
    avgCostUsd: avg(finished.map((s) => s.costUsd)),
    avgWallMinutes: avg(finished.map((s) => s.wallMinutes)),
    avgAiMinutes: avg(finished.map((s) => s.aiMinutes)),
    avgLocalTypeChecks: avg(finished.map((s) => s.localTypeChecks ?? 0)),
    chaosAsExpected: `${chaos.filter((c) => c.asExpected).length}/${chaos.length}`,
  };
  const metrics = { generatedAt: new Date().toISOString(), repo: slug, totals, gateFailures, sites, chaos };
  await writeFileEnsured(
    path.join(repoRoot, 'dashboard', 'src', 'data', 'metrics.json'),
    JSON.stringify(metrics, null, 2) + '\n',
  );
  await updateReadme(metrics);
  console.log(JSON.stringify(totals, null, 2));
}

const fmt = (v: number | null, unit = '') => (v === null ? '—' : `${Math.round(v * 10) / 10}${unit}`);

async function updateReadme(m: { totals: Record<string, unknown>; generatedAt: string }) {
  const file = path.join(repoRoot, 'README.md');
  const readme = await readFile(file, 'utf8');
  const t = m.totals as Record<string, number | null | string>;
  const table = [
    '| Sites built | CI first-pass rate | Auto-repair rate | Escalation rate | Avg API-equivalent cost / site | Avg time / site (excl. human approval) | Chaos scenarios as expected |',
    '|---|---|---|---|---|---|---|',
    `| ${t.sites} | ${fmt(t.ciFirstPassRate as number | null, '%')} | ${fmt(t.autoRepairRate as number | null, '%')} | ${fmt(t.escalationRate as number | null, '%')} | ${t.avgCostUsd === null ? '—' : `$${(t.avgCostUsd as number).toFixed(2)}`} | ${fmt(t.avgWallMinutes as number | null, ' min')} | ${t.chaosAsExpected} |`,
    '',
    `<sub>Auto-generated by \`npm run factory -- metrics\` from GitHub PR history on ${m.generatedAt.slice(0, 10)}. Pass/fail comes from CI bot comments and label events, not from the factory's own logs.</sub>`,
  ].join('\n');
  const next = readme.replace(
    /<!-- metrics:start -->[\s\S]*<!-- metrics:end -->/,
    `<!-- metrics:start -->\n${table}\n<!-- metrics:end -->`,
  );
  if (next !== readme) await writeFile(file, next);
}
