import { cp, rm } from 'node:fs/promises';
import path from 'node:path';
import { generate } from './generator/index.js';
import { runGates } from './gates/index.js';
import type { GateResult } from './gates/types.js';
import { loadBrief, loadSpec } from './io.js';
import { p, repoRoot } from './paths.js';

export const GOLDEN_ID = 'golden-counter';
const fixture = path.join(repoRoot, 'factory', 'test', 'fixtures', 'golden');

/** Install the golden fixture as a site: brief + spec + generated mold (src stubs only). */
export async function installGolden() {
  await rm(p.site(GOLDEN_ID), { recursive: true, force: true });
  await cp(path.join(fixture, 'brief.yaml'), p.brief(GOLDEN_ID));
  await cp(path.join(fixture, 'spec.json'), p.spec(GOLDEN_ID));
  await generate(await loadSpec(GOLDEN_ID, await loadBrief(GOLDEN_ID)));
}

/** Drop the known-good implementation over the stubs (what a perfect implementation stage would do). */
export async function implementGolden() {
  await cp(path.join(fixture, 'src'), path.join(p.site(GOLDEN_ID), 'src'), { recursive: true });
}

export async function removeGolden() {
  await rm(p.site(GOLDEN_ID), { recursive: true, force: true });
  await rm(p.brief(GOLDEN_ID), { force: true });
}

/**
 * Factory regression test: the spec gates must pass on the scaffold (tests are red),
 * and the implementation gates must pass on the known-good implementation.
 * If either breaks after a change to the factory, the factory — not a site — is broken.
 */
export async function runGolden({ keep = false, onGate }: { keep?: boolean; onGate?: (g: GateResult) => void } = {}) {
  await installGolden();
  try {
    console.log('— spec gates on the empty scaffold (tests must be red)');
    const spec = await runGates({ site: GOLDEN_ID, kind: 'spec', base: null }, { onGate });
    console.log('— implementation gates on the known-good implementation');
    await implementGolden();
    const impl = await runGates({ site: GOLDEN_ID, kind: 'implement', base: null }, { onGate });
    const ok = spec.passed && impl.passed;
    console.log(ok ? '\nGOLDEN PASS — the factory is healthy' : '\nGOLDEN FAIL — the factory itself regressed');
    return ok;
  } finally {
    if (!keep) await removeGolden();
  }
}
