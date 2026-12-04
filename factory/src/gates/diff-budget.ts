/**
 * The diff budget of a fix PR, as a pure function of `git diff` output.
 *
 * A fix PR changes a LIVE site after a stricter factory caught a gap. The prompt asks the
 * implementation AI for the smallest change; this is what makes "small" a fact instead of a hope:
 * existing files only (no adds, deletes, renames or binaries), at most N files and M changed lines.
 */
export interface DiffBudget {
  maxFiles: number;
  /** Added + deleted lines, so editing one line counts 2. */
  maxChangedLines: number;
}

export interface BudgetVerdict {
  ok: boolean;
  files: number;
  lines: number;
  problems: string[];
}

const rows = (out: string) =>
  out
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split('\t'));

/**
 * @param nameStatus output of `git diff --name-status -M <base> HEAD -- <src>`
 * @param numstat    output of `git diff --numstat -M <base> HEAD -- <src>`
 */
export function judgeDiffBudget(nameStatus: string, numstat: string, budget: DiffBudget): BudgetVerdict {
  const problems: string[] = [];
  const statuses = rows(nameStatus);
  for (const [status, ...paths] of statuses) {
    if (status !== 'M') {
      const what = status.startsWith('A')
        ? 'adds'
        : status.startsWith('D')
          ? 'deletes'
          : status.startsWith('R')
            ? 'renames'
            : `changes (${status})`;
      problems.push(`${what} ${paths.join(' → ')} — a fix may only edit existing files`);
    }
  }
  let lines = 0;
  for (const [added, deleted, ...paths] of rows(numstat)) {
    if (added === '-' || deleted === '-') {
      problems.push(`changes the binary file ${paths.join(' ')} — a fix may only edit text`);
      continue;
    }
    lines += Number(added) + Number(deleted);
  }
  const files = statuses.length;
  if (files > budget.maxFiles) problems.push(`changes ${files} files (budget: ${budget.maxFiles})`);
  if (lines > budget.maxChangedLines)
    problems.push(`changes ${lines} lines (added + deleted; budget: ${budget.maxChangedLines})`);
  return { ok: problems.length === 0, files, lines, problems };
}
