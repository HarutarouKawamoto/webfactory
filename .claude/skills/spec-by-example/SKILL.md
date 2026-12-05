---
name: spec-by-example
description: How to write a webfactory spec.json whose acceptance criteria are concrete examples the generator can turn into tests. Use when writing or fixing sites/<id>/spec/spec.json.
---

# Spec by example

The schema is `factory/src/schema/spec.ts`. The generator (`factory/src/generator/tests.ts`) turns
each acceptance example into one Playwright test, line for line. Write examples you would be happy
to see as tests.

## The spec lint (runs before the AI review)

`factory validate` and the `spec-schema` gate reject — and send back to you — a spec where:
a "最初の画面" must has no `inViewport` example; an "開閉" must does not prove both states (one click
shows, clicking the same control again hides); a must exercised by clicking/typing on one A/B variant
is not exercised on every variant; a field you `fill` has no `error`/`boundary` example (filling it with
an edge value, or an example that fills nothing on that page). It only _warns_ when a `region`/`article`
is checked by its name alone (an `aria-label` on an empty element passes): check its content too.

## Example anatomy

```json
{
  "id": "AC-03",
  "title": "参加人数に0を入れると、エラーが表示され金額は出ない",
  "kind": "error",
  "covers": ["不正な入力ではエラーを出す"],
  "page": "/",
  "steps": [
    { "action": "fill", "target": { "role": "spinbutton", "name": "参加人数" }, "value": "0" },
    { "action": "click", "target": { "role": "button", "name": "計算する" } }
  ],
  "expect": [
    { "target": { "role": "alert", "name": "入力エラー" }, "text": "参加人数は1人以上で入力してください" },
    { "target": { "role": "status", "name": "会議コスト" }, "hidden": true }
  ]
}
```

## Checklist

1. Each `must` from the brief appears verbatim in ≥1 `covers`.
2. Every input field has ≥1 `error` or `boundary` example (0, empty, negative, max, non-numeric).
3. Expectations are specific: prefer `text` with the exact formatted value over `visible`.
   An empty page must not be able to satisfy any example (the CI "red check" enforces this).
   `text` is a **whole-text** match (whitespace-normalised): write the element's full text, e.g. `"0円"`,
   so a wrong `"250円"` fails. Add `"contains": true` only for long prose where a phrase is the point.
   Text targets (`{ "text": … }`) are exact too; `"exact": false` opts out. Keep the element tight
   (the `status` holds just `15,000円`, its label lives outside) so whole-text matching stays natural.
4. Names: role + exact accessible name. Pick distinct names (`会議コスト` / `1分あたりのコスト`).
   Inputs: `textbox` (text), `spinbutton` (`type=number`), `combobox` (select), `checkbox`, `radio`.
   Live results: `status`; errors: `alert`.
5. Numbers in Japanese UI: write the exact string the user sees (`15,000円`). The implementer will
   match it with `toLocaleString('ja-JP')`.
6. Micro-tools: put the pure calculation in `logic` with ≥2 worked examples per function, including a
   `throws` example for invalid input. These become unit tests. A generic function declares its type
   parameters first — `"<T>(items: T[], randoms: number[]) => T[]"`; a bare `T` without `<T>` does
   not compile.
7. Catalogs: declare `data` (fields, `key` for the slug, `minEntries`) and write the entries file;
   dynamic pages use `/products/[slug]/` and examples use a concrete slug.
8. Landing pages with variants: one page per variant (`/a/`, `/b/`) and a `variants` entry each.
9. **Boundaries that tell right from wrong.** A boundary value must give a different result under the
   wrong rule: for "1円未満は四捨五入" use an input whose exact result ends in .5 or above (rounding and
   truncating disagree), not one that is already whole. Ask: _which plausible wrong implementation would
   also pass this value?_ — if one would, pick another value.
10. **One example per choice.** When a filter or select has a short, fixed list of choices (浅煎り・中煎り・
    深煎り), every choice appears in at least one example; a choice no example uses can be missing or
    mislabelled and still pass.
11. Prefer 5–10 examples. More is not better; sharper is better.
12. **Never delegate a must to "extra tests" or prose.** Extra tests are written by another stage and
    may not exist; only examples are guaranteed tests. If a must says where or when something appears,
    express it with an expectation:
    - "最初の画面で / above the fold" → `{ "target": …, "inViewport": true }` — the element is wholly
      inside the first 1280×720 screen without scrolling. Target the tight element (the `h1`, the
      `region「開催概要」`, the CTA link), not a tall section that could legitimately overflow.
    - "スマホで / on a phone" → add `"viewport": "mobile"` to the example: it runs on a 375×812 screen,
      and every expectation (including `inViewport`) is judged there. Use it when the brief's audience is
      mostly on phones or a must is about the phone layout; keep a desktop example for the same must
      unless the brief is phone-only.
    - "開いて閉じる" (toggles) → assert both states: after the 1st click the answer is `visible`, after the
      2nd it is `hidden`. Checking only the end state lets a dead button pass.
      If a must truly cannot be expressed with the schema, say so in your final summary instead of
      writing a note that a test will check it later.
