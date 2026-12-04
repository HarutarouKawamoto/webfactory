import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { git, run } from '../exec.js';
import { generate } from '../generator/index.js';
import { dashboardProject, pagesDomain } from '../generator/scaffold.js';
import { renderTestCaseTable } from '../generator/tests.js';
import { runGates } from '../gates/index.js';
import type { GateReport } from '../gates/types.js';
import { loadBrief, loadSpec, ValidationError } from '../io.js';
import { p } from '../paths.js';
import type { Brief } from '../schema/brief.js';
import type { Spec } from '../schema/spec.js';
import { PausedError, runAgent, type AgentRun, type AiStage } from './agent.js';
import { carryOver, findingsMarker, parseFindingsMarker, type Finding } from './findings.js';
import * as gh from './github.js';
import * as prompts from './prompts.js';
import {
  auditFile,
  finish,
  loadState,
  runComment,
  saveState,
  stripRun,
  type Attempt,
  type LineState,
  type RunRecord,
} from './records.js';

const log = (s: string) => console.log(`[factory] ${s}`);
/** サイトを作り始めるときに、人が進み具合を見る場所（ダッシュボード）と公開先を必ず示す。 */
export const siteLinks = (site: string) => ({
  dashboard: `https://${dashboardProject}.pages.dev/#site-${site}`,
  site: `https://${pagesDomain(site)}/`,
});
const announce = (site: string) => {
  const l = siteLinks(site);
  log(`dashboard: ${l.dashboard}`);
  log(`site (after the implementation merges): ${l.site}`);
};
const linksLine = (site: string) => {
  const l = siteLinks(site);
  return `📊 [Dashboard](${l.dashboard}) · 🌐 [Site](${l.site}) (live after the implementation PR merges)`;
};

const MAX_REPAIRS = async () => JSON.parse(await readFile(p.thresholds, 'utf8')).repair.maxRepairs as number;

export const LABELS = {
  'factory:spec': '1d76db',
  'factory:impl': '0e8a16',
  'factory:chaos': 'b60205',
  'factory:regen': '5319e7',
  'factory:fix': 'c5def5',
  'needs-human': 'd93f0b',
  'ai-changes-requested': 'fbca04',
};

/**
 * 作業ツリーがきれいであることを確かめる。`allow` に挙げたパスだけは、未コミットの変更や
 * 新規ファイルのままでもよい（例：人が書いたばかりのブリーフ。spec PR に入れて人が承認する）。
 */
async function ensureCleanTree(allow: string[] = []) {
  const status = (await git('status --porcelain'))
    .split('\n')
    // 行頭の状態記号（"??"、"M" など）を外してパスだけを比べる。git の出力は前後が trim されることがある。
    .filter((l) => l.trim() && !allow.includes(l.trim().replace(/^\S+\s+/, '')))
    .join('\n');
  if (status) throw new Error(`working tree is not clean — commit or stash first:\n${status}`);
}

async function startBranch(branch: string, from = 'origin/main') {
  await git('fetch origin');
  await git(`checkout -B ${branch} ${from}`);
}

async function commitAll(message: string, trailers: Record<string, string>) {
  await git('add -A');
  const t = Object.entries(trailers)
    .map(([k, v]) => `-m "${k}: ${v}"`)
    .join(' ');
  const r = await run(`git commit -m "${message.replace(/"/g, '\\"')}" ${t}`, { quiet: true });
  if (r.code !== 0 && !/nothing to commit/.test(r.output)) throw new Error(r.output);
  return r.code === 0;
}

async function stage(
  state: LineState,
  s: AiStage,
  prompt: string,
  extra: Partial<Parameters<typeof runAgent>[0]> = {},
): Promise<AgentRun> {
  log(`stage ${s} …`);
  const r = await runAgent({
    stage: s,
    site: state.record.site,
    prompt,
    auditFile: auditFile(state.record),
    onProgress: (l) => log(l),
    ...extra,
  });
  state.record.stages.push(stripRun(r));
  await saveState(state);
  log(
    `stage ${s} done: ${r.turns} turns, ${(r.durationMs / 1000).toFixed(0)}s, ~$${r.costUsd.toFixed(2)} API-equivalent`,
  );
  if (!r.ok) throw new Error(`stage ${s} failed: ${r.error}`);
  return r;
}

function newRecord(
  site: string,
  archetype: string,
  kind: RunRecord['kind'],
  branch: string,
  scenario?: string,
): RunRecord {
  return {
    version: 1,
    site,
    archetype,
    kind,
    scenario,
    startedAt: new Date().toISOString(),
    branch,
    stages: [],
    attempts: [],
    localTypeChecks: 0,
  };
}

