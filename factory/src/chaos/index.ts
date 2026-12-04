import { git } from '../exec.js';
import { runGates } from '../gates/index.js';
import { loadSpec } from '../io.js';
import { PausedError } from '../orchestrator/agent.js';
import * as gh from '../orchestrator/github.js';
import { escalate, LABELS, repairLoop } from '../orchestrator/line.js';
import { finish, runComment, saveState, type LineState } from '../orchestrator/records.js';
import { findScenario, siteExists } from './scenarios.js';

const log = (s: string) => console.log(`[chaos] ${s}`);

/**
 * Chaos run for a site that is already on main:
 *  1. base branch  chaos/<site>/<scenario>-<ts>  = main (+ the fault, if it belongs to the base)
 *  2. head branch  factory/<site>/chaos-…         = base (+ the fault, if the "AI" made it)
 *  3. pre-check locally: the expected gate must be the one that fails, else the scenario is invalid
 *  4. open a draft PR head→base so CI records the failure, then run the normal repair loop
 *  5. never merge: close the PR with the verdict (expected vs actual)
 */
export async function runChaos(site: string, scenarioName: string) {
  const scenario = findScenario(scenarioName);
  if ((await git('status --porcelain')).length) throw new Error('working tree is not clean');
  await git('fetch origin');
  await git('checkout main');
  await git('pull --ff-only origin main');
  if (!siteExists(site)) throw new Error(`${site} is not built on main yet`);
  const spec = await loadSpec(site);
  if (!scenario.applies(spec)) throw new Error(`scenario ${scenario.name} does not apply to a ${spec.archetype} site`);

  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);
  const base = `chaos/${site}/${scenario.name}-${stamp}`;
  const head = `factory/${site}/chaos-${scenario.name}-${stamp}`;

  await git(`checkout -B ${base} origin/main`);
  if (scenario.where === 'base') {
    const touched = await scenario.inject(spec);
    await git('add -A');
    await git(`commit -m "chaos(${site}): ${scenario.name} in base (${touched})"`);
  }
  await gh.pushBranch(base);
  await git(`checkout -B ${head} ${base}`);
  if (scenario.where === 'head') {
    const touched = await scenario.inject(await loadSpec(site));
    await git('add -A');
    await git(`commit -m "chaos(${site}): inject ${scenario.name} (${touched})" -m "Factory-Stage: chaos"`);
  } else {
    await git(`commit --allow-empty -m "chaos(${site}): open PR on the faulty base" -m "Factory-Stage: chaos"`);
  }

  log(`pre-check: expecting gate "${scenario.expectedGate}" to catch "${scenario.title}"`);
  const pre = await runGates(
    { site, kind: 'implement', base },
    { onGate: (g) => log(`  ${g.name}: ${g.status} — ${g.summary}`) },
  );
  const state: LineState = {
    record: {
      version: 1,
      site,
      archetype: spec.archetype,
      kind: 'chaos',
      scenario: scenario.name,
      startedAt: new Date().toISOString(),
      branch: head,
      stages: [],
      attempts: [],
      localTypeChecks: 0,
      chaos: {
        expectedGate: scenario.expectedGate,
        expectedOutcome: scenario.expectedOutcome,
        precheckGate: pre.firstFailure,
      },
    },
    phase: 'implement',
  };
  if (pre.firstFailure !== scenario.expectedGate) {
    log(
      `INVALID scenario: expected ${scenario.expectedGate} to fail, got ${pre.firstFailure ?? 'all green'} — not running it.`,
    );
    await finish(state.record, 'chaos-invalid');
    await git('checkout main');
    await git(`push origin --delete ${base}`).catch(() => undefined);
    process.exitCode = 1;
    return;
  }

  await gh.ensureLabels(LABELS);
  await saveState(state);
  try {
    // The first CI run sees the fault exactly as injected (an empty AI attempt is not made):
    // we push the faulty head first so GitHub records the failure by the expected gate.
    await gh.pushBranch(head);
    const sha = await gh.headSha();
    state.record.pr = await gh.createPr({
      head,
      base,
      title: `chaos(${site}): ${scenario.title}`,
      body: `Chaos experiment **${scenario.name}** — expected gate \`${scenario.expectedGate}\`, expected outcome **${scenario.expectedOutcome}**.\nThis PR targets a throwaway base branch and is never merged.`,
      draft: true,
      labels: ['factory:chaos'],
    });
    const { report, runId } = await gh.waitForGateReport(head, sha, { onWait: (s) => log(s) });
    state.record.attempts.push({
      n: -1,
      sha,
      passed: report.passed,
      firstFailure: report.firstFailure,
      ciRunId: runId,
      ciMs: 0,
    });
    state.lastReport = report;
    await saveState(state);
    log(
      `CI on the injected fault: ${report.passed ? 'GREEN (fault not caught!)' : `caught by ${report.firstFailure}`}`,
    );

    const result = report.passed
      ? { passed: true, lastReport: report, reason: 'fault not caught' }
      : await repairLoop(state, { base, firstPrompt: '', draftTitle: '', labels: [] });

    if (result.passed && !report.passed) {
      await finish(state.record, 'chaos-repaired');
    } else if (!result.passed) {
      await escalate(state, result.lastReport, result.reason, result.aiSaid);
    } else {
      await finish(state.record, 'chaos-invalid');
    }
    const actual = state.record.outcome;
    const asExpected =
      (scenario.expectedOutcome === 'repaired' && actual === 'chaos-repaired') ||
      (scenario.expectedOutcome !== 'repaired' &&
        actual === 'chaos-escalated' &&
        (scenario.expectedOutcome === 'escalated-immediately'
          ? state.record.attempts.filter((a) => a.n >= 0).length === 0
          : state.record.attempts.filter((a) => a.n >= 0).length > 1));
    await gh.comment(
      state.record.pr,
      `${runComment(state.record)}\n\n**Verdict:** ${asExpected ? '✅ behaved as expected' : '⚠️ unexpected behaviour'} (expected ${scenario.expectedOutcome}, got ${actual}).`,
    );
    await gh.closePr(state.record.pr, 'Chaos experiment finished — closing without merge (see verdict above).');
    state.phase = 'done';
    await saveState(state);
    log(`${scenario.name}: ${asExpected ? 'as expected' : 'UNEXPECTED'} (${actual})`);
  } catch (err) {
    if (err instanceof PausedError) {
      await saveState(state);
      log(`paused — ${err.remedy}; then re-run the scenario`);
      process.exitCode = 3;
      return;
    }
    throw err;
  } finally {
    await git('checkout main').catch(() => undefined);
  }
}
