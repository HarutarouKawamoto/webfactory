---
name: archetype-micro-tool
description: Know-how for single-purpose calculators, converters, quizzes and generators in the webfactory (no backend). Use when the archetype is "micro-tool".
---

# Archetype: micro-tool

**Value:** one job, instantly, in the browser. The calculation is the product, so it is specified
as pure functions with worked examples (`logic`) and unit-tested separately from the UI.

## Spec

- `logic.module` + functions with TypeScript signatures and ≥2 examples each, one `throws`.
- UI examples: valid input → formatted result (`status`), invalid input → `alert`, reset/clear if any.
- Decide formatting in the spec (`15,000円`, `1分あたり 250円`) so tests and UI agree.

## Implementation

- `src/lib/<module>.ts`: pure, dependency-free, exported exactly as the signature says. Throw
  `Error` with the message text the spec's `throws` example expects.
- One Preact island (`src/components/*.tsx`, `client:load`) for the form; everything else static.
- `<form>` with `<label for>` on every input; `inputmode="numeric"` / `type="number"` + `min` where
  sensible; results in `<output aria-label="…">` (role `status`) and errors in `role="alert"`.
- Validate on submit and on input; never show `NaN` or `Infinity`.
- Format with `Intl.NumberFormat('ja-JP')`.

## Design

- **Aesthetic:** Precision instrument—compact, tactile, zero decorative fluff.
- **Instant feedback:** Pre-populate sensible default values on load so the result panel is alive immediately (avoid an empty placeholder box) — only when the spec does not define an empty initial state; if an example expects no result before input, keep that state and make it feel intentional instead.
- **Numbers first:** Style outputs with `font-variant-numeric: tabular-nums` and high contrast; make the primary calculated value the largest element on screen.
- **Mobile ergonomics:** Keep inputs and live result within a tight vertical flow so the user sees the output without excessive scrolling at `375px`.
- **Framing:** Minimal header (tool name + 1-line purpose) and a compact 1-line footer (formula note / fictional disclaimer). No hamburger menu.