/* ───────────────────────────── spec line ───────────────────────────── */

/** One spec-AI turn plus up to two schema/traceability fix rounds in the same session. */
async function specStage(state: LineState, site: string, brief: Brief, prompt: string): Promise<Spec> {
  let r = await stage(state, 'spec', prompt);
  for (let fix = 0; ; fix++) {
    try {
      return await loadSpec(site, brief);
    } catch (err) {
      if (!(err instanceof ValidationError) || fix >= 2) throw err;
      log(`spec failed validation (${err.problems.length} problem(s)) — sending back`);
      r = await stage(state, 'spec', prompts.specFixPrompt(err.problems), { resume: r.sessionId ?? undefined });
    }
  }
}

/** Local spec gates; one fix round for the test AI if its extra tests fail `static`. Throws on failure. */
async function localSpecGates(state: LineState, site: string) {
  let gates = await runGates(
    { site, kind: 'spec', base: null },
    { onGate: (g) => log(`gate ${g.name}: ${g.status} — ${g.summary}`) },
  );
  if (!gates.passed && gates.firstFailure === 'static') {
    const failed = gates.gates.find((g) => g.name === 'static');
    log('extra tests failed lint/types — one fix round for the test stage');
    await stage(state, 'test', `Your extra tests failed the static gate. Fix them:\n${failed?.details}`);
    gates = await runGates({ site, kind: 'spec', base: null });
  }
  if (!gates.passed)
    throw new Error(
      `spec gates failed at ${gates.firstFailure}: ${gates.gates.find((g) => g.status === 'fail')?.details}`,
    );
}

/**
 * Commit, then the AI review (a veto, never an approval). On a veto the spec AI gets the blocking
 * findings, up to `specReview.maxRevisions` times; each revision is regenerated, re-gated,
 * committed and reviewed again. The reviewer always reads a clean, committed tree.
 * Blocking findings are sticky: each review must answer the previous ones (findings.ts).
 */
async function reviewWithRevisions(
  state: LineState,
  site: string,
  brief: Brief,
  firstCommit: string,
  carriedIn: Finding[] = [],
): Promise<{ review: prompts.Review; spec: Spec }> {
  const max: number = JSON.parse(await readFile(p.thresholds, 'utf8')).specReview?.maxRevisions ?? 0;
  await commitAll(firstCommit, { 'Factory-Stage': 'spec' });
  let carried = carriedIn;
  for (let round = 0; ; round++) {
    if (carried.length) log(`review must answer ${carried.length} earlier blocking finding(s)`);
    const raw = (
      await stage(state, 'spec-review', await prompts.reviewPrompt(site, carried), {
        outputSchema: prompts.reviewSchema as unknown as Record<string, unknown>,
      })
    ).structured as prompts.Review;
    const review = carryOver(raw, carried);
    if (review !== raw) log('earlier blocking finding(s) still unresolved — the veto stands');
    carried = review.findings.filter((f) => f.severity === 'blocking');
    if (review.verdict !== 'request_changes' || round >= max) return { review, spec: await loadSpec(site, brief) };

    log(`AI review vetoed — revision ${round + 1}/${max}: the spec AI gets the blocking findings`);
    state.record.specRevisions = round + 1;
    await generate(await specStage(state, site, brief, prompts.specRevisePrompt(site, review)));
    // The extra tests were written against the old spec: the test AI re-reads the revised one.
    await stage(state, 'test', await prompts.testRevisePrompt(site, review));
    await localSpecGates(state, site);
    await commitAll(`spec(${site}): revise after AI review (round ${round + 1})`, { 'Factory-Stage': 'spec' });
  }
}

