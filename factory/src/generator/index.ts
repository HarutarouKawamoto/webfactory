import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import * as prettier from 'prettier';
import type { Spec } from '../schema/spec.js';
import { writeFileEnsured } from '../io.js';
import { repoRoot } from '../paths.js';
import { factoryOwnedFiles, stubFiles } from './scaffold.js';
import { renderAcceptanceSpec, renderUnitSpec } from './tests.js';

/** Format generated TypeScript so the committed files are readable — deterministically (pinned Prettier). */
async function fmt(file: string, source: string): Promise<string> {
  if (!/\.(ts|mjs)$/.test(file)) return source;
  const config = (await prettier.resolveConfig(path.join(repoRoot, file))) ?? {};
  return prettier.format(source, { ...config, plugins: [], filepath: file });
}

/** Every file CI must be able to regenerate byte-for-byte from spec.json. */
export async function generatedFiles(spec: Spec): Promise<Map<string, string>> {
  const files = factoryOwnedFiles(spec);
  files.set(`sites/${spec.id}/tests/acceptance/acceptance.spec.ts`, renderAcceptanceSpec(spec));
  const unit = renderUnitSpec(spec);
  if (unit) files.set(`sites/${spec.id}/tests/unit/logic.test.ts`, unit);
  const out = new Map<string, string>();
  for (const [file, content] of files) out.set(file, await fmt(file, content));
  return out;
}

export interface GenerateResult {
  written: string[];
  keptStubs: string[];
}

/**
 * Write the mold for a spec. Factory-owned files are always (re)written;
 * src/ stubs are only written when missing, so re-running never clobbers an implementation.
 */
export async function generate(spec: Spec): Promise<GenerateResult> {
  const written: string[] = [];
  const keptStubs: string[] = [];
  for (const [file, content] of await generatedFiles(spec)) {
    await writeFileEnsured(path.join(repoRoot, file), content);
    written.push(file);
  }
  for (const [file, content] of stubFiles(spec)) {
    const abs = path.join(repoRoot, file);
    if (existsSync(abs)) {
      keptStubs.push(file);
      continue;
    }
    await writeFileEnsured(abs, content);
    written.push(file);
  }
  return { written, keptStubs };
}

/** Tamper check: which generated files differ from what the spec says they should be? */
export async function diffGenerated(spec: Spec): Promise<string[]> {
  const drift: string[] = [];
  for (const [file, expected] of await generatedFiles(spec)) {
    const abs = path.join(repoRoot, file);
    const actual = existsSync(abs) ? await readFile(abs, 'utf8') : null;
    if (actual?.replace(/\r\n/g, '\n') !== expected) drift.push(file);
  }
  return drift;
}
