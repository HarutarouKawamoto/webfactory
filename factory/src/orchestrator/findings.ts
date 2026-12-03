import type { Review } from './prompts.js';

/**
 * Blocking findings are sticky. An LLM reviewer can pass the same spec it vetoed a round earlier
 * (it simply misses the problem the second time), so every blocking finding is carried into the
 * next review, which must answer each one. Whether an unanswered or unresolved finding still
 * blocks is decided here, in code — not by the reviewer.
 */

export type Finding = Review['findings'][number];

/** Fold the reviewer's answers on the carried findings into its verdict. Pure. */
export function carryOver(review: Review, carried: Finding[]): Review {
  if (carried.length === 0) return review;
  const answers = new Map((review.previous ?? []).map((a) => [a.index, a]));
  const unresolved = carried.filter((_, i) => answers.get(i + 1)?.status !== 'resolved');
  if (unresolved.length === 0) return review;
  return {
    ...review,
    verdict: 'request_changes',
    summary: `前回までの blocking 指摘のうち ${unresolved.length} 件が未解消（または未回答）のため差し戻し。${review.summary}`,
    findings: [
      ...unresolved.map((f) => ({ ...f, severity: 'blocking' as const, message: `（前回から未解消）${f.message}` })),
      ...review.findings,
    ],
  };
}

const MARKER = 'webfactory:review-blocking';

/** Hidden PR-body line that records the blocking findings for the next `factory review`. */
export function findingsMarker(review: Review): string {
  const blocking = review.findings
    .filter((f) => f.severity === 'blocking')
    .map((f) => ({ ...f, message: f.message.replace(/^（前回から未解消）/, '') }));
  // \u003c / \u003e keep the JSON from closing the HTML comment early.
  const json = JSON.stringify(blocking).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
  return `<!-- ${MARKER} ${json} -->`;
}

/** The blocking findings recorded in a spec PR body; [] when there are none or the body predates them. */
export function parseFindingsMarker(body: string): Finding[] {
  const m = body.match(new RegExp(`<!-- ${MARKER} (\\[.*?\\]) -->`, 's'));
  if (!m) return [];
  try {
    const parsed: unknown = JSON.parse(m[1]!);
    return Array.isArray(parsed)
      ? parsed.filter(
          (f): f is Finding => typeof f === 'object' && f !== null && typeof (f as Finding).message === 'string',
        )
      : [];
  } catch {
    return [];
  }
}