/** brief → spec AI → generator → test AI → local spec gates → AI review (veto) → spec PR for a human. */
export async function newSite(site: string, { autoApprove = false } = {}) {
  const brief = await loadBrief(site); // gate 0
  announce(site);
  // 新しいブリーフはまだ main に無いことが多い。spec ブランチへそのまま持ち込み、spec PR で人が承認する。
  await ensureCleanTree([`briefs/${site}.yaml`]);
  const branch = `factory/${site}/spec`;
  await startBranch(branch);
  const state: LineState = { record: newRecord(site, brief.archetype, 'spec', branch), phase: 'spec' };
  await saveState(state);

  try {
    // 1. Spec AI, with up to two schema-fix rounds in the same session.
    const briefYaml = await readFile(p.brief(site), 'utf8');
    const draft = await specStage(state, site, brief, prompts.specPrompt(brief, briefYaml));

    // 2. The mold: config, headers, generated tests, src stubs. No AI.
    await generate(draft);

    // 3. Test AI writes extra black-box tests (no implementation exists yet).
    await stage(state, 'test', await prompts.testPrompt(site));

    // 4. Local spec gates (schema, tamper, types/lint, red check) before anyone reviews.
    await localSpecGates(state, site);

    // 5. AI review: a veto, never an approval. A veto goes back to the spec AI (bounded rounds).
    const { review, spec } = await reviewWithRevisions(state, site, brief, `spec(${site}): ${brief.title}`);

    // 6. Spec PR.
    await gh.ensureLabels(LABELS);
    await gh.pushBranch(branch);
    const sha = await gh.headSha();
    const body = specPrBody(site, brief.title, briefYaml, renderTestCaseTable(spec), review);
    const pr = await gh.createPr({
      head: branch,
      base: 'main',
      title: `spec(${site}): ${brief.title}`,
      body,
      labels: ['factory:spec'],
    });
    state.record.pr = pr;
    const vetoed = review.verdict === 'request_changes';
    await gh.setStatus(
      sha,
      vetoed ? 'failure' : 'success',
      'factory/ai-spec-review',
      vetoed ? 'AI reviewer requested changes' : 'AI reviewer: no objection (a human must still merge)',
    );
    if (vetoed) await gh.addLabels(pr, ['ai-changes-requested']);

    let outcome: RunRecord['outcome'] = vetoed ? 'spec-blocked-by-ai' : 'spec-pr-opened';
    if (autoApprove && !vetoed) {
      log('--auto-approve: the operator pre-approved this batch; merging the spec PR');
      await gh.mergeNow(pr);
      outcome = 'spec-merged';
    }
    await finish(state.record, outcome!);
    await gh.comment(pr, runComment(state.record));
    state.phase = 'implement';
    await saveState(state);
    log(
      vetoed
        ? stillVetoed(pr, site, state.record.specRevisions ?? 0)
        : outcome === 'spec-merged'
          ? `PR #${pr} merged. Next: npm run factory -- build ${site}`
          : `PR #${pr} is ready for YOUR approval. Review the example table, merge it, then: npm run factory -- build ${site}`,
    );
  } catch (err) {
    if (err instanceof PausedError) return pause(state, err);
    throw err;
  } finally {
    await git('checkout main').catch(() => undefined);
  }
}

/** What a human does when the reviewer still objects after the bounded revision rounds. */
const stillVetoed = (pr: number, site: string, rounds: number) =>
  `PR #${pr}: the AI reviewer still objects after ${rounds} revision round(s) — merge is blocked. ` +
  `Read the findings in the PR body. If a finding asks for a check the spec cannot express, fix the factory; ` +
  `if the brief is ambiguous, fix the brief. Then re-run: npm run factory -- review ${site}`;

function specPrBody(site: string, title: string, briefYaml: string, table: string, review: prompts.Review) {
  return [
    `## ${title}`,
    '',
    linksLine(site),
    '',
    '**What you are approving:** the examples below become the tests, mechanically. If an example is wrong, the site will be wrong *and* green.',
    '',
    table,
    '',
    `### AI pre-review: ${review.verdict === 'no_objection' ? '✅ no objection' : '⛔ changes requested (merge blocked)'}`,
    '',
    review.summary,
    '',
    ...review.findings.map((f) => `- **${f.severity}**${f.acceptanceId ? ` (${f.acceptanceId})` : ''}: ${f.message}`),
    '',
    findingsMarker(review),
    '',
    '<details><summary>Brief</summary>',
    '',
    '```yaml',
    briefYaml.trim(),
    '```',
    '',
    '</details>',
  ].join('\n');
}

/**
 * Re-review an open spec PR after the FACTORY changed (e.g. the generator now emits stricter
 * tests or the spec can express a new kind of check). Merge main into the spec branch, regenerate
 * the factory-owned tests, re-run the local spec gates and the AI review — a veto again gets the
 * bounded revision rounds — then update the PR's body, veto status and label.
 */
