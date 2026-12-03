# Generated sites — coding rules

Applies to everything under `sites/<id>/`. Stack: Astro 7 (static), Tailwind 4, Preact islands.

- `spec/` and `tests/` are **read-only** for implementation: the approved contract.
- `astro.config.mjs`, `tsconfig.json`, `public/_headers` are generated — do not edit.
- Semantic HTML first; one `<h1>`; every control labelled; AA contrast; visible focus styles.
- Static by default; hydrate only interactive islands (`client:load`, `client:visible`).
- Every `<img>` has `width`, `height` and `alt`. No web fonts, no third-party scripts or styles.
- No `innerHTML`, `eval`, inline `on*=` handlers — the CSP (Astro `security.csp`) blocks them.
- UI copy in Japanese; numbers via `Intl.NumberFormat('ja-JP')`.
- Shared Playwright fixture: `factory/testing/fixtures.ts` — any console error fails a test.
