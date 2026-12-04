import { describe, expect, it } from 'vitest';
import path from 'node:path';

import { checkCommand, checkPullRequest, checkWrite, globToRegExp, loadPolicy } from '../policy/policy.mjs';

const repoRoot = path.resolve('/repo');
const write = (stage: string, file: string, site = 'meeting-cost') =>
  checkWrite({ stage, site, filePath: path.join(repoRoot, file), repoRoot }).allowed;

describe('glob matching', () => {
  it('handles ** and *', () => {
    expect(globToRegExp('sites/a/src/**').test('sites/a/src/pages/index.astro')).toBe(true);
    expect(globToRegExp('sites/a/src/**').test('sites/a/tests/x.ts')).toBe(false);
    expect(globToRegExp('briefs/*.yaml').test('briefs/x.yaml')).toBe(true);
    expect(globToRegExp('briefs/*.yaml').test('briefs/a/x.yaml')).toBe(false);
  });
});

describe('write scope per stage', () => {
  it('implement may write src only — never its own tests or spec', () => {
    expect(write('implement', 'sites/meeting-cost/src/pages/index.astro')).toBe(true);
    expect(write('implement', 'sites/meeting-cost/tests/acceptance/spec.spec.ts')).toBe(false);
    expect(write('implement', 'sites/meeting-cost/spec/spec.json')).toBe(false);
    expect(write('implement', 'package.json')).toBe(false);
    expect(write('implement', '.github/workflows/gates.yml')).toBe(false);
  });

  it('implement may not write another site', () => {
    expect(write('implement', 'sites/coffee-catalog/src/pages/index.astro')).toBe(false);
  });

  it('spec and test stages are confined to their folders', () => {
    expect(write('spec', 'sites/meeting-cost/spec/spec.json')).toBe(true);
    expect(write('spec', 'sites/meeting-cost/src/pages/index.astro')).toBe(false);
    expect(write('test', 'sites/meeting-cost/tests/extra/boundaries.spec.ts')).toBe(true);
    expect(write('test', 'sites/meeting-cost/tests/acceptance/generated.spec.ts')).toBe(false);
  });

  it('read-only stages cannot write anything', () => {
    expect(write('spec-review', 'sites/meeting-cost/spec/spec.json')).toBe(false);
    expect(write('monitor', 'README.md')).toBe(false);
  });

  it('a human session (dev) builds the factory but never hand-edits a site', () => {
    expect(write('dev', 'factory/src/cli.ts')).toBe(true);
    expect(write('dev', 'sites/meeting-cost/src/pages/index.astro')).toBe(false);
  });

  it('fails closed on unknown stages, invalid site ids and paths outside the repo', () => {
    expect(write('implementer', 'sites/meeting-cost/src/a.ts')).toBe(false);
    expect(write('implement', 'sites/../src/a.ts', '../x')).toBe(false);
    expect(checkWrite({ stage: 'dev', site: '', filePath: path.resolve('/elsewhere/x'), repoRoot }).allowed).toBe(
      false,
    );
  });
});

describe('command allow list', () => {
  it('implement may run exactly the type check', () => {
    const ok = (command: string) => checkCommand({ stage: 'implement', site: 'meeting-cost', command }).allowed;
    expect(ok('npx astro check --root sites/meeting-cost')).toBe(true);
    expect(ok('npx  astro   check --root sites/meeting-cost ')).toBe(true);
    expect(ok('npx astro build --root sites/meeting-cost')).toBe(false);
    expect(ok('npx astro check --root sites/meeting-cost && rm -rf sites/meeting-cost/tests')).toBe(false);
    expect(ok('npm install left-pad')).toBe(false);
  });

  it('spec stage has no shell at all; dev is unrestricted', () => {
    expect(checkCommand({ stage: 'spec', site: 'x1', command: 'ls' }).allowed).toBe(false);
    expect(checkCommand({ stage: 'dev', site: '', command: 'git status' }).allowed).toBe(true);
  });
});

