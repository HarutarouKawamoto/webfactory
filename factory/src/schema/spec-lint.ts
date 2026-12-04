import type { Brief } from './brief.js';
import type { AcceptanceCriterion, Expectation, Spec, Step, Target } from './spec.js';

/**
 * Spec lint: deterministic checks for the mistakes the AI spec review kept vetoing
 * (spec PRs #4, #11, #15, #19). It runs where traceability runs (`parseSpec` with a brief), so a
 * finding goes back to the spec AI through the cheap schema-fix loop *before* the AI review, and
 * the CI `spec-schema` gate reaches the same verdict.
 *
 * Errors block. Warnings are hints for the reviewer: the pattern is often, not always, a gap.
 */
export interface SpecLint {
  errors: string[];
  warnings: string[];
}

/** Musts about the first screen: proving them needs an `inViewport` expectation. */
const FIRST_SCREEN = /最初の画面|ファーストビュー|スクロールせず|above the fold|first screen/i;
/** Musts about something that opens and closes: proving them needs both states. */
const TOGGLE = /開閉|開いて閉じ|開け閉め|折りたた|アコーディオン|トグル|toggle|collaps/i;

const INTERACTIONS = new Set<Step['action']>(['fill', 'click', 'select', 'check']);

const targetKey = (t: Target) => ('text' in t ? `text「${t.text}」` : `${t.role}「${t.name}」`);
const ids = (acs: AcceptanceCriterion[]) => acs.map((a) => a.id).join(', ');

/** An expectation that shows something (as opposed to `hidden`). */
const showsSomething = (e: Expectation) => 'target' in e && ('visible' in e || 'text' in e || 'inViewport' in e);

export function lintSpec(spec: Spec, brief: Brief): SpecLint {
  const errors: string[] = [];
  const warnings: string[] = [];
  const covering = (must: string) => spec.acceptance.filter((a) => a.covers.includes(must));

  for (const must of brief.must) {
    const acs = covering(must);
    if (!acs.length) continue; // traceability reports it

    // A. "最初の画面で…" must be measured, not assumed.
    if (FIRST_SCREEN.test(must) && !acs.some((a) => a.expect.some((e) => 'inViewport' in e))) {
      errors.push(
        `must "${must}" is about the first screen, but none of its examples (${ids(acs)}) checks ` +
          '`inViewport`: add one on the tight element (h1, the named region, the CTA).',
      );
    }

    // B. A toggle must prove both directions: one click shows, the second click hides (or the reverse).
    if (TOGGLE.test(must)) {
      const clickedTwice = acs.some((a) => {
        const counts = new Map<string, number>();
        for (const s of a.steps)
          if (s.action === 'click') counts.set(targetKey(s.target), (counts.get(targetKey(s.target)) ?? 0) + 1);
        return [...counts.values()].some((n) => n >= 2) && a.expect.some((e) => 'hidden' in e || showsSomething(e));
      });
      const bothStates =
        acs.some((a) => a.steps.some((s) => s.action === 'click') && a.expect.some(showsSomething)) &&
        acs.some((a) => a.expect.some((e) => 'hidden' in e));
      if (!clickedTwice || !bothStates) {
        errors.push(
          `must "${must}" opens and closes, but its examples (${ids(acs)}) do not prove both states: ` +
            'add one example where a click shows the content (visible/text) and one where clicking the same ' +
            'control a second time hides it (hidden).',
        );
      }
    }

    // C. An interaction proven on one A/B variant must be proven on every variant.
    if ((spec.variants?.length ?? 0) >= 2) {
      const variantPaths = spec.variants!.map((v) => v.path);
      const interactive = acs.filter(
        (a) => variantPaths.includes(a.page) && a.steps.some((s) => INTERACTIONS.has(s.action)),
      );
      if (interactive.length) {
        const missing = variantPaths.filter((vp) => !interactive.some((a) => a.page === vp));
        if (missing.length) {
          errors.push(
            `must "${must}" is exercised by clicking/typing only on ${[...new Set(interactive.map((a) => a.page))].join(', ')} ` +
              `(${ids(interactive)}): add an interactive example on ${missing.join(', ')} too — each variant is its own page.`,
          );
        }
      }
    }
  }

  // Inputs: every field the user types into has an error or boundary example (spec-by-example #2).
  const fields = new Map<string, Set<string>>(); // field -> start pages of the examples that fill it
  for (const a of spec.acceptance) {
    for (const s of a.steps) {
      if (s.action !== 'fill') continue;
      const key = targetKey(s.target);
      fields.set(key, (fields.get(key) ?? new Set()).add(a.page));
    }
  }
  const edge = spec.acceptance.filter((a) => a.kind !== 'normal');
  for (const [field, pages] of fields) {
    const proven = edge.some((a) => {
      const filled = a.steps.filter((s) => s.action === 'fill');
      // Filling the field with an edge value, or leaving every field of the page empty.
      return filled.some((s) => targetKey(s.target) === field) || (filled.length === 0 && pages.has(a.page));
    });
    if (!proven) {
      errors.push(
        `input ${field} has no error or boundary example: add one that fills it with an edge value ` +
          '(0, empty, negative, the maximum, not a number) and shows the result or the error.',
      );
    }
  }

  // E. A landmark checked only by its name: an aria-label alone satisfies it, with no content behind it.
  // Any example that checks its content (its text, or a heading/text carrying the name) backs it.
  const allExpectations = spec.acceptance.flatMap((a) => a.expect);
  for (const a of spec.acceptance) {
    for (const e of a.expect) {
      if (!('target' in e) || 'text' in e.target) continue;
      const t = e.target;
      if (!['article', 'region'].includes(t.role) || !('visible' in e || 'inViewport' in e)) continue;
      const backed = allExpectations.some(
        (o) =>
          'target' in o &&
          (('text' in o && targetKey(o.target) === targetKey(t)) ||
            ('role' in o.target && o.target.role === 'heading' && o.target.name === t.name) ||
            ('text' in o.target && o.target.text === t.name)),
      );
      if (!backed) {
        warnings.push(
          `${a.id}: ${targetKey(t)} is checked by its name only — an aria-label on an empty element passes. ` +
            'Also check its content (text, a heading with that name, or a value inside it).',
        );
      }
    }
  }

  return { errors, warnings };
}
