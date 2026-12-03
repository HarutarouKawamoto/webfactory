import path from 'node:path';
import { run } from '../exec.js';
import { p } from '../paths.js';
import { runAgent } from './agent.js';

/**
 * Monitor triage: a read-only AI classifies a weekly-monitor issue and posts its reading.
 * Runs locally (subscription), never in CI. The AI writes nothing; the factory posts the comment.
 */
export async function triageIssue(issue: string) {
  const view = await run(`gh issue view ${Number(issue)} --json title,body`, { quiet: true });
  if (view.code !== 0) throw new Error(view.output);
  const { title, body } = JSON.parse(view.output) as { title: string; body: string };
  const r = await runAgent({
    stage: 'monitor',
    site: '',
    auditFile: path.join(p.runs, `triage-${issue}`, 'audit.jsonl'),
    prompt: `Triage this monitor issue. Read the relevant sites/<id>/spec/spec.json and tests if a site failed.\n\n# ${title}\n\n${body.slice(0, 12000)}`,
  });
  const comment = `### 🔎 AI triage (read-only, ~$${r.costUsd.toFixed(2)} API-equivalent)\n\n${r.text}`;
  const { spawn } = await import('node:child_process');
  await new Promise<void>((resolve, reject) => {
    const child = spawn(`gh issue comment ${Number(issue)} --body-file -`, {
      shell: true,
      stdio: ['pipe', 'inherit', 'inherit'],
    });
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`gh issue comment exited ${code}`))));
    child.stdin.end(comment);
  });
  console.log(comment);
}
