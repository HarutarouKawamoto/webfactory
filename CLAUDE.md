# webfactory — constitution

This repository is a **factory that builds websites**, not a website. Every AI session here is one
station on a line. Read this before acting; the hooks enforce the parts that must not be broken.

## Ownership (the one rule everything follows)

| Owner             | Owns                                                                | Changed via                                                        |
| ----------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Human             | intent: `briefs/`, `sites/<id>/spec/`, `sites/<id>/tests/`          | a **spec PR** the human merges                                     |
| Factory code      | the mold: generated config, headers, generated tests, gates, policy | the generator / factory PRs                                        |
| Implementation AI | `sites/<id>/src/` only                                              | an **implementation PR** that auto-merges when every gate is green |

Humans approve _intent_; machines approve _implementation_. Nobody edits a test to make it pass.

## Stations (`FACTORY_STAGE`, set by the orchestrator for every AI stage)

`spec` → `test` → `spec-review` (veto only) → _human merges_ → `implement` ⇄ CI gates → auto-merge.
Unset = `dev` (a person working on the factory): may change `factory/`, `.claude/`, docs — never a site.
The write scope of each stage lives in `factory/policy/stages.json` and is enforced by
`.claude/hooks/guard-write.mjs` locally and by the `region` gate in CI.

## Why the hooks exist

Instructions in this file are requests. The rules that would be expensive to break — write scope,
the implementation stage's single allowed command, per-file lint — are **hooks**, so they hold even
when a model forgets or is wrong. If a hook blocks you, it is working: stop and explain instead of
looking for a way around it.

## Conventions

- TypeScript everywhere, ESM, Node ≥ 22. Run the factory with `npm run factory -- <command>`.
- Generated sites: Astro 7 + Tailwind 4 + Preact islands, static output, deployed to Cloudflare Pages.
- All sites and brands are fictional. Never use a real company's name or marks.
- Metrics are computed from GitHub history (CI bot comments, label events), never self-reported.
