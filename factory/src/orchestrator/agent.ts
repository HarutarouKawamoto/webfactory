import { query, type Options, type SDKResultMessage } from '@anthropic-ai/claude-agent-sdk';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import YAML from 'yaml';
import { repoRoot } from '../paths.js';

/** The AI stages. Each one is a separate query() — a separate context — with its own fence. */
export type AiStage = 'spec' | 'test' | 'spec-review' | 'implement' | 'monitor';

/** Which .claude/agents/<file>.md defines the stage's role, and which tools it is offered. */
const STAGES: Record<AiStage, { agent: string; tools: string[]; maxTurns: number }> = {
  spec: { agent: 'spec-writer', tools: ['Read', 'Glob', 'Grep', 'Write', 'Edit', 'Skill'], maxTurns: 40 },
  test: { agent: 'test-writer', tools: ['Read', 'Glob', 'Grep', 'Write', 'Edit', 'Skill'], maxTurns: 40 },
  'spec-review': { agent: 'spec-reviewer', tools: ['Read', 'Glob', 'Grep', 'Skill'], maxTurns: 25 },
  implement: {
    agent: 'implementer',
    tools: ['Read', 'Glob', 'Grep', 'Write', 'Edit', 'MultiEdit', 'Skill', 'Bash(npx astro check:*)'],
    maxTurns: 120,
  },
  monitor: { agent: 'monitor-triage', tools: ['Read', 'Glob', 'Grep', 'Skill'], maxTurns: 25 },
};

export interface AgentRun {
  stage: AiStage;
  sessionId: string | null;
  ok: boolean;
  text: string;
  structured: unknown;
  costUsd: number;
  durationMs: number;
  turns: number;
  tokens: { input: number; output: number; cacheRead: number; cacheWrite: number };
  models: string[];
  error?: string;
}

/**
 * Thrown when the line cannot reach Claude for reasons outside the work itself: the
 * subscription's usage window is exhausted, or the local Claude login expired.
 * Both are a pause (state saved, `factory resume` continues), never a quality failure.
 */
export class PausedError extends Error {
  constructor(
    message: string,
    readonly reason: 'limit' | 'auth',
  ) {
    super(message);
  }

  /** What the human does before `factory resume`. */
  get remedy(): string {
    return this.reason === 'auth'
      ? 'the Claude login on this machine expired — run `claude` in a terminal and `/login`'
      : 'the subscription usage window is exhausted — wait until it resets';
  }
}

// "You've hit your 5-hour limit · resets 9:30pm" のように "at" が付かない書き方もある（2026-12-04 の build で実際に出た）。
const LIMIT_PATTERN =
  /usage limit|rate[ _-]?limit|limit reached|hit your [\w -]*limit|\blimit\b.*\bresets?\b|429|overloaded|resets? at/i;
const AUTH_PATTERN =
  /failed to authenticate|oauth (session|token)|invalid api key|not logged in|please run \/login|401/i;

/** Classify an SDK error text: a pause if it is about limits or login, otherwise null. */
export function pauseFor(text: string): PausedError | null {
  if (AUTH_PATTERN.test(text)) return new PausedError(text, 'auth');
  if (LIMIT_PATTERN.test(text)) return new PausedError(text, 'limit');
  return null;
}

/**
 * The environment a factory agent starts from: the caller's, minus the wiring of any Claude
 * session that launched the factory (desktop app, IDE, another agent). Inherited, those
 * variables point the agent at the host's auth proxy and promise a token refresh only the
 * host can do, so the agent fails with "OAuth session expired". Stripped, every agent uses
 * this machine's own `claude /login`, no matter what started the line.
 */
const HOST_SESSION_VAR =
  /^(CLAUDECODE|CLAUDE_CODE_.*|CLAUDE_AGENT_SDK_.*|CLAUDE_PID|CLAUDE_EFFORT|CLAUDE_PREVIEW_.*|USE_LOCAL_OAUTH|USE_STAGING_OAUTH)$/;

export function agentBaseEnv(env: NodeJS.ProcessEnv): Record<string, string | undefined> {
  const launchedFromClaude = 'CLAUDECODE' in env || 'CLAUDE_CODE_ENTRYPOINT' in env;
  return Object.fromEntries(
    Object.entries(env).filter(
      ([k]) => !HOST_SESSION_VAR.test(k) && !(launchedFromClaude && k === 'ANTHROPIC_BASE_URL'),
    ),
  );
}

