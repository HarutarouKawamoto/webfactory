// Shared helpers for the factory's Claude Code hooks.
// Hooks receive one JSON object on stdin; exit code 2 + stderr blocks the tool call
// (PreToolUse) or feeds the message back to the model (PostToolUse).
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = process.env.CLAUDE_PROJECT_DIR
  ? path.resolve(process.env.CLAUDE_PROJECT_DIR)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/** FACTORY_STAGE is set by the orchestrator for every AI stage; unset means a human session. */
export const stage = process.env.FACTORY_STAGE || 'dev';
export const site = process.env.FACTORY_SITE || '';

export async function readInput() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  try {
    return JSON.parse(raw || '{}');
  } catch {
    return {};
  }
}

/** Block the tool call / report back to the model, then exit. */
export function block(message) {
  process.stderr.write(`[webfactory guard] ${message}\n`);
  process.exit(2);
}

/** File path of a file-editing tool call, if any. */
export function editedPath(input) {
  const ti = input.tool_input ?? {};
  return ti.file_path ?? ti.notebook_path ?? ti.path ?? null;
}
