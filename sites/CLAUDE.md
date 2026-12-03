# Generated sites — coding rules

Applies to everything under `sites/<id>/`. Stack: Astro 7 (static), Tailwind 4, Preact islands.

- `spec/` and `tests/` are **read-only** for implementation: the approved contract.
- `astro.config.mjs`, `tsconfig.json`, `public/_headers` are generated — do not edit.
- Semantic HTML first; one `<h1>`; every control labelled; AA contrast; visible focus styles.
- Static by default; hydrate only interactive islands (`client:load`, `client:visible`).
- Every `<img>` has `width`, `height` and `alt`. No web fonts, no third-party scripts or styles.
- No `innerHTML`, `eval`, inline `on*=` handlers — the CSP (Astro `security.csp`) blocks them.
- UI copy in Japanese; numbers via `Intl.NumberFormat('ja-JP')`.
- **Tests match an element's whole text.** Name live regions with `aria-label` and put only the value
  inside: `<output role="status" aria-label="合計コスト">15,000円</output>`,
  `<p role="alert" aria-label="入力エラー">参加人数は…</p>`. Visible headings/labels go _outside_ the
  element; a heading inside it (`<div role="alert"><h2>入力エラー</h2>…`) fails `toHaveText`.
- Shared Playwright fixture: `factory/testing/fixtures.ts` — any console error fails a test.
