#!/usr/bin/env node
// PostToolUse(Write|Edit|MultiEdit): format and lint ONLY the file that was just edited.
// Whole-project lint on every edit would make the repair loop crawl, so this hook
// calls the ESLint and Prettier Node APIs directly (no npx start-up cost) on one path.
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { toRepoPath } from '../../factory/policy/policy.mjs';
import { readInput, block, editedPath, repoRoot } from './lib.mjs';

const LINTABLE = new Set(['.ts', '.tsx', '.js', '.mjs', '.astro']);
const FORMATTABLE = new Set([...LINTABLE, '.css', '.json', '.md']);

const input = await readInput();
const filePath = editedPath(input);
if (!filePath) process.exit(0);

const abs = path.resolve(repoRoot, filePath);
const rel = toRepoPath(abs, repoRoot);
const ext = path.extname(abs);
if (!rel || rel.startsWith('node_modules/') || !FORMATTABLE.has(ext)) process.exit(0);

// 1) Prettier — format in place. A parse error is reported, not swallowed.
try {
  const prettier = await import('prettier');
  const options = (await prettier.resolveConfig(abs)) ?? {};
  const source = await readFile(abs, 'utf8');
  const formatted = await prettier.format(source, {
    ...options,
    filepath: abs,
    plugins: ext === '.astro' ? ['prettier-plugin-astro'] : [],
  });
  if (formatted !== source) await writeFile(abs, formatted);
} catch (err) {
  block(`Prettier could not parse ${rel}: ${String(err.message ?? err).split('\n')[0]}`);
}

// 2) ESLint --fix on this single file; remaining errors go back to the model.
if (LINTABLE.has(ext)) {
  const { ESLint } = await import('eslint');
  const eslint = new ESLint({ cwd: repoRoot, fix: true, errorOnUnmatchedPattern: false });
  if (await eslint.isPathIgnored(abs)) process.exit(0);
  const results = await eslint.lintFiles([abs]);
  await ESLint.outputFixes(results);
  const errors = results.flatMap((r) =>
    r.messages.filter((m) => m.severity === 2).map((m) => `${rel}:${m.line}:${m.column} ${m.message} (${m.ruleId ?? 'parse'})`),
  );
  if (errors.length) block(`ESLint errors remain after --fix:\n${errors.slice(0, 20).join('\n')}`);
}