describe('PR region gate', () => {
  it('an implementation PR may only touch src', () => {
    const ok = checkPullRequest({
      kind: 'implement',
      site: 'meeting-cost',
      changedFiles: ['sites/meeting-cost/src/pages/index.astro'],
    });
    expect(ok.ok).toBe(true);
    const tampered = checkPullRequest({
      kind: 'implement',
      site: 'meeting-cost',
      changedFiles: ['sites/meeting-cost/src/a.ts', 'sites/meeting-cost/tests/acceptance/spec.spec.ts'],
    });
    expect(tampered.ok).toBe(false);
    expect(tampered.violations).toEqual(['sites/meeting-cost/tests/acceptance/spec.spec.ts']);
  });

  it('a regeneration PR may only touch factory-generated files — never src, spec or extra tests', () => {
    const ok = checkPullRequest({
      kind: 'regen',
      site: 'toriwa-devconf',
      changedFiles: [
        'sites/toriwa-devconf/tests/acceptance/acceptance.spec.ts',
        'sites/toriwa-devconf/public/_headers',
      ],
    });
    expect(ok.ok).toBe(true);
    const sneaky = checkPullRequest({
      kind: 'regen',
      site: 'toriwa-devconf',
      changedFiles: [
        'sites/toriwa-devconf/tests/acceptance/acceptance.spec.ts',
        'sites/toriwa-devconf/src/pages/index.astro',
        'sites/toriwa-devconf/spec/spec.json',
        'sites/toriwa-devconf/tests/extra/edge-cases.spec.ts',
      ],
    });
    expect(sneaky.violations).toEqual([
      'sites/toriwa-devconf/src/pages/index.astro',
      'sites/toriwa-devconf/spec/spec.json',
      'sites/toriwa-devconf/tests/extra/edge-cases.spec.ts',
    ]);
  });

  it('the generated favicon and robots.txt are regen territory — not the implementation PR, not other public files', () => {
    const files = ['sites/toriwa-devconf/public/favicon.svg', 'sites/toriwa-devconf/public/robots.txt'];
    expect(checkPullRequest({ kind: 'regen', site: 'toriwa-devconf', changedFiles: files }).ok).toBe(true);
    expect(checkPullRequest({ kind: 'implement', site: 'toriwa-devconf', changedFiles: files }).violations).toEqual(
      files,
    );
    expect(
      checkPullRequest({
        kind: 'regen',
        site: 'toriwa-devconf',
        changedFiles: ['sites/toriwa-devconf/public/og.png'],
      }).ok,
    ).toBe(false);
    expect(write('implement', 'sites/meeting-cost/public/favicon.svg')).toBe(false);
  });

  it('every generated file can be rewritten by a regen PR', () => {
    const policy = loadPolicy();
    const files = policy.generatedFiles.map((g) => g.replaceAll('{site}', 'x1').replace('**', 'generated.spec.ts'));
    expect(checkPullRequest({ kind: 'regen', site: 'x1', changedFiles: files, policy }).violations).toEqual([]);
    // A fix PR continues a regen, so it must carry the same files.
    expect(checkPullRequest({ kind: 'fix', site: 'x1', changedFiles: files, policy }).violations).toEqual([]);
  });

  it('a fix PR may carry the regen files and src — never spec or extra tests', () => {
    const ok = checkPullRequest({
      kind: 'fix',
      site: 'sorami-notes',
      changedFiles: ['sites/sorami-notes/public/robots.txt', 'sites/sorami-notes/src/pages/todos/index.astro'],
    });
    expect(ok.ok).toBe(true);
    const sneaky = checkPullRequest({
      kind: 'fix',
      site: 'sorami-notes',
      changedFiles: [
        'sites/sorami-notes/src/pages/index.astro',
        'sites/sorami-notes/spec/spec.json',
        'sites/sorami-notes/tests/extra/flow.spec.ts',
        'factory/policy/thresholds.json',
      ],
    });
    expect(sneaky.violations).toEqual([
      'sites/sorami-notes/spec/spec.json',
      'sites/sorami-notes/tests/extra/flow.spec.ts',
      'factory/policy/thresholds.json',
    ]);
  });
});
