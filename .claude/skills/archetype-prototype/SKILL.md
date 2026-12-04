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
- **Records with detail screens** (meetings, orders, tickets) go in `data`: declare the collection
  (`key` = the slug field, `minEntries` = what the brief's `content` asks for) and write
  `spec/data/<collection>.json`. Detail pages are `/<collection>/[key]/` (e.g. `/meetings/[id]/`);
  examples use a concrete key (`/meetings/m-01/`). The human approves the amount and the realism of the
  dummy data in the spec PR — make it rich enough to feel real (dates, people, several lines each).
- A visible "これはプロトタイプです" notice is a good `must`.

## Implementation

- Fake latency with a short, honest progress indicator (`role="progressbar"` with a label), then
  navigate; no real uploads (a file input may be present but nothing leaves the browser).
- Dummy records declared in the spec: import them from `spec/data/` (read-only, like a catalog); the
  `[key]` page stub already wires `getStaticPaths`. Never copy them into `src/`.
- Anything else the screens need (fake progress steps, UI-only state) lives in `src/data/` (it is
  src — the implementer owns it).
- Every step works with a direct URL load (tests may `goto` any step).

## Design

- **Aesthetic:** Functional SaaS workspace—clear information density, obvious active states, crisp borders.
- **App shell:** Use a distinct top bar or sidebar navigation with clear `aria-current="page"` active styling; keep the "dummy data / prototype" banner slim and unobtrusive.
- **Rich list items:** Never render a bare list of underlined links. Show scannable metadata per row/card (date, participant count/chips, 1-line summary snippet, or open ToDo badge).
- **Empty & interactive states:** Provide clear visual feedback for filters, checkboxes, and detail views so the prototype feels genuinely operable.
- **Framing:** App-style `<header>` (no marketing footer needed; a subtle prototype disclaimer bar is enough).
