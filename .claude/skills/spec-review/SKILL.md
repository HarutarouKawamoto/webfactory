---
name: spec-review
description: Checklist for the AI first-pass review of a webfactory spec PR (veto only). Use in the spec-review stage.
---

# Spec review checklist

Ask of every example: _could a wrong or empty site still pass this?_

| Check        | Blocking when                                                             |
| ------------ | ------------------------------------------------------------------------- |
| Traceability | a `must` is listed in `covers` but the example does not actually prove it |
| Inputs       | a user-editable input has no `error` or `boundary` example                |
| Specificity  | an expectation is only `visible` where an exact `text` was possible       |
| Consistency  | two examples demand incompatible results on the same page/state           |
| Locators     | a role/name pair could match more than one element, or uses a vague name  |
| Logic        | a function's examples disagree with each other or with the UI examples    |
| Scope        | an example tests something the brief never asked for (scope creep)        |

Output (structured): `verdict` = `request_changes` if any blocking finding, else `no_objection`;
`summary` in 2–3 Japanese sentences for the human; `findings` with AC ids.
