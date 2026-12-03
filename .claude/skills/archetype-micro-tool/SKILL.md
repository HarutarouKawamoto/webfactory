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