export async function reviewSite(site: string) {
  await ensureCleanTree();
  const branch = `factory/${site}/spec`;
  const pr = await gh.openPrFor(branch);
  if (!pr) throw new Error(`no open spec PR for ${site} (branch ${branch})`);
  await git('fetch origin');
  await git(`checkout -B ${branch} origin/${branch}`);
  await git('merge --no-edit origin/main');

  const brief = await loadBrief(site);
  const briefYaml = await readFile(p.brief(site), 'utf8');
  const state: LineState = { record: { ...newRecord(site, brief.archetype, 'spec', branch), pr }, phase: 'spec' };
  await saveState(state);
  try {
    await generate(await loadSpec(site, brief));
    await localSpecGates(state, site);
    const { review, spec } = await reviewWithRevisions(
      state,
      site,
      brief,
      `spec(${site}): regenerate tests with the current factory`,
      parseFindingsMarker(await gh.viewBody(pr)),
    );
    await gh.pushBranch(branch);
    const sha = await gh.headSha();
    const vetoed = review.verdict === 'request_changes';
    await gh.editBody(pr, specPrBody(site, brief.title, briefYaml, renderTestCaseTable(spec), review));
    await gh.setStatus(
      sha,
      vetoed ? 'failure' : 'success',
      'factory/ai-spec-review',
      vetoed ? 'AI reviewer requested changes' : 'AI reviewer: no objection (a human must still merge)',
    );
    if (vetoed) await gh.addLabels(pr, ['ai-changes-requested']);
    else await gh.removeLabel(pr, 'ai-changes-requested');

    await finish(state.record, vetoed ? 'spec-blocked-by-ai' : 'spec-pr-opened');
    await gh.comment(
      pr,
      `🔁 **Re-reviewed after a factory update** (tests regenerated).\n\n${runComment(state.record)}`,
    );
    state.phase = 'implement';
    await saveState(state);
    log(
      vetoed
        ? stillVetoed(pr, site, state.record.specRevisions ?? 0)
        : `PR #${pr}: no objection now. Review the example table, merge it, then: npm run factory -- build ${site}`,
    );
  } catch (err) {
    if (err instanceof PausedError) return pause(state, err);
    throw err;
  } finally {
    await git('checkout main').catch(() => undefined);
  }
}

/**
 * After an escalation where the implementer could not pass an extra test: the test AI decides
 * whether its test is wrong and fixes it in a SPEC PR — tests are intent, so a human merges it.
 * The escalated implementation PR is left untouched; `factory build <id>` continues it afterwards.
 */
export async function retestSite(site: string) {
  await ensureCleanTree();
  const implBranch = `factory/${site}/impl`;
  const implPr = await gh.openPrFor(implBranch);
  if (!implPr) throw new Error(`no open implementation PR for ${site} (branch ${implBranch})`);
  await git('fetch origin');
  const { report } = await gh.waitForGateReport(implBranch, await git(`rev-parse origin/${implBranch}`));
  const failed = report.gates.find((g) => g.status === 'fail');
  if (!failed) throw new Error(`PR #${implPr}'s last CI run passed — there is no failing test to look at`);

  const brief = await loadBrief(site);
  const branch = `factory/${site}/spec`;
  await startBranch(branch);
  const state: LineState = { record: newRecord(site, brief.archetype, 'spec', branch), phase: 'spec' };
  await saveState(state);
  try {
    const fix = await stage(
      state,
      'test',
      await prompts.testFixPrompt(site, implPr, failed.name, failed.details ?? failed.summary),
    );
    const diff = await git(`diff -- sites/${site}/tests/extra`);
    if (!diff) {
      log(`the test AI found no wrong extra test — PR #${implPr} needs a spec fix or a human. It said:`);
      log(fix.text.trim());
      state.phase = 'done';
      await saveState(state);
      return;
    }
    await localSpecGates(state, site);
    await commitAll(`spec(${site}): fix an extra test the implementation could not pass (PR #${implPr})`, {
      'Factory-Stage': 'test',
    });
    const focus = [
      `This PR changes ONLY extra tests: PR #${implPr} was escalated because an extra test could not pass.`,
      'Judge the diff below: the fixed test must check the same behaviour (no weakening) and be passable by a',
      'correct site. Anything else in the spec was approved before; do not re-open it.',
      '```diff',
      diff,
      '```',
    ].join('\n');
    const review = (
      await stage(state, 'spec-review', await prompts.reviewPrompt(site, [], focus), {
        outputSchema: prompts.reviewSchema as unknown as Record<string, unknown>,
      })
    ).structured as prompts.Review;

    await gh.ensureLabels(LABELS);
    await gh.pushBranch(branch);
    const sha = await gh.headSha();
    const pr = await gh.createPr({
      head: branch,
      base: 'main',
      title: `spec(${site}): fix an extra test (unblocks #${implPr})`,
      body: testFixPrBody(implPr, failed.name, fix.text, diff, review),
      labels: ['factory:spec'],
    });
    state.record.pr = pr;
    const vetoed = review.verdict === 'request_changes';
    await gh.setStatus(
      sha,
      vetoed ? 'failure' : 'success',
      'factory/ai-spec-review',
      vetoed ? 'AI reviewer requested changes' : 'AI reviewer: no objection (a human must still merge)',
    );
    if (vetoed) await gh.addLabels(pr, ['ai-changes-requested']);
    await finish(state.record, vetoed ? 'spec-blocked-by-ai' : 'spec-pr-opened');
    await gh.comment(pr, runComment(state.record));
    await gh.comment(
      implPr,
      `🧪 The test AI proposes a fix for the failing extra test in #${pr}. Once a human merges it, \`npm run factory -- build ${site}\` continues this PR.`,
    );
    state.phase = 'done';
    await saveState(state);
    log(
      vetoed
        ? `PR #${pr}: the AI reviewer objects to the test fix — read its findings before merging anything.`
        : `PR #${pr} is ready for YOUR approval (test diff only). Merge it, then: npm run factory -- build ${site}`,
    );
  } catch (err) {
    if (err instanceof PausedError) return pause(state, err);
    throw err;
  } finally {
    await git('checkout -f main').catch(() => undefined);
  }
}

