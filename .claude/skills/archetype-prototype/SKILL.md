---
name: archetype-prototype
description: Know-how for clickable PoC prototypes in the webfactory (fake backend, real flow). Use when the archetype is "prototype".
---

# Archetype: prototype (PoC)

**Value:** put an idea in front of people and watch the reaction. The back end is fake on purpose;
what is being tested is the **flow**. Lower performance bar (80), no SEO (served `noindex`), but the
accessibility bar is the same as everywhere: an unusable prototype gives you false feedback.

## Spec

- Pages = the steps of the flow (`/`, `/processing/`, `/result/`).
- Examples walk the flow: action on step 1 → URL is step 2 → … → final content visible.
- Dummy data is part of the spec (put the exact strings the result screen must show).
- A visible "これはプロトタイプです" notice is a good `must`.

## Implementation

- Fake latency with a short, honest progress indicator (`role="progressbar"` with a label), then
  navigate; no real uploads (a file input may be present but nothing leaves the browser).
- Hard-coded dummy results in `src/data/` (it is src — the implementer owns it).
- Every step works with a direct URL load (tests may `goto` any step).
