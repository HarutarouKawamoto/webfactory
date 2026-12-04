import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import type { Brief } from '../schema/brief.js';
import { SpecSchema } from '../schema/spec.js';
import { lintSpec } from '../schema/spec-lint.js';
import { loadBrief, loadSpec } from '../io.js';
import type { GateReport } from '../gates/types.js';
import { repoRoot } from '../paths.js';

/**
 * Stage prompts. Role, rules and style live in .claude/agents/*.md (the system prompt);
 * these carry the per-run facts. Every agent turn re-sends the whole context, so the files a
 * stage always needs are inlined here instead of costing it a turn of reading each.
 */

/** The spec contract as JSON Schema, generated from the zod schema so it can never drift. */
const specJsonSchema = () => JSON.stringify(z.toJSONSchema(SpecSchema, { unrepresentable: 'any' }));

const MAX_INLINE = 40_000;
/** Inline repo files as fenced blocks; missing files are skipped, huge ones are cut with a note. */
async function inline(files: string[]): Promise<string> {
  const blocks: string[] = [];
  for (const rel of files) {
    const abs = path.join(repoRoot, rel);
    if (!existsSync(abs)) continue;
    let text = await readFile(abs, 'utf8');
    if (text.length > MAX_INLINE) text = `${text.slice(0, MAX_INLINE)}\n… (truncated — Read the file for the rest)`;
    const lang = path.extname(rel).slice(1) || 'text';
    blocks.push(`### ${rel}\n\`\`\`${lang}\n${text.trim()}\n\`\`\``);
  }
  return blocks.join('\n\n');
}

/** brief, spec (+ catalog data), generated acceptance tests and extra tests of one site. */
async function siteContext(site: string, { tests = true } = {}): Promise<string> {
  const files = [`briefs/${site}.yaml`, `sites/${site}/spec/spec.json`];
  const dataDir = path.join(repoRoot, 'sites', site, 'spec', 'data');
  if (existsSync(dataDir)) files.push(...(await readdir(dataDir)).map((f) => `sites/${site}/spec/data/${f}`));
  if (tests) {
    files.push(`sites/${site}/tests/acceptance/acceptance.spec.ts`);
    const extra = path.join(repoRoot, 'sites', site, 'tests', 'extra');
    if (existsSync(extra)) files.push(...(await readdir(extra)).map((f) => `sites/${site}/tests/extra/${f}`));
  }
  return inline(files);
}

function dataInstruction(brief: Brief): string {
  if (brief.archetype === 'catalog')
    return `Also write the catalog entries to sites/${brief.id}/spec/data/<collection>.json (fictional but plausible content).`;
  if (brief.archetype === 'prototype')
    return (
      `If the prototype shows a list of records with a detail screen each (meetings, orders, tickets…), declare "data" and ` +
      `write the dummy records to sites/${brief.id}/spec/data/<collection>.json — the human approves their amount and ` +
      `realism in the spec PR, and a /<collection>/[key]/ page gets one static page per record.`
    );
  return '';
}

export const specPrompt = (brief: Brief, briefYaml: string) =>
  `
Write the spec for site "${brief.id}" (archetype: ${brief.archetype}).

The human's brief (briefs/${brief.id}.yaml):
\`\`\`yaml
${briefYaml.trim()}
\`\`\`

Write sites/${brief.id}/spec/spec.json. It must validate against this JSON Schema (generated from
factory/src/schema/spec.ts; it is authoritative — there is no need to read factory source code):
\`\`\`json
${specJsonSchema()}
\`\`\`
Beyond the schema: ids are unique, ≥1 error or boundary example, micro-tool needs "logic", catalog needs "data",
only catalog and prototype may have "data".
${dataInstruction(brief)}
Use the spec-by-example skill and the archetype-${brief.archetype} skill.
Every brief "must" item must appear verbatim in at least one acceptance example's "covers".
Finish with a 3-line summary of the pages and the examples you chose.
`.trim();

export const specFixPrompt = (problems: string[]) =>
  `
spec.json did not pass the schema/traceability gate. Fix exactly these problems and nothing else:
${problems.map((p) => `- ${p}`).join('\n')}
`.trim();

/** One revision round after an AI-review veto: only the blocking findings are binding. */
export const specRevisePrompt = (site: string, review: Review) => {
  const blocking = review.findings.filter((f) => f.severity === 'blocking');
  const notes = review.findings.filter((f) => f.severity !== 'blocking');
  return `
The first-pass reviewer vetoed sites/${site}/spec/spec.json. Revise the spec so every BLOCKING
finding below is resolved. Edit spec.json (and spec/data/ if it exists) only.

Rules:
- Resolve each blocking finding with concrete examples (acceptance and/or logic), not prose.
- Keep every existing example unless a finding shows it is wrong; never weaken an expectation.
- Every brief must-have stays covered; the brief itself is not yours to change.
- Notes are optional: adopt one only if it is cheap and clearly inside the brief.

Blocking findings:
${blocking.map((f) => `- ${f.acceptanceId ? `(${f.acceptanceId}) ` : ''}${f.message}`).join('\n')}
${notes.length ? `\nNotes (optional):\n${notes.map((f) => `- ${f.acceptanceId ? `(${f.acceptanceId}) ` : ''}${f.message}`).join('\n')}` : ''}
`.trim();
};