function testFixPrBody(implPr: number, gate: string, said: string, diff: string, review: prompts.Review) {
  return [
    `## Fix an extra test — unblocks #${implPr}`,
    '',
    `**Why:** implementation PR #${implPr} was escalated: the \`${gate}\` gate kept failing and the implementation AI judged it not fixable from \`src/\`. The test AI (which never sees the implementation) found the test itself wrong.`,
    '',
    '**What you are approving:** only the test change below. The approved examples are untouched.',
    '',
    '### What the test AI says',
    '',
    said.trim(),
    '',
    '### Diff',
    '',
    '```diff',
    diff,
    '```',
    '',
    `### AI pre-review: ${review.verdict === 'no_objection' ? '✅ no objection' : '⛔ changes requested (merge blocked)'}`,
    '',
    review.summary,
    '',
    ...review.findings.map((f) => `- **${f.severity}**${f.acceptanceId ? ` (${f.acceptanceId})` : ''}: ${f.message}`),
    '',
    findingsMarker(review),
  ].join('\n');
}

/**
 * After a generator change: rewrite a MERGED site's factory-owned files (config, headers,
 * generated tests) from its approved, unchanged spec. No intent changes, so no human approval —
 * instead the implementation gates must prove the live site passes the regenerated tests, and
 * the PR auto-merges like an implementation PR. A red result means the stricter tests caught
 * something: the PR is labelled for a human and left open. No AI is involved.
 */
export async function regenSite(site: string) {
  await ensureCleanTree();
  await git('fetch origin');
  await git('checkout main');
  await git('pull --ff-only origin main');
  if (!existsSync(p.spec(site))) throw new Error(`no approved spec for ${site} on main — nothing to regenerate`);
  const spec = await loadSpec(site);
  const branch = `factory/${site}/regen`;
  await startBranch(branch);
  try {
    await generate(spec);
    // src/ belongs to the implementation: drop any stub the generator re-created there.
    await git(`checkout -- sites/${site}/src`);
    await git(`clean -fdq -- sites/${site}/src`);
    if (!(await git('status --porcelain'))) {
      log(`${site}: generated files already match the current factory — nothing to do`);
      return;
    }
    await commitAll(`regen(${site}): regenerate factory-owned files with the current generator`, {
      'Factory-Stage': 'regen',
    });
    const files = (await git('diff --name-only HEAD~1 HEAD')).split('\n').filter(Boolean);
    await gh.ensureLabels(LABELS);
    await gh.pushBranch(branch);
    const sha = await gh.headSha();
    const pr = await gh.createPr({
      head: branch,
      base: 'main',
      title: `regen(${site}): regenerate tests with the current factory`,
      body: [
        `The generator changed; this rewrites \`${site}\`'s factory-owned files from its **unchanged, approved spec**.`,
        '',
        ...files.map((f) => `- \`${f}\``),
        '',
        'No intent changes, so no human approval: the implementation gates run on the live code and the PR',
        'auto-merges only if the site passes the regenerated tests.',
      ].join('\n'),
      labels: ['factory:regen'],
    });
    log(`opened PR #${pr} (${files.length} file(s))`);
    const { report } = await gh.waitForGateReport(branch, sha, { onWait: (s) => log(s) });
    if (report.passed) {
      await gh.enableAutoMerge(pr);
      log(`PR #${pr}: the site passes the regenerated tests — auto-merge enabled.`);
    } else {
      await gh.addLabels(pr, ['needs-human']);
      await gh.comment(
        pr,
        `🛑 The live site fails the regenerated tests at \`${report.firstFailure}\`. The stricter check found a real gap: fix the implementation (or the spec) before merging this.`,
      );
      log(`PR #${pr}: the live site fails the regenerated tests at ${report.firstFailure} — left for a human.`);
    }
  } finally {
    await git('checkout -f main').catch(() => undefined);
  }
}

