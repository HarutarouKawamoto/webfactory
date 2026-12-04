---
name: site-design
description: Visual design principles, anti-slop rules, and self-verification workflow for all webfactory sites. Use during implementation.
---

# Site Design (Anti-AI-Slop)

**Goal:** Produce distinct, intentional interfaces that match the brief's `tone` and `audience`—never generic Tailwind defaults.

## Hard Constraints

- **The spec and the locked tests win.** Every rule below is a default for what the spec leaves open. Never
  change a role, an accessible name, a count or an initial state the tests check in order to follow a
  design rule here.
- **No external assets:** No web fonts, no external CSS/JS/images (blocked by CSP).
- **Write scope:** Edit `sites/<id>/src/` only. Do not touch `public/` (favicon, etc.).
- **What the factory already adds** (its build step, `factory/astro/site-basics.mjs`): the per-site favicon,
  `robots.txt`, `sitemap.xml`, the canonical link and OG/Twitter tags from each page's `<title>` and
  description, and a plain `404.html`. Your part: a unique `<title>` and description on every page. A
  designed 404 is welcome — write `src/pages/404.astro` (it replaces the plain one); tags you write
  yourself are never overwritten.
- **Accessibility:** Maintain WCAG AA contrast (4.5:1 normal text, 3:1 large text/UI) on all surfaces.
- **No cross-site copying:** Never read or copy components/styles from other `sites/<other-id>/` directories.

## Design System via `@theme`

Define all brand tokens in `src/styles/global.css` using Tailwind 4 `@theme` before writing components:

- **Palette:** 1 base surface, 1 elevated surface, 1 primary ink, 1 muted ink, 1 intentional accent. **Ban default Tailwind `indigo-*` / `blue-*` as primary accents** unless the brief explicitly requests them.
- **Typography (System Fonts Only):** Choose a font stack that fits the tone:
  - Editorial / Craft: `ui-serif, "Hiragino Mincho ProN", "Yu Mincho", Georgia, serif` for headings.
  - Technical / Data: `ui-monospace, SFMono-Regular, Menlo, monospace` + `tabular-nums` for numbers/metadata.
  - Clean UI: `system-ui, -apple-system, "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif`.
- **Hierarchy:** Use strong scale jumps (e.g., hero `clamp(2rem, 5vw, 3.5rem)` vs body `1rem`), tight heading tracking (`-0.02em`), and generous line-height (`1.6`–`1.75`) for Japanese prose.

## Anti-Slop Rules (Avoid These Patterns)

- **No uniform card grids:** Do not wrap everything in `bg-white rounded-xl border shadow-sm` cards. Use hairlines (`border-t`), background tone shifts, or asymmetric grids instead.
- **No raw `<dl>` dumps:** Never render key-value data as flat, unstyled two-column text lists. Promote key values (price, status, date) to badges, large numerals, or tags.
- **No single-character orphan wraps:** Prevent awkward Japanese/Katakana breaks (e.g., `ベルガモッ` / `ト`) by giving text columns enough width or using `text-wrap: balance` / `break-keep` where appropriate.
- **No bare 1-letter circle avatars:** Replace generic initial circles with geometric inline SVGs, typographic monograms, or structured metadata blocks.
- **Always frame the page:** Include an appropriate `<header>` and `<footer>` (unless `prototype` app shell) so the page feels complete.

## Graphics: Draw It, Don't Just Write It (Inline SVG)

A page made only of text and boxes reads as a template. Wherever the content has **numbers, levels,
categories, steps or a mood**, draw it as an inline `<svg>` written in the component:

- **Charts** from data the page already has: bars, a 5-step meter, a radial gauge, a sparkline, a timeline.
  Compute them from the data (Astro frontmatter or island state) — never hard-code a shape that can drift
  from the numbers.
- **Badges and stamps**: status, category, "new", price tags, ranks — shapes, not just colored text.
- **Decorative graphics**: a hero motif or composition from the brand's world (e.g. a receipt edge, coffee
  beans, a stage spotlight), section dividers, background patterns, simple pictograms.

Rules (the gates check most of them):

- **Inline only**: write the `<svg>` in `.astro` / `.tsx`. No external files or URLs, no `<script>` and no
  `on*=` attributes (the CSP and the security gate block them), no `<foreignObject>`.
- **Colors from the theme**: `currentColor` or `var(--color-…)` from `@theme`, so contrast and dark surfaces
  stay consistent.
- **Accessibility**: decorative → `aria-hidden="true" focusable="false"`; meaningful (a chart) →
  `role="img"` and an `aria-label` that states the value in words.
- **Never move tested text into SVG**: the value a test reads stays in HTML text (the SVG sits next to it).
  SVG `<text>` counts as element text and can break whole-text checks.
- **Fit the phone**: `viewBox` + `width="100%"` (or a max width); nothing may overflow at 375px.
- **Stay light**: a few KB per graphic; reuse one symbol instead of repeating long paths (Lighthouse).

## Self-Visual Check (Before Gate Submission)

The implement stage may run only `npx astro check --root sites/<id>`: you cannot build, serve or take
screenshots. After `astro check` passes, audit the source (markup, classes, `global.css`) instead:

1. Walk through both the desktop (`1280x720`) and the mobile (`375px`) layout from the classes you wrote
   (`sm:` / `md:` breakpoints, fixed widths, `min-w-*`, long unbroken strings).
2. Check 4 points and refine **once** (max 1 polish pass):
   - Above-the-fold clarity (primary value visible at `1280x720` and `375px`).
   - Zero horizontal overflow at `375px` (the `basics` gate fails the PR otherwise).
   - Visual hierarchy (primary action/number stands out immediately).
   - No awkward orphan line-breaks or cramped padding.
