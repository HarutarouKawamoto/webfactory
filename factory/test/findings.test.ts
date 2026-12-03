import { describe, expect, it } from 'vitest';
import { carryOver, findingsMarker, parseFindingsMarker, type Finding } from '../src/orchestrator/findings.js';
import type { Review } from '../src/orchestrator/prompts.js';

const nameCheck: Finding = {
  severity: 'blocking',
  acceptanceId: 'AC-09',
  message: '登壇者の名前が本文で確かめられていない',
};
const pass = (previous: Review['previous'] = []): Review => ({
  verdict: 'no_objection',
  summary: '問題なし。',
  findings: [{ severity: 'note', message: '細かい提案' }],
  previous,
});

describe('blocking findings are sticky', () => {
  it('a reviewer that forgets an earlier blocking finding cannot pass the spec', () => {
    const r = carryOver(pass([]), [nameCheck]);
    expect(r.verdict).toBe('request_changes');
    expect(r.findings[0]).toMatchObject({ severity: 'blocking', acceptanceId: 'AC-09' });
    expect(r.findings[0]!.message).toContain('（前回から未解消）');
  });

  it('an explicit "unresolved" keeps the veto', () => {
    const r = carryOver(pass([{ index: 1, status: 'unresolved', evidence: '例がない' }]), [nameCheck]);
    expect(r.verdict).toBe('request_changes');
  });

  it('"resolved" with evidence lets the reviewer verdict stand', () => {
    const review = pass([{ index: 1, status: 'resolved', evidence: 'AC-09 に text「森下 遥」' }]);
    expect(carryOver(review, [nameCheck])).toBe(review);
  });

  it('no carried findings: the review is untouched', () => {
    const review = pass();
    expect(carryOver(review, [])).toBe(review);
  });
});

describe('the PR body records blocking findings for the next review', () => {
  it('round-trips, drops notes and the "still unresolved" prefix, survives --> in a message', () => {
    const review = carryOver(pass([]), [{ ...nameCheck, message: 'a --> b <c>' }]);
    const body = `## Spec\n\ntext\n\n${findingsMarker(review)}\n\n<details>…</details>`;
    expect(parseFindingsMarker(body)).toEqual([{ ...nameCheck, message: 'a --> b <c>' }]);
  });

  it('a body without the marker (or a broken one) carries nothing', () => {
    expect(parseFindingsMarker('## old PR body')).toEqual([]);
    expect(parseFindingsMarker('<!-- webfactory:review-blocking [oops -->')).toEqual([]);
  });
});
