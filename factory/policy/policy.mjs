// Policy engine shared by the local Hooks (.claude/hooks/*.mjs) and the CI region gate.
// Plain ESM with no dependencies so a Hook can import it without a build step.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

/** @typedef {{ write: string[], deny?: string[], bash: string[] }} StagePolicy */

/** @returns {{ stages: Record<string, StagePolicy>, pullRequests: Record<string, { allow: string[] }>, generatedFiles: string[] }} */
export function loadPolicy() {
  return JSON.parse(readFileSync(path.join(here, 'stages.json'), 'utf8'));
}

export const SITE_ID = /^[a-z0-9][a-z0-9-]{1,40}$/;

/** Convert a small glob (`**`, `*`) into a RegExp anchored on a POSIX path. */
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      // `**/` matches zero or more directories; a trailing `**` matches everything.
      if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
    } else if (c === '*') {
      re += '[^/]*';
    } else {
      re += c.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${re}$`);
}

export function matchesAny(relPath, globs) {
  return globs.some((g) => globToRegExp(g).test(relPath));
}

/** Fill `{site}` in a pattern. A missing/invalid site never matches anything. */
export function expand(patterns, site) {
  return patterns
    .map((p) => (p.includes('{site}') ? (site && SITE_ID.test(site) ? p.replaceAll('{site}', site) : null) : p))
    .filter((p) => p !== null);
}

/**
 * Turn an absolute or relative path into a POSIX path relative to the repo root.
 * Returns null when the path escapes the repository.
 */
export function toRepoPath(filePath, repoRoot) {
  const abs = path.resolve(repoRoot, filePath);
  const rel = path.relative(repoRoot, abs);
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return rel.split(path.sep).join('/');
}

/**
 * Decide whether `stage` may write `filePath`.
 * Unknown stages fail closed.
 * @returns {{ allowed: boolean, reason: string }}
 */
export function checkWrite({ stage, site, filePath, repoRoot, policy = loadPolicy() }) {
  const rule = policy.stages[stage];
  if (!rule) return { allowed: false, reason: `unknown FACTORY_STAGE "${stage}" (fail-closed: all writes denied)` };
  const rel = toRepoPath(filePath, repoRoot);
  if (rel === null) return { allowed: false, reason: `${filePath} is outside the repository` };
  const deny = expand(rule.deny ?? [], site);
  if (matchesAny(rel, deny)) {
    return { allowed: false, reason: `stage "${stage}" may not write ${rel} (denied by ${deny.join(', ')})` };
  }
  const allow = expand(rule.write, site);
  if (matchesAny(rel, allow)) return { allowed: true, reason: 'ok' };
  return {
    allowed: false,
    reason: allow.length
      ? `stage "${stage}" may only write ${allow.join(', ')} — not ${rel}`
      : `stage "${stage}" is read-only — not ${rel}`,
  };
}

/** Collapse whitespace so `npx  astro check` and `npx astro check` compare equal. */
const norm = (cmd) => cmd.trim().replace(/\s+/g, ' ');

/**
 * Decide whether `stage` may run a shell command. Commands are matched exactly
 * (after whitespace normalisation) — chaining (`&&`, `;`, `|`, redirects) is never allowed
 * outside `dev`, because it is the easiest way to smuggle a write past the file guard.
 */
export function checkCommand({ stage, site, command, policy = loadPolicy() }) {
  const rule = policy.stages[stage];
  if (!rule) return { allowed: false, reason: `unknown FACTORY_STAGE "${stage}" (fail-closed)` };
  if (rule.bash.includes('*')) return { allowed: true, reason: 'ok' };
  const allowed = expand(rule.bash, site).map(norm);
  if (allowed.includes(norm(command))) return { allowed: true, reason: 'ok' };
  return {
    allowed: false,
    reason: allowed.length
      ? `stage "${stage}" may only run: ${allowed.join(' | ')}`
      : `stage "${stage}" may not run shell commands`,
  };
}

/**
 * CI region gate: every changed path of a PR must be inside the PR kind's allow list.
 * @returns {{ ok: boolean, violations: string[] }}
 */
export function checkPullRequest({ kind, site, changedFiles, policy = loadPolicy() }) {
  const rule = policy.pullRequests[kind];
  if (!rule) return { ok: false, violations: [`unknown PR kind "${kind}"`] };
  const allow = expand(rule.allow, site);
  const violations = changedFiles.filter((f) => !matchesAny(f, allow));
  return { ok: violations.length === 0, violations };
}