/**
 * After a red regen: the implementation AI makes a small src fix ON TOP of the regen branch. The fix
 * PR carries both, so `generated` still proves the factory-owned files and `region` allows only them
 * and src/. The diff-budget gate caps the src change (a prompt only asks), and the PR never
 * auto-merges: a live site changes only after a human has looked at the diff and the screenshots.
 * The regen PR is closed as superseded once the fix PR is green.
 */
export async function fixSite(site: string) {
  const prior = await loadState(site);
  const resuming = prior?.phase === 'implement' && prior.record.kind === 'fix' && !!prior.fix;
  const branch = `factory/${site}/fix`;
  const regenBranch = `factory/${site}/regen`;
  const budget = JSON.parse(await readFile(p.thresholds, 'utf8')).fix as {
    maxFiles: number;
    maxChangedLines: number;
  };
  let state: LineState;
  if (resuming) {
    state = prior!;
    await git(`checkout ${branch}`);
  } else {
    await ensureCleanTree();
    const regenPr = await gh.openPrFor(regenBranch);
    if (!regenPr) throw new Error(`no open regen PR for ${site} — run \`npm run factory -- regen ${site}\` first`);
    const openFix = await gh.openPrFor(branch);
    if (openFix) throw new Error(`fix PR #${openFix} for ${site} is already open — merge or close it first`);
    await git('fetch origin');
    const { report } = await gh.waitForGateReport(regenBranch, await git(`rev-parse origin/${regenBranch}`));
    const failed = report.gates.find((g) => g.status === 'fail');
    if (!failed) throw new Error(`regen PR #${regenPr}'s last CI run passed — there is nothing to fix`);
    if (failed.repairable === false)
      throw new Error(
        `regen PR #${regenPr} failed at ${failed.name}, which a src/ change cannot fix — a human decides`,
      );
    await startBranch(branch, `origin/${regenBranch}`);
    const spec = await loadSpec(site);
    state = {
      record: newRecord(site, spec.archetype, 'fix', branch),
      phase: 'implement',
      fix: { regenPr, regenReport: report },
    };
    await saveState(state);
  }
  // 新しいラベル（factory:fix）は、まだリポジトリに無いことがある。PR を作る前に用意する。
  await gh.ensureLabels(LABELS);
  const { regenPr } = state.fix!;
  const regenReport = state.fix!.regenReport as GateReport;

  try {
    const result = await repairLoop(state, {
      base: 'main',
      firstPrompt: prompts.fixPrompt(site, regenPr, regenReport, budget),
      repairNote: prompts.fixBudgetNote(site, budget),
      draftTitle: `fix(${site}): pass the stricter \`${regenReport.firstFailure}\` gate (continues regen #${regenPr})`,
      labels: ['factory:fix'],
      draftBody: [
        `Regen PR #${regenPr} failed at \`${regenReport.firstFailure}\` on the live code of \`${site}\`.`,
        "This PR carries that regen's factory-generated files plus a small `src/` fix by the implementation AI.",
        '',
        `The **diff-budget** gate caps the src change (existing files only, at most ${budget.maxFiles} file(s) and ${budget.maxChangedLines} changed lines).`,
        '**It never auto-merges:** a human merges it after reading the diff and the screenshots.',
      ].join('\n'),
    });
    const pr = state.record.pr!;
    if (result.passed) {
      await gh.markReady(pr);
      await gh.addLabels(pr, ['needs-human']);
      await gh.comment(
        pr,
        [
          '## 👀 Ready for a human — every gate is green, the src change is within budget',
          '',
          `This changes a **live** site, so it does not auto-merge. Check the \`src/\` diff (Files changed) and the screenshots, then merge.`,
          `It supersedes regen PR #${regenPr}, which is now closed.`,
        ].join('\n'),
      );
      await gh.closePr(
        regenPr,
        `Superseded by #${pr}: the same regenerated files plus the src fix the stricter gates asked for.`,
      );
      await finish(state.record, 'awaiting-human-merge');
      log(`PR #${pr}: every gate is green and the src change is within budget — waiting for a human to merge.`);
    } else {
      await escalate(state, result.lastReport, result.reason, result.aiSaid);
    }
    await gh.comment(pr, runComment(state.record));
    state.phase = 'done';
    await saveState(state);
  } catch (err) {
    if (err instanceof PausedError) return pause(state, err);
    throw err;
  } finally {
    await git('checkout main').catch(() => undefined);
  }
}

