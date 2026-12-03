---
name: repair-playbook
description: Maps each webfactory CI gate failure (static, unit, build, security, acceptance, a11y, lighthouse) to likely causes and fixes inside src/. Use in implementation repair rounds.
---

# Repair playbook

Fix the **first** failing gate only; later gates did not run. Keep the diff small.

## static (astro check / ESLint)

- `Type 'string' is not assignable to type 'undefined'` on an attribute → that element does not take
  the attribute in Preact's JSX types (e.g. `role` on `<dd>`); use the semantic element instead (`<output>`).
- ESLint `no-restricted-syntax innerHTML` → render with JSX / `textContent`.

## unit (worked examples)

- Compare the failing example's args/expected value with your formula; check rounding
  (`Math.round` vs `Math.floor`) and the exact `Error` message for `throws` examples.

## build

- Import path typos (case-sensitive on CI's Linux!), missing `getStaticPaths` on `[param]` pages.

## security

- Third-party `<script src>` / stylesheet → remove; everything must be self-hosted.
- Inline `on*=` handlers → move to a `<script>` or a Preact island.

## acceptance (Playwright + console guard)

- `strict mode violation … resolved to 2 elements` → two elements share a role+name; make names distinct
  or give the right element the exact accessible name the test uses.
- `waiting for getByRole(...)` timeout → the element is missing, has another role, or its accessible
  name differs (check `aria-label`, `<label for>`, visible text).
- `toHaveText` failed with `Expected: "0円"` and `Received: "入力エラー0円"` (or extra words) → the element's
  whole text must equal the value. Move headings/labels outside it; name it with `aria-label`.
- `console.error` / uncaught errors → fix the script error; never swallow it with try/catch-and-ignore.

## a11y (axe, serious/critical)

| Rule                                        | Fix                                            |
| ------------------------------------------- | ---------------------------------------------- |
| `image-alt`                                 | meaningful `alt`, or `alt=""` if decorative    |
| `label`                                     | `<label for>` or `aria-label` on every control |
| `color-contrast`                            | darker text / lighter background (AA 4.5:1)    |
| `button-name` / `link-name`                 | visible text or `aria-label`                   |
| `landmark-one-main`, `page-has-heading-one` | one `<main>`, one `<h1>`                       |

## lighthouse (median of 3, mobile)

| Audit                                       | Fix                                                           |
| ------------------------------------------- | ------------------------------------------------------------- |
| `total-blocking-time`, `bootup-time`        | remove long synchronous work; hydrate less (`client:visible`) |
| `cumulative-layout-shift`, `unsized-images` | `width`/`height` on every `<img>`; reserve space              |
| `render-blocking-resources`                 | no sync scripts in `<head>`; let Astro bundle scripts         |
| `largest-contentful-paint`                  | make the hero static text/CSS, not a JS-rendered element      |
| `meta-description`, `document-title`        | unique, descriptive values per page                           |
| `color-contrast` (a11y category)            | see a11y above                                                |