export const testPrompt = async (site: string) =>
  `
Add extra black-box tests for site "${site}".

The spec and the generated tests (do not edit them) are below — no need to read them again.
Write 2–6 additional Playwright tests in sites/${site}/tests/extra/edge-cases.spec.ts that probe what the
approved examples leave open (boundaries, invalid input, keyboard use, navigation) — but ONLY behaviour the spec
already implies. Use the extra-tests skill. Import { test, expect } from '../../../../factory/testing/fixtures'.
There is no implementation yet; you are testing the spec, not code.

${await siteContext(site)}
`.trim();

/** After a spec revision the extra tests must follow the revised spec, not the old one. */
export const testRevisePrompt = async (site: string, review: Review) =>
  `
The spec for site "${site}" was revised after an AI review. Update
sites/${site}/tests/extra/edge-cases.spec.ts so it matches the revised spec below: drop or fix tests that
the revision contradicts, and keep the rest. If a reviewer finding below asks for a check that is behaviour the
spec already implies (not new requirements), add it here. Use the extra-tests skill. The generated tests are
regenerated by the factory — do not touch them.

Reviewer findings that led to the revision:
${review.findings.map((f) => `- [${f.severity}]${f.acceptanceId ? ` (${f.acceptanceId})` : ''} ${f.message}`).join('\n')}

${await siteContext(site)}
`.trim();

/** Earlier blocking findings the reviewer must answer one by one (see findings.ts). */
const carriedSection = (carried: Review['findings']) =>
  carried.length === 0
    ? ''
    : `
Earlier reviews raised these BLOCKING findings. Answer every one in "previous" (index = its number):
"resolved" only if the current spec or tests demonstrably fix it — cite the AC id and expectation in
"evidence"; otherwise "unresolved". An unanswered finding counts as unresolved and keeps the veto.
${carried.map((f, i) => `${i + 1}. ${f.acceptanceId ? `(${f.acceptanceId}) ` : ''}${f.message}`).join('\n')}
`;

/**
 * After an escalation: the implementer could not pass an extra test. The test AI (still black-box,
 * it never sees src/) decides whether the TEST is wrong and, only then, fixes it without weakening it.
 */
export const testFixPrompt = async (site: string, implPr: number, failedGate: string, details: string) =>
  `
The implementation PR #${implPr} for site "${site}" was escalated: it kept failing the "${failedGate}" gate and the
implementation AI judged the failure not fixable from src/. Decide whether one of YOUR extra tests in
sites/${site}/tests/extra/ is wrong — for example a locator no valid page can match, an assertion that contradicts
the spec, or a test that can never pass on any correct implementation.

- If an extra test is wrong: fix exactly that test so it checks the SAME behaviour correctly. Never weaken it
  (no removing assertions, no loosening exact text, no skipping) unless the spec does not imply that behaviour.
- If every extra test is right and the failure is in a generated test or the implementation, change nothing and say so.
Use the extra-tests skill. Finish with one paragraph: what was wrong and what you changed (or why nothing).

CI failure details:
\`\`\`
${details.slice(0, 7000)}
\`\`\`

${await siteContext(site)}
`.trim();

/** Lint warnings are the reviewer's to judge; lint errors never reach review (they fail the schema gate). */
async function lintWarningsSection(site: string): Promise<string> {
  try {
    const brief = await loadBrief(site);
    const { warnings } = lintSpec(await loadSpec(site, brief), brief);
    if (!warnings.length) return '';
    return `
The spec lint raised these warnings. Decide for each whether it lets a wrong site pass (then it is blocking):
${warnings.map((w) => `- ${w}`).join('\n')}
`;
  } catch {
    return '';
  }
}

export const reviewPrompt = async (site: string, carried: Review['findings'] = [], focus = '') =>
  `
Review the spec for site "${site}" before a human sees it.
${focus ? `\n${focus}\n` : ''}${carriedSection(carried)}${await lintWarningsSection(site)}

The brief, spec, generated tests and extra tests are inlined below — review them directly; Read other
files only if a finding needs evidence from them (e.g. factory/src/generator/tests.ts for how a check compiles).
The factory's spec lint already guarantees that "最初の画面" musts use inViewport, toggles prove both states,
interactions run on every A/B variant and every typed-into input has an error/boundary example — do not
re-check those. Use the spec-review skill. You hold a veto, not an approval: return "request_changes" only for problems that would
let a wrong site pass every test (missing must-have, contradictory examples, no error/boundary case for an input,
ambiguous locators). Style preferences are "note" findings, not a reason to block.

${await siteContext(site)}
`.trim();