/* ─────────────────────────── implementation line ─────────────────────────── */

export async function buildSite(site: string) {
  announce(site);
  const prior = await loadState(site);
  const resuming = prior?.phase === 'implement' && prior.record.kind === 'implement';
  if (!resuming) await ensureCleanTree();
  const branch = `factory/${site}/impl`;
  let continuing: number | null = null;
  if (!resuming) {
    await git('fetch origin');
    await git('checkout main');
    await git('pull --ff-only origin main');
    if (!existsSync(p.spec(site))) throw new Error(`no approved spec for ${site} on main — merge its spec PR first`);
    // An open (escalated) implementation PR is continued, not restarted: main may now carry a
    // fixed test or spec, and the code it was judged on is still the best starting point.
    continuing = await gh.openPrFor(branch);
    if (continuing) {
      await git(`checkout -B ${branch} origin/${branch}`);
      await git('merge --no-edit origin/main');
    } else {
      await startBranch(branch);
    }
  } else {
    await git(`checkout ${branch}`);
  }
  const spec = await loadSpec(site);
  const state: LineState = resuming
    ? prior!
    : { record: newRecord(site, spec.archetype, 'implement', branch), phase: 'implement' };
  if (continuing) state.record.pr = continuing;
  await saveState(state);

  try {
    let result: LoopResult | null = null;
    if (continuing) {
      log(`continuing PR #${continuing} with the current main merged in — CI judges the unchanged code first`);
      await gh.removeLabel(continuing, 'needs-human');
      const first = await ciAttempt(state, 0);
      if (first.passed) result = { passed: true, lastReport: first, reason: 'passed' };
    }
    result ??= await repairLoop(state, {
      base: 'main',
      firstPrompt: await prompts.implementPrompt(site, spec.archetype),
      draftTitle: `impl(${site}): ${spec.title}`,
      labels: ['factory:impl'],
    });
    if (result.passed) {
      await gh.markReady(state.record.pr!);
      await gh.enableAutoMerge(state.record.pr!);
      await finish(state.record, 'auto-merge-enabled');
      log(`PR #${state.record.pr}: every gate is green — auto-merge enabled, no human review needed.`);
    } else {
      await escalate(state, result.lastReport, result.reason, result.aiSaid);
    }
    await gh.comment(state.record.pr!, runComment(state.record));
    state.phase = 'done';
    await saveState(state);
  } catch (err) {
    if (err instanceof PausedError) return pause(state, err);
    throw err;
  } finally {
    await git('checkout main').catch(() => undefined);
  }
}

type LoopResult = { passed: boolean; lastReport: GateReport | null; reason: string; aiSaid?: string };

/**
 * The self-repair loop. Every attempt is a commit, a push and a CI run — so every failure is
 * recorded by GitHub, not self-reported. Non-repairable failures (tampering) stop at once, and so
 * does a repair round that changes nothing: the gates are deterministic, so the same code would
 * fail the same way — the implementer has judged the failure unfixable from src/.
 */
export async function repairLoop(
  state: LineState,
  opts: {
    base: string;
    firstPrompt: string;
    draftTitle: string;
    labels: string[];
    draftBody?: string;
    /** Appended to every repair prompt (e.g. a fix PR's hard diff budget). */
    repairNote?: string;
  },
): Promise<LoopResult> {
  const { site } = state.record;
  const max = await MAX_REPAIRS();
  let lastReport = (state.lastReport as GateReport | undefined) ?? null;

  while (true) {
    const n = state.record.attempts.length;
    if (n > max) return { passed: false, lastReport, reason: `still failing after ${max} repair attempts` };
    if (lastReport && lastReport.gates.some((g) => g.status === 'fail' && g.repairable === false)) {
      return {
        passed: false,
        lastReport,
        reason: `gate ${lastReport.firstFailure} failed — not repairable by the implementation stage`,
      };
    }

    const prompt =
      n === 0 && !lastReport
        ? opts.firstPrompt
        : [prompts.repairPrompt(site, n, max, lastReport!), opts.repairNote].filter(Boolean).join('\n\n');
    const r = await stage(state, 'implement', prompt, state.implementSession ? { resume: state.implementSession } : {});
    state.implementSession = r.sessionId ?? undefined;

    const committed = await commitAll(n === 0 ? `impl(${site}): first attempt` : `impl(${site}): repair ${n}`, {
      'Factory-Stage': 'implement',
      'Factory-Attempt': String(n),
    });
    if (!committed && lastReport) {
      return {
        passed: false,
        lastReport,
        reason: `repair ${n} changed nothing — the implementation stage judged the failure not fixable from src/`,
        aiSaid: r.text,
      };
    }
    if (!state.record.pr) {
      await gh.pushBranch(state.record.branch);
      state.record.pr = await gh.createPr({
        head: state.record.branch,
        base: opts.base,
        title: opts.draftTitle,
        body:
          opts.draftBody ??
          `Implementation of the approved spec for \`${site}\`. Opened by the factory as a draft; it turns ready and auto-merges only when every gate is green.\n\n${linksLine(site)}`,
        draft: true,
        labels: opts.labels,
      });
      log(`opened draft PR #${state.record.pr}`);
    }
    lastReport = await ciAttempt(state, n);
    if (lastReport.passed) return { passed: true, lastReport, reason: 'passed' };
  }
}

