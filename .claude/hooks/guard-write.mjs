#!/usr/bin/env node
// PreToolUse(Write|Edit|MultiEdit|NotebookEdit): enforce the per-stage write scope
// from factory/policy/stages.json. This is the physical fence behind CLAUDE.md's "please don't".
import { checkWrite } from '../../factory/policy/policy.mjs';
import { readInput, block, editedPath, repoRoot, stage, site } from './lib.mjs';

const input = await readInput();
const filePath = editedPath(input);
if (!filePath) process.exit(0);

const verdict = checkWrite({ stage, site, filePath, repoRoot });
if (!verdict.allowed) {
  block(
    `${verdict.reason}. Ownership rule: humans own intent (spec/ and tests/), the implementation stage owns src/. ` +
      'If the tests look wrong, stop and say so in your final message instead of editing them.',
  );
}
