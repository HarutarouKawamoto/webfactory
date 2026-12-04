---
name: spec-review
description: Checklist for the AI first-pass review of a webfactory spec PR (veto only). Use in the spec-review stage.
---

# Spec review checklist

Ask of every example: _could a wrong or empty site still pass this?_

The spec lint has already passed (see the spec-by-example skill): first-screen musts use `inViewport`,
toggles prove both states, A/B interactions run on every variant, and every typed-into input has an
error/boundary example. **Do not re-raise those.** Spend the review on what a lint cannot judge:

| Check        | Blocking when                                                                                   |
| ------------ | ----------------------------------------------------------------------------------------------- |
| Traceability | a `must` is listed in `covers` but the example does not actually prove it                       |
| Boundaries   | a boundary value gives the same result under a plausible wrong rule (round vs truncate vs ceil) |
| Choices      | a short fixed list of choices (filter, select) has a choice no example uses                     |
| Lint warning | a warning in the prompt (name-only `region`/`article`) really lets an empty element pass        |
| Specificity  | an expectation is only `visible` where an exact `text` was possible                             |
| Consistency  | two examples demand incompatible results on the same page/state           |
| Locators     | a role/name pair could match more than one element, or uses a vague name  |
| Logic        | a function's examples disagree with each other or with the UI examples    |
| Scope        | an example tests something the brief never asked for (scope creep)        |

Output (structured): `verdict` = `request_changes` if any blocking finding, else `no_objection`;
`summary` in 2–3 Japanese sentences for the human; `findings` with AC ids.

## Earlier blocking findings (carried over)

When the prompt lists earlier blocking findings, answer **each** in `previous` by its number.
`resolved` needs evidence in the current files (AC id + the expectation that now proves it); a finding
you cannot confirm is `unresolved`. The factory keeps the veto for any unresolved or unanswered one, so
do not re-raise them in `findings` — list only new problems there.

## Extra tests

Read `tests/extra/` too: a test no correct site can pass (e.g. `locator('dt', { has: page.locator('dt') })`,
which looks for a `dt` inside a `dt`) is **blocking** — the red check cannot catch it and it will block
the implementation after every repair.
