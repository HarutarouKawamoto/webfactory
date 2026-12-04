export type GateName =
  | 'region'
  | 'spec-schema'
  | 'generated'
  | 'static'
  | 'unit'
  | 'build'
  | 'red-check'
  | 'acceptance'
  | 'a11y'
  | 'security'
  | 'basics'
  | 'diff-budget'
  | 'lighthouse';

export type GateStatus = 'pass' | 'fail' | 'skip';

export interface GateResult {
  name: GateName;
  status: GateStatus;
  durationMs: number;
  summary: string;
  /** Log excerpt / findings handed to the repair stage when the gate fails. */
  details?: string;
  /** A failure the implementation stage must NOT try to repair (e.g. tampering): escalate at once. */
  repairable?: boolean;
  metrics?: Record<string, unknown>;
}

/** fix: a live site's regen failed; the implementation AI makes a small, budgeted src change on top. */
export type PrKind = 'spec' | 'implement' | 'regen' | 'fix';

export interface GateReport {
  site: string;
  kind: PrKind;
  commit: string | null;
  startedAt: string;
  finishedAt: string;
  passed: boolean;
  firstFailure: GateName | null;
  gates: GateResult[];
}

export interface GateContext {
  site: string;
  kind: PrKind;
  /** Git ref the PR will merge into; null when running outside a PR (local smoke run). */
  base: string | null;
}