async function loadAgentDefinition(name: string): Promise<{ prompt: string; model?: string }> {
  const raw = await readFile(path.join(repoRoot, '.claude', 'agents', `${name}.md`), 'utf8');
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(raw);
  if (!match) throw new Error(`.claude/agents/${name}.md has no frontmatter`);
  const meta = YAML.parse(match[1]) as { model?: string };
  return { prompt: match[2].trim(), model: meta.model && meta.model !== 'inherit' ? meta.model : undefined };
}

export async function runAgent(args: {
  stage: AiStage;
  site: string;
  prompt: string;
  auditFile: string;
  resume?: string;
  outputSchema?: Record<string, unknown>;
  onProgress?: (line: string) => void;
}): Promise<AgentRun> {
  const conf = STAGES[args.stage];
  const def = await loadAgentDefinition(conf.agent);
  const options: Options = {
    cwd: repoRoot,
    // Project settings only: the repo's hooks, CLAUDE.md, agents and skills — never the
    // operator's personal ~/.claude config, so every run sees the same factory rules.
    settingSources: ['project'],
    skills: 'all',
    systemPrompt: { type: 'preset', preset: 'claude_code', append: def.prompt },
    allowedTools: conf.tools,
    disallowedTools: ['WebFetch', 'WebSearch', 'Task', 'Agent', 'NotebookEdit'],
    permissionMode: 'dontAsk',
    maxTurns: conf.maxTurns,
    model: process.env.FACTORY_MODEL || def.model,
    env: {
      ...agentBaseEnv(process.env),
      FACTORY_STAGE: args.stage,
      FACTORY_SITE: args.site,
      FACTORY_AUDIT_FILE: args.auditFile,
      CLAUDE_AGENT_SDK_CLIENT_APP: 'webfactory/0.1',
    },
    ...(args.resume ? { resume: args.resume } : {}),
    ...(args.outputSchema ? { outputFormat: { type: 'json_schema' as const, schema: args.outputSchema } } : {}),
  };

  let result: SDKResultMessage | undefined;
  let sessionId: string | null = null;
  try {
    for await (const msg of query({ prompt: args.prompt, options })) {
      if (msg.type === 'system' && msg.subtype === 'init') sessionId = msg.session_id;
      if (msg.type === 'assistant') {
        for (const block of msg.message.content) {
          if (block.type === 'tool_use') {
            const input = block.input as Record<string, unknown>;
            args.onProgress?.(
              `  · ${block.name} ${String(input.file_path ?? input.command ?? input.pattern ?? '')}`.trimEnd(),
            );
          }
        }
      }
      if (msg.type === 'result') result = msg;
    }
  } catch (err) {
    throw pauseFor(String((err as Error).message ?? err)) ?? err;
  }
  if (!result) throw new Error(`stage ${args.stage} ended without a result`);

  const tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
  for (const u of Object.values(result.modelUsage ?? {})) {
    tokens.input += u.inputTokens;
    tokens.output += u.outputTokens;
    tokens.cacheRead += u.cacheReadInputTokens;
    tokens.cacheWrite += u.cacheCreationInputTokens;
  }
  const base = {
    stage: args.stage,
    sessionId,
    costUsd: result.total_cost_usd,
    durationMs: result.duration_ms,
    turns: result.num_turns,
    tokens,
    models: Object.keys(result.modelUsage ?? {}),
  };
  if (result.subtype !== 'success') {
    const error = result.errors?.join('\n') || result.subtype;
    const paused = pauseFor(error);
    if (paused) throw paused;
    return { ...base, ok: false, text: '', structured: null, error };
  }
  const paused = result.is_error ? pauseFor(result.result) : null;
  if (paused) throw paused;
  return { ...base, ok: !result.is_error, text: result.result, structured: result.structured_output ?? null };
}

export function sumRuns(runs: AgentRun[]) {
  return runs.reduce(
    (acc, r) => ({
      costUsd: acc.costUsd + r.costUsd,
      durationMs: acc.durationMs + r.durationMs,
      input: acc.input + r.tokens.input,
      output: acc.output + r.tokens.output,
      cacheRead: acc.cacheRead + r.tokens.cacheRead,
      cacheWrite: acc.cacheWrite + r.tokens.cacheWrite,
    }),
    { costUsd: 0, durationMs: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  );
}
