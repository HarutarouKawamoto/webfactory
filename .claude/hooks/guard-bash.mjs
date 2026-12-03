#!/usr/bin/env node
// PreToolUse(Bash|PowerShell): AI stages get an exact-match command allow list.
// The implementation stage may run the type check only — never the build, Playwright or
// Lighthouse, so the only "first attempt" that counts is the one CI records.
import { checkCommand } from '../../factory/policy/policy.mjs';
import { readInput, block, stage, site } from './lib.mjs';

const input = await readInput();
const command = input.tool_input?.command;
if (typeof command !== 'string') process.exit(0);

const verdict = checkCommand({ stage, site, command });
if (!verdict.allowed) block(`${verdict.reason}. Blocked: ${command}`);
