#!/usr/bin/env node
import { appendFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { generate } from './generator/index.js';
import { reportMarkdown, runGates } from './gates/index.js';
import type { GateName, GateResult, PrKind } from './gates/types.js';
import { loadBrief, loadSpec, ValidationError, writeFileEnsured } from './io.js';

const HELP = `webfactory — spec-driven site factory

Line (AI stages run locally on your Claude subscription):
  factory new <id>            brief -> spec AI -> generator -> test AI -> AI review -> spec PR
  factory review <id>         after a factory update: regenerate an open spec PR's tests, re-run the AI review
  factory build <id>          approved spec -> implementation AI <-> CI gates -> auto-merge
                              (an open, escalated impl PR is continued with the current main)
  factory retest <id>         after an escalation: the test AI fixes a wrong extra test in a spec PR
  factory resume <id>         continue a run that paused (usage limit, crash)
  factory regen <id>          after a generator change: rewrite a merged site's generated tests (no AI; auto-merges if green)
  factory fix <id>            after a red regen: the implementation AI makes a small src fix on top
                              (the diff-budget gate caps it; a human merges, never auto-merge)
  factory chaos <id> <scen>   inject a known fault and record how the line reacts

Deterministic tools (no AI):
  factory validate <id>       gate 0: brief + spec schemas and traceability
  factory generate <id>       (re)write the mold: config, headers, generated tests, src stubs
  factory gate <id> --kind spec|implement|regen|fix [--base <ref>] [--only a,b] [--summary <file>]
  factory golden              regression-test the factory on a known-good fixture site
  factory metrics             aggregate GitHub history + run logs for README and dashboard
  factory triage <issue>      read-only AI classification of a weekly-monitor issue
`;

const ICON = { pass: '✅', fail: '❌', skip: '⏭️ ' } as const;
const printGate = (g: GateResult) =>
  console.log(`${ICON[g.status]} ${g.name.padEnd(12)} ${(g.durationMs / 1000).toFixed(1).padStart(6)}s  ${g.summary}`);

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      kind: { type: 'string' },
      base: { type: 'string' },
      only: { type: 'string' },
      summary: { type: 'string' },
      'auto-approve': { type: 'boolean', default: false },
      keep: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const [command, id, extra] = positionals;
  if (!command || values.help) return console.log(HELP);

  switch (command) {
    case 'validate': {
      const brief = await loadBrief(need(id));
      console.log(`✅ briefs/${id}.yaml`);
      const spec = await loadSpec(id, brief);
      console.log(`✅ sites/${id}/spec/spec.json (${spec.acceptance.length} examples, all must-haves covered)`);
      return;
    }
    case 'generate': {
      const spec = await loadSpec(need(id), await loadBrief(id));
      const r = await generate(spec);
      r.written.forEach((f) => console.log(`  wrote ${f}`));
      r.keptStubs.forEach((f) => console.log(`  kept  ${f} (already exists)`));
      return;
    }
    case 'gate': {
      const kind = (values.kind ?? 'implement') as PrKind;
      if (!['spec', 'implement', 'regen', 'fix'].includes(kind))
        throw new Error('--kind must be spec, implement, regen or fix');
      const report = await runGates(
        { site: need(id), kind, base: values.base ?? null },
        { only: values.only?.split(',') as GateName[] | undefined, onGate: printGate },
      );
      const md = reportMarkdown(report);
      await writeFileEnsured(`.factory/reports/${id}-gates.md`, md);
      if (values.summary) await appendFile(values.summary, md + '\n');
      console.log(report.passed ? `\nPASS ${kind} gates for ${id}` : `\nFAIL at ${report.firstFailure}`);
      process.exitCode = report.passed ? 0 : 1;
      return;
    }
    case 'golden': {
      const { runGolden } = await import('./golden.js');
      process.exitCode = (await runGolden({ keep: values.keep, onGate: printGate })) ? 0 : 1;
      return;
    }
    case 'new': {
      const { newSite } = await import('./orchestrator/line.js');
      await newSite(need(id), { autoApprove: values['auto-approve'] });
      return;
    }
    case 'review': {
      const { reviewSite } = await import('./orchestrator/line.js');
      await reviewSite(need(id));
      return;
    }
    case 'build': {
      const { buildSite } = await import('./orchestrator/line.js');
      await buildSite(need(id));
      return;
    }
    case 'retest': {
      const { retestSite } = await import('./orchestrator/line.js');
      await retestSite(need(id));
      return;
    }
    case 'regen': {
      const { regenSite } = await import('./orchestrator/line.js');
      await regenSite(need(id));
      return;
    }
    case 'fix': {
      const { fixSite } = await import('./orchestrator/line.js');
      await fixSite(need(id));
      return;
    }
    case 'resume': {
      const { resumeSite } = await import('./orchestrator/line.js');
      await resumeSite(need(id));
      return;
    }
    case 'chaos': {
      const { runChaos } = await import('./chaos/index.js');
      await runChaos(need(id), need(extra, 'scenario'));
      return;
    }
    case 'triage': {
      const { triageIssue } = await import('./orchestrator/triage.js');
      await triageIssue(need(id, 'issue number'));
      return;
    }
    case 'metrics': {
      const { collectMetrics } = await import('./metrics/collect.js');
      await collectMetrics();
      return;
    }
    default:
      console.log(HELP);
      process.exitCode = 1;
  }
}

function need(v: string | undefined, what = 'site id'): string {
  if (!v) throw new Error(`missing ${what}`);
  return v;
}

main().catch((err) => {
  if (err instanceof ValidationError) {
    console.error(`❌ ${err.message}`);
  } else {
    console.error(err);
  }
  process.exitCode = 1;
});
