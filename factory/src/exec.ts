import { spawn } from 'node:child_process';
import { repoRoot } from './paths.js';

export interface ExecResult {
  code: number;
  output: string;
  durationMs: number;
}

/** Run a shell command from the repo root, capturing stdout+stderr together. Never throws on non-zero exit. */
export function run(
  command: string,
  opts: { env?: Record<string, string>; timeoutMs?: number; quiet?: boolean } = {},
): Promise<ExecResult> {
  const started = Date.now();
  return new Promise((resolve) => {
    const child = spawn(command, {
      cwd: repoRoot,
      shell: true,
      env: { ...process.env, FORCE_COLOR: '0', ...opts.env },
    });
    let output = '';
    const onData = (d: Buffer) => {
      output += d.toString();
      if (!opts.quiet && process.env.FACTORY_VERBOSE) process.stdout.write(d);
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    const timer = opts.timeoutMs
      ? setTimeout(() => {
          output += `\n[factory] timed out after ${opts.timeoutMs}ms`;
          child.kill('SIGTERM');
        }, opts.timeoutMs)
      : null;
    child.on('close', (code) => {
      if (timer) clearTimeout(timer);
      resolve({ code: code ?? 1, output, durationMs: Date.now() - started });
    });
  });
}

/** Keep the end of a long log — that is where compilers and test runners put the verdict. */
export const tail = (text: string, max = 6000) => (text.length > max ? `…(truncated)…\n${text.slice(-max)}` : text);

export async function git(args: string): Promise<string> {
  const r = await run(`git ${args}`, { quiet: true });
  if (r.code !== 0) throw new Error(`git ${args} failed:\n${r.output}`);
  return r.output.trim();
}