/** Push the branch, wait for the gates, record the attempt. Every verdict comes from CI. */
async function ciAttempt(state: LineState, n: number): Promise<GateReport> {
  await gh.pushBranch(state.record.branch);
  const sha = await gh.headSha();
  await saveState(state);
  const t0 = Date.now();
  const { report, runId } = await gh.waitForGateReport(state.record.branch, sha, { onWait: (s) => log(s) });
  const attempt: Attempt = {
    n,
    sha,
    passed: report.passed,
    firstFailure: report.firstFailure,
    ciRunId: runId,
    ciMs: Date.now() - t0,
  };
  state.record.attempts.push(attempt);
  state.lastReport = report;
  await saveState(state);
  log(`attempt ${n}: ${report.passed ? 'all gates green' : `failed at ${report.firstFailure}`}`);
  return report;
}

async function escalate(state: LineState, report: GateReport | null, reason: string, aiSaid?: string) {
  const pr = state.record.pr!;
  await gh.addLabels(pr, ['needs-human']);
  const failed = report?.gates.find((g) => g.status === 'fail');
  const lastWords = state.record.stages.filter((s) => s.stage === 'implement').length;
  await gh.comment(
    pr,
    [
      '## 🛑 Escalated to a human — the line stopped itself',
      '',
      `**Why:** ${reason}.`,
      '',
      '| Attempt | Commit | Result |',
      '|---|---|---|',
      ...state.record.attempts.map(
        (a) =>
          `| ${a.n === 0 ? 'first' : `repair ${a.n}`} | \`${a.sha.slice(0, 7)}\` | ${a.passed ? '✅' : `❌ \`${a.firstFailure}\``} |`,
      ),
      '',
      failed ? `**Last failure:** \`${failed.name}\` — ${failed.summary}` : '',
      '',
      aiSaid
        ? `<details open><summary>What the implementation AI said</summary>\n\n${aiSaid.trim()}\n\n</details>\n`
        : '',
      `The implementation stage ran ${lastWords} time(s). This PR stays a draft and will not auto-merge.`,
      'Options:',
      `- an **extra test** is wrong → \`npm run factory -- retest ${state.record.site}\`: the test AI fixes it in a spec PR you merge; then \`npm run factory -- build ${state.record.site}\` continues this PR.`,
      '- the **examples** are wrong or contradictory → fix the spec in a new spec PR.',
      '- otherwise take over this branch by hand.',
    ].join('\n'),
  );
  await finish(state.record, state.record.kind === 'chaos' ? 'chaos-escalated' : 'escalated');
  log(`PR #${pr} escalated: ${reason}`);
}

async function pause(state: LineState, err: PausedError) {
  await saveState(state);
  log(`⏸  paused — ${err.remedy}.`);
  log(`   (${err.message.split('\n')[0]})`);
  log(`   Nothing is lost. Then: npm run factory -- resume ${state.record.site}`);
  process.exitCode = 3;
}

/**
 * Continue after a pause. The spec line is cheap and has no CI history yet, so it restarts
 * from the brief (discarding only that site's uncommitted, factory-generated files); the
 * implementation line continues from the last recorded attempt.
 */
export async function resumeSite(site: string) {
  const state = await loadState(site);
  if (!state || state.phase === 'done') throw new Error(`nothing to resume for ${site}`);
  if (state.record.kind === 'spec' && state.phase === 'spec') {
    log('resuming the spec line from the brief');
    await git('checkout -f main');
    await git(`clean -fdq -- sites/${site}`);
    await git(`branch -D ${state.record.branch}`).catch(() => undefined);
    return newSite(site);
  }
  if (state.record.kind === 'fix') return fixSite(site);
  return buildSite(site);
}

export { escalate };
