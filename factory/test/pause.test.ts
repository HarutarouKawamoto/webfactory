import { describe, expect, it } from 'vitest';
import { agentBaseEnv, pauseFor } from '../src/orchestrator/agent.js';

describe('agentBaseEnv: agents never inherit the auth wiring of the Claude session that launched the factory', () => {
  it('drops host-session variables and the host proxy, keeps everything else', () => {
    const env = agentBaseEnv({
      PATH: '/usr/bin',
      FACTORY_MODEL: 'x',
      CLAUDECODE: '1',
      CLAUDE_CODE_ENTRYPOINT: 'claude-desktop',
      CLAUDE_CODE_SDK_HAS_HOST_AUTH_REFRESH: '1',
      CLAUDE_AGENT_SDK_VERSION: '0',
      ANTHROPIC_BASE_URL: 'http://127.0.0.1:1234',
      USE_LOCAL_OAUTH: '1',
    });
    expect(Object.keys(env).sort()).toEqual(['FACTORY_MODEL', 'PATH']);
  });

  it('keeps a deliberately set ANTHROPIC_BASE_URL when run from a plain terminal', () => {
    expect(agentBaseEnv({ ANTHROPIC_BASE_URL: 'https://proxy.example' })).toEqual({
      ANTHROPIC_BASE_URL: 'https://proxy.example',
    });
  });
});

describe('pauseFor: limits and logins pause the line, everything else is a real error', () => {
  it('treats an expired Claude login as a pause with a login remedy', () => {
    // Verbatim from the first `factory new meeting-cost` run (2026-12-04).
    const p = pauseFor(
      'Claude Code returned an error result: Failed to authenticate: OAuth session expired and could not be refreshed',
    );
    expect(p?.reason).toBe('auth');
    expect(p?.remedy).toContain('/login');
  });

  it('treats an exhausted usage window as a pause with a wait remedy', () => {
    const p = pauseFor('Claude usage limit reached. Your limit resets at 5pm');
    expect(p?.reason).toBe('limit');
    expect(p?.remedy).toContain('wait');
  });

  it('treats the 5-hour window message (no "at") as a pause too', () => {
    // 2026-12-04 の `factory build warikan-calc` で実際に出た文面。これで一時停止せずに落ちていた。
    const p = pauseFor(
      "Claude Code returned an error result: You've hit your 5-hour limit · resets 9:30pm (Asia/Tokyo)",
    );
    expect(p?.reason).toBe('limit');
  });

  it('does not swallow ordinary failures', () => {
    expect(pauseFor('stage spec ended without a result')).toBeNull();
    expect(pauseFor('TypeError: cannot read properties of undefined')).toBeNull();
  });
});
