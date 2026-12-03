#!/usr/bin/env node
// PostToolUse(*): append one line per tool call to the run's audit log (JSONL).
// The orchestrator points FACTORY_AUDIT_FILE at .factory/runs/<run>/audit.jsonl and later
// counts e.g. how many local type checks the implementation stage ran.
import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { readInput, editedPath, repoRoot, stage, site } from './lib.mjs';

const input = await readInput();
const file = process.env.FACTORY_AUDIT_FILE || path.join(repoRoot, '.factory', 'audit', 'dev.jsonl');
const entry = {
  ts: new Date().toISOString(),
  stage,
  site: site || null,
  tool: input.tool_name ?? null,
  target: editedPath(input) ?? input.tool_input?.command ?? input.tool_input?.pattern ?? null,
};
try {
  await mkdir(path.dirname(file), { recursive: true });
  await appendFile(file, `${JSON.stringify(entry)}\n`);
} catch {
  // Auditing must never break the agent's tool call.
}
