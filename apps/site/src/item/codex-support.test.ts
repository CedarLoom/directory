import { expect, it } from 'vitest';
import { worksInCodex } from './codex-support.ts';

it('reads Codex from the agents of a record and from codexSupport of a record of an earlier version', () =>
  expect([
    worksInCodex({ agents: ['claude-code', 'codex'] }),
    worksInCodex({ agents: ['claude-code', 'antigravity'] }),
    worksInCodex({ codexSupport: true }),
    worksInCodex({ codexSupport: false }),
  ]).toEqual([true, false, true, false]));