export const reviewSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['verdict', 'summary', 'findings', 'previous'],
  properties: {
    previous: {
      type: 'array',
      description: 'One answer per earlier blocking finding listed in the prompt; [] when none were listed.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['index', 'status', 'evidence'],
        properties: {
          index: { type: 'integer' },
          status: { type: 'string', enum: ['resolved', 'unresolved'] },
          evidence: { type: 'string' },
        },
      },
    },
    verdict: { type: 'string', enum: ['no_objection', 'request_changes'] },
    summary: { type: 'string' },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['severity', 'message'],
        properties: {
          severity: { type: 'string', enum: ['blocking', 'note'] },
          acceptanceId: { type: 'string' },
          message: { type: 'string' },
        },
      },
    },
  },
} as const;

export interface Review {
  verdict: 'no_objection' | 'request_changes';
  summary: string;
  findings: { severity: 'blocking' | 'note'; acceptanceId?: string; message: string }[];
  /** Answers on the carried-over blocking findings, by 1-based index. */
  previous?: { index: number; status: 'resolved' | 'unresolved'; evidence: string }[];
}

export const implementPrompt = async (site: string, archetype: string) =>
  `
Implement site "${site}" (archetype: ${archetype}).

The approved spec is sites/${site}/spec/spec.json. The locked tests are in sites/${site}/tests/ — read them,
they are the definition of done. Fill in sites/${site}/src/ (stubs are already there). Use the archetype-${archetype}
skill and the site-design skill. Available packages: astro, preact (islands via client:* directives), tailwindcss.
No other dependencies.

The human's brief is below. The spec decides behaviour; the brief's goal, audience and tone decide the look,
the copy and the emphasis of everything the spec leaves open.
Never read or reuse code or styles from other sites (sites/<other-id>/): this site gets its own design.

When you are done, run exactly: npx astro check --root sites/${site}
Finish with a short summary of what you built and the design direction you chose (palette, type, layout).

${await inline([`briefs/${site}.yaml`])}
`.trim();

/** The hard limits of a fix, said the same way in the first prompt and every repair round. */
export const fixBudgetNote = (site: string, budget: { maxFiles: number; maxChangedLines: number }) =>
  `
This site is LIVE. The diff-budget gate enforces, and no repair can undo: edit existing files in sites/${site}/src/ only
(no new, deleted or renamed files), at most ${budget.maxFiles} file(s) and ${budget.maxChangedLines} changed lines in total
(added + deleted, so editing one line counts 2). Over budget, the PR goes straight to a human.
Do not refactor, restyle, reformat or "improve" anything the failure does not require.
`.trim();

/**
 * A merged site failed its regen: a stricter factory caught a real gap. Smallest possible src fix,
 * on top of the regen branch (the regenerated files are already there).
 */
export const fixPrompt = (
  site: string,
  regenPr: number,
  report: GateReport,
  budget: { maxFiles: number; maxChangedLines: number },
) => {
  const failed = report.gates.find((g) => g.status === 'fail');
  return `
Site "${site}" is live and approved. The factory has since become stricter, and the live code fails the
regenerated checks of regen PR #${regenPr}. Make the smallest change in sites/${site}/src/ that fixes exactly this:

Failed gate: ${failed?.name} — ${failed?.summary}
\`\`\`
${(failed?.details ?? '').slice(0, 7000)}
\`\`\`

${fixBudgetNote(site, budget)}

Read only the files you need to change. Use the repair-playbook skill for this gate.
If the failure cannot be fixed within the budget, change nothing and explain why in your final message.
Run "npx astro check --root sites/${site}" before you finish. Finish with one line per file you changed and why.
`.trim();
};

export const repairPrompt = (site: string, attempt: number, max: number, report: GateReport) => {
  const failed = report.gates.find((g) => g.status === 'fail');
  return `
CI rejected your implementation of "${site}" (repair ${attempt} of ${max}).

Failed gate: ${failed?.name} — ${failed?.summary}
\`\`\`
${(failed?.details ?? '').slice(0, 7000)}
\`\`\`

Fix the root cause in sites/${site}/src/ only. Use the repair-playbook skill for this gate.
If the failure cannot be fixed from src/ (for example two approved examples contradict each other),
do not work around it: change nothing and explain why in your final message — a human will decide.
Run "npx astro check --root sites/${site}" before you finish.
`.trim();
};
