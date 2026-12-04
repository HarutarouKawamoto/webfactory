import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { writeFileEnsured, readJson } from '../io.js';
import { p } from '../paths.js';
import type { GateName } from '../gates/types.js';
import { sumRuns, type AgentRun } from './agent.js';

export interface Attempt {
  n: number;
  sha: string;
  passed: boolean;
  firstFailure: GateName | null;
  ciRunId: number | null;
  ciMs: number;
}

export type Outcome =
  | 'spec-pr-opened'
  | 'spec-merged'
  | 'spec-blocked-by-ai'
  | 'auto-merge-enabled'
  | 'awaiting-human-merge'
  | 'escalated'
  | 'chaos-repaired'
  | 'chaos-escalated'
  | 'chaos-invalid';

/** One run of the line. Posted to the PR as a comment (the durable copy) and kept in .factory/runs. */
export interface RunRecord {
  version: 1;
  site: string;
  archetype: string;
  kind: 'spec' | 'implement' | 'chaos' | 'fix';
  scenario?: string;
  startedAt: string;
  finishedAt?: string;
  outcome?: Outcome;
  pr?: number;
  branch: string;
  stages: Omit<AgentRun, 'text' | 'structured'>[];
  attempts: Attempt[];
  localTypeChecks: number;
  /** Spec runs only: revision rounds the spec AI made after an AI-review veto. */
  specRevisions?: number;
  chaos?: { expectedGate: GateName; expectedOutcome: string; precheckGate: GateName | null };
  totals?: ReturnType<typeof sumRuns> & { wallMs: number };
}

export interface LineState {
  record: RunRecord;
  phase: 'spec' | 'implement' | 'done';
  lastReport?: unknown;
  implementSession?: string;
  /** Fix runs only: the red regen PR this fix continues, and the report it failed with. */
  fix?: { regenPr: number; regenReport: unknown };
}

export const auditFile = (record: RunRecord) =>
  path.join(
    p.runs,
    `${record.site}-${record.kind}${record.scenario ? `-${record.scenario}` : ''}-${record.startedAt.replace(/[:.]/g, '')}`,
    'audit.jsonl',
  );

export async function saveState(state: LineState) {
  await writeFileEnsured(p.state(state.record.site), JSON.stringify(state, null, 2));
}
export const loadState = (site: string) => readJson<LineState | null>(p.state(site), null);

export function stripRun(r: AgentRun): Omit<AgentRun, 'text' | 'structured'> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { text, structured, ...rest } = r;
  return rest;
}

/** How many times the implementation stage ran the type check locally (from the hook audit log). */
export async function countLocalTypeChecks(file: string): Promise<number> {
  if (!existsSync(file)) return 0;
  const lines = (await readFile(file, 'utf8')).split('\n').filter(Boolean);
  return lines
    .map((l) => JSON.parse(l))
    .filter((e) => e.stage === 'implement' && /astro check/.test(String(e.target ?? ''))).length;
}

export async function finish(record: RunRecord, outcome: Outcome) {
  record.outcome = outcome;
  record.finishedAt = new Date().toISOString();
  record.localTypeChecks = await countLocalTypeChecks(auditFile(record));
  record.totals = {
    ...sumRuns(record.stages as AgentRun[]),
    wallMs: Date.parse(record.finishedAt) - Date.parse(record.startedAt),
  };
  await writeFileEnsured(path.join(path.dirname(auditFile(record)), 'run.json'), JSON.stringify(record, null, 2));
  return record;
}

/** The machine-readable block metrics/collect.ts looks for in PR comments. */
export const RUN_MARKER = 'webfactory:run';
export function runComment(record: RunRecord): string {
  const t = record.totals;
  const lines = [
    `### 🏭 Factory run: \`${record.kind}\`${record.scenario ? ` / chaos \`${record.scenario}\`` : ''} → **${record.outcome}**`,
    '',
    t
      ? `AI time ${(t.durationMs / 60000).toFixed(1)} min · wall ${(t.wallMs / 60000).toFixed(1)} min · ${(t.input + t.cacheRead + t.cacheWrite).toLocaleString()} in / ${t.output.toLocaleString()} out tokens · **API-equivalent cost $${t.costUsd.toFixed(2)}** (subscription run; estimate)`
      : '',
    record.attempts.length
      ? `CI attempts: ${record.attempts.map((a) => (a.passed ? '✅' : `❌ ${a.firstFailure}`)).join(' → ')}`
      : '',
    record.kind === 'spec'
      ? `Spec revisions after an AI-review veto: ${record.specRevisions ?? 0}`
      : `Local type checks by the implementation stage: ${record.localTypeChecks}`,
    '',
    `<!-- ${RUN_MARKER} ${JSON.stringify(record)} -->`,
  ];
  return lines.filter((l, i) => l !== '' || i === 1).join('\n');
}
