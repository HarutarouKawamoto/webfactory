import { describe, expect, it } from 'vitest';

import { judgeDiffBudget } from '../src/gates/diff-budget.js';

const budget = { maxFiles: 3, maxChangedLines: 20 };
const src = 'sites/sorami-notes/src';

describe('fix PR diff budget', () => {
  it('passes a one-line edit to an existing file', () => {
    const v = judgeDiffBudget(`M\t${src}/pages/todos/index.astro`, `1\t1\t${src}/pages/todos/index.astro`, budget);
    expect(v).toEqual({ ok: true, files: 1, lines: 2, problems: [] });
  });

  it('passes no src change at all', () => {
    expect(judgeDiffBudget('', '', budget).ok).toBe(true);
  });

  it('counts added + deleted lines across files', () => {
    const v = judgeDiffBudget(
      [`M\t${src}/a.astro`, `M\t${src}/b.astro`].join('\n'),
      [`8\t3\t${src}/a.astro`, `6\t4\t${src}/b.astro`].join('\n'),
      budget,
    );
    expect(v.lines).toBe(21);
    expect(v.ok).toBe(false);
    expect(v.problems).toEqual(['changes 21 lines (added + deleted; budget: 20)']);
  });

  it('rejects too many files even when each change is tiny', () => {
    const files = ['a', 'b', 'c', 'd'].map((f) => `${src}/${f}.astro`);
    const v = judgeDiffBudget(
      files.map((f) => `M\t${f}`).join('\n'),
      files.map((f) => `1\t0\t${f}`).join('\n'),
      budget,
    );
    expect(v.problems).toEqual(['changes 4 files (budget: 3)']);
  });

  it('rejects new, deleted and renamed files and binaries — a fix only edits', () => {
    const v = judgeDiffBudget(
      [
        `A\t${src}/components/New.astro`,
        `D\t${src}/components/Old.astro`,
        `R087\t${src}/a.astro\t${src}/b.astro`,
        `M\t${src}/logo.png`,
      ].join('\n'),
      [`1\t0\t${src}/components/New.astro`, `0\t1\t${src}/components/Old.astro`, `-\t-\t${src}/logo.png`].join('\n'),
      { maxFiles: 10, maxChangedLines: 100 },
    );
    expect(v.ok).toBe(false);
    expect(v.problems).toEqual([
      `adds ${src}/components/New.astro — a fix may only edit existing files`,
      `deletes ${src}/components/Old.astro — a fix may only edit existing files`,
      `renames ${src}/a.astro → ${src}/b.astro — a fix may only edit existing files`,
      `changes the binary file ${src}/logo.png — a fix may only edit text`,
    ]);
  });
});
