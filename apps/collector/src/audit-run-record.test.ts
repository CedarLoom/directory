import { expect, it } from 'vitest';
import fixture from '../../../packages/contracts/fixtures/audit-run.json' with { type: 'json' };
import { auditRunPath, auditRunRecord } from './audit-run-record.ts';
import type { RequestUsage } from './providers/auditor/contract.ts';

const request = (outcome: RequestUsage['outcome'], tokens: Partial<RequestUsage> = {}): RequestUsage => ({
  model: 'claude-haiku-5-5',
  outcome,
  input: 0,
  cacheWrite: 0,
  cachedInput: 0,
  output: 0,
  thinking: 0,
  ...tokens,
});

it('prices the tokens of a batch pass at half the standard prices and names no batch, request or account', () => {
  const record = auditRunRecord({
    asked: 3,
    judged: 3,
    unjudged: 0,
    failed: 0,
    reused: 0,
    droppedReasons: 0,
    retried: 1,
    startedAt: '2026-12-15T10:00:00.000Z',
    endedAt: '2026-12-15T10:42:10.000Z',
    usage: {
      api: 'batch',
      requests: [
        request('succeeded', { input: 6000, cacheWrite: 600, output: 1000, thinking: 600 }),
        request('succeeded', { input: 3000, cachedInput: 600, output: 1000, thinking: 700 }),
        request('errored'),
        request('succeeded', { input: 2000, cachedInput: 600, output: 1000, thinking: 600 }),
        request('succeeded', { input: 1000, cachedInput: 600, output: 1000, thinking: 600 }),
      ],
    },
  });
  expect([record, auditRunPath(record)]).toEqual([fixture, 'runs/2026-12-15T10-00-00Z-all.json']);
});
