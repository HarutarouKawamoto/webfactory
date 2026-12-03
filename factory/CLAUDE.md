# Working on the factory itself

You are changing the line, not a product. A bug here affects every site, so:

- **Run `npm test` and `npm run factory -- golden` before proposing a change.** `golden` installs a
  known-good fixture site, checks the spec gates (tests must be red on the scaffold) and the
  implementation gates (all green on the known-good code). If golden fails, the factory regressed.
- Gates are deterministic code. Never put an LLM call inside a gate's pass/fail decision.
- The generator must stay a pure function of `spec.json` (byte-identical output; CI diffs it).
- `factory/policy/stages.json` is the single source of truth for write scopes — hooks and the CI
  region gate both read it. Change it there, add a case to `factory/test/policy.test.ts`.
- Map: `src/schema` (contracts) · `src/generator` (mold) · `src/gates` (quality gates) ·
  `src/orchestrator` (AI stages, PRs, repair loop) · `src/chaos` (fault injection) · `src/metrics`.
