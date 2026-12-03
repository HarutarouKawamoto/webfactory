import { describe, expect, it } from 'vitest';
import { pauseFor } from '../src/orchestrator/agent.js';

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

  it('does not swallow ordinary failures', () => {
    expect(pauseFor('stage spec ended without a result')).toBeNull();
    expect(pauseFor('TypeError: cannot read properties of undefined')).toBeNull();
  });
});
