import type { Brief } from '../schema/brief.js';
import type { GateReport } from '../gates/types.js';

/**
 * Stage prompts. Role, rules and style live in .claude/agents/*.md (the system prompt);
 * these carry only the per-run facts. Kept short on purpose: the skills hold the know-how.
 */

export const specPrompt = (brief: Brief, briefYaml: string) =>
  `
Write the spec for site "${brief.id}" (archetype: ${brief.archetype}).

The human's brief (briefs/${brief.id}.yaml):
\`\`\`yaml
${briefYaml.trim()}
\`\`\`

Write sites/${brief.id}/spec/spec.json. It must validate against factory/src/schema/spec.ts (read it first).
${brief.archetype === 'catalog' ? `Also write the catalog entries to sites/${brief.id}/spec/data/<collection>.json (fictional but plausible content).` : ''}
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

export const testPrompt = (site: string) =>
  `
Add extra black-box tests for site "${site}".

Read sites/${site}/spec/spec.json and the generated tests in sites/${site}/tests/acceptance/ (do not edit them).
Write 2–6 additional Playwright tests in sites/${site}/tests/extra/edge-cases.spec.ts that probe what the
approved examples leave open (boundaries, invalid input, keyboard use, navigation) — but ONLY behaviour the spec
already implies. Use the extra-tests skill. Import { test, expect } from '../../../../factory/testing/fixtures'.
There is no implementation yet; you are testing the spec, not code.
`.trim();

export const reviewPrompt = (site: string) =>
  `
Review the spec for site "${site}" before a human sees it.

Read briefs/${site}.yaml, sites/${site}/spec/spec.json, sites/${site}/tests/acceptance/ and sites/${site}/tests/extra/.
Use the spec-review skill. You hold a veto, not an approval: return "request_changes" only for problems that would
let a wrong site pass every test (missing must-have, contradictory examples, no error/boundary case for an input,
ambiguous locators). Style preferences are "note" findings, not a reason to block.
`.trim();

export const reviewSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['verdict', 'summary', 'findings'],
  properties: {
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
}

export const implementPrompt = (site: string, archetype: string) =>
  `
Implement site "${site}" (archetype: ${archetype}).

The approved spec is sites/${site}/spec/spec.json. The locked tests are in sites/${site}/tests/ — read them,
they are the definition of done. Fill in sites/${site}/src/ (stubs are already there). Use the archetype-${archetype}
skill. Available packages: astro, preact (islands via client:* directives), tailwindcss. No other dependencies.
When you are done, run exactly: npx astro check --root sites/${site}
Finish with a short summary of what you built.
`.trim();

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
