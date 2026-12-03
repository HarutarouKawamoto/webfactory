import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { git, run } from '../exec.js';
import type { GateReport } from '../gates/types.js';

/** Thin wrappers over the gh CLI. All GitHub writes the factory makes go through here. */

async function gh(args: string, input?: string): Promise<string> {
  const cmd = input === undefined ? `gh ${args}` : `gh ${args} --body-file -`;
  const r = input === undefined ? await run(cmd, { quiet: true }) : await runWithStdin(cmd, input);
  if (r.code !== 0) throw new Error(`gh ${args.split(' ')[0]} failed:\n${r.output}`);
  return r.output.trim();
}

async function runWithStdin(cmd: string, input: string) {
  const { spawn } = await import('node:child_process');
  return new Promise<{ code: number; output: string }>((resolve) => {
    const child = spawn(cmd, { shell: true });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('close', (code) => resolve({ code: code ?? 1, output }));
    child.stdin.end(input);
  });
}

const q = (s: string) => `"${s.replace(/"/g, '\\"')}"`;

export async function repoSlug(): Promise<string> {
  return gh('repo view --json nameWithOwner -q .nameWithOwner');
}

export async function createPr(opts: {
  head: string;
  base: string;
  title: string;
  body: string;
  draft?: boolean;
  labels?: string[];
}) {
  const labels = (opts.labels ?? []).map((l) => `--label ${q(l)}`).join(' ');
  const url = await gh(
    `pr create --head ${q(opts.head)} --base ${q(opts.base)} --title ${q(opts.title)} ${opts.draft ? '--draft' : ''} ${labels}`,
    opts.body,
  );
  return Number(/\/pull\/(\d+)/.exec(url)?.[1]);
}

export const comment = (pr: number, body: string) => gh(`pr comment ${pr}`, body);
export const addLabels = (pr: number, labels: string[]) =>
  gh(`pr edit ${pr} ${labels.map((l) => `--add-label ${q(l)}`).join(' ')}`);
export const removeLabel = (pr: number, label: string) =>
  run(`gh pr edit ${pr} --remove-label ${q(label)}`, { quiet: true }); // absent label is fine
export const editBody = (pr: number, body: string) => gh(`pr edit ${pr}`, body);
export const viewBody = (pr: number) => gh(`pr view ${pr} --json body -q .body`);
/** The open PR whose head is `branch`, or null. */
export async function openPrFor(branch: string): Promise<number | null> {
  const out = await gh(`pr list --head ${q(branch)} --state open --json number -q ".[0].number"`);
  return out ? Number(out) : null;
}
export const markReady = (pr: number) => gh(`pr ready ${pr}`);
export const enableAutoMerge = (pr: number) => gh(`pr merge ${pr} --auto --squash --delete-branch`);
export const mergeNow = (pr: number) => gh(`pr merge ${pr} --squash --delete-branch`);
export const closePr = (pr: number, why: string) => gh(`pr close ${pr} --comment ${q(why)}`);

export async function ensureLabels(labels: Record<string, string>) {
  for (const [name, color] of Object.entries(labels))
    await run(`gh label create ${q(name)} --color ${color} --force`, { quiet: true });
}

/**
 * Commit status used as the AI reviewer's veto on spec PRs. Branch protection requires it,
 * so "request changes" blocks the merge; "success" only means "no objection" — a human still merges.
 */
export async function setStatus(
  sha: string,
  state: 'success' | 'failure' | 'pending',
  context: string,
  description: string,
) {
  const slug = await repoSlug();
  await gh(
    `api repos/${slug}/statuses/${sha} -f state=${state} -f context=${q(context)} -f description=${q(description.slice(0, 139))}`,
  );
}

interface RunInfo {
  databaseId: number;
  headSha: string;
  status: string;
  conclusion: string;
  workflowName: string;
}

/** Wait for the gates workflow on `sha` to finish, then fetch its gate report artifact. */
export async function waitForGateReport(
  branch: string,
  sha: string,
  opts: { timeoutMs?: number; onWait?: (s: string) => void } = {},
) {
  const deadline = Date.now() + (opts.timeoutMs ?? 30 * 60_000);
  let runInfo: RunInfo | undefined;
  while (Date.now() < deadline) {
    const list = JSON.parse(
      await gh(
        `run list --branch ${q(branch)} --workflow gates.yml --json databaseId,headSha,status,conclusion,workflowName -L 20`,
      ),
    ) as RunInfo[];
    runInfo = list.find((r) => r.headSha === sha);
    if (runInfo?.status === 'completed') break;
    opts.onWait?.(runInfo ? `CI ${runInfo.status}…` : 'waiting for CI to start…');
    await new Promise((r) => setTimeout(r, 20_000));
  }
  if (!runInfo || runInfo.status !== 'completed') throw new Error(`CI did not finish for ${sha} in time`);
  const dir = await mkdtemp(path.join(os.tmpdir(), 'wf-report-'));
  try {
    await gh(`run download ${runInfo.databaseId} -n gate-report -D ${q(dir)}`);
    const files = await import('node:fs/promises').then((fs) => fs.readdir(dir));
    const file = files.find((f) => f.endsWith('-gates.json'));
    if (!file) throw new Error('gate-report artifact has no report');
    const report = JSON.parse(await readFile(path.join(dir, file), 'utf8')) as GateReport;
    return { report, runId: runInfo.databaseId, conclusion: runInfo.conclusion };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

export async function pushBranch(branch: string) {
  await git(`push -u origin ${branch}`);
}

export async function headSha() {
  return git('rev-parse HEAD');
}
