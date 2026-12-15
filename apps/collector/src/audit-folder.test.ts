import { mkdir, mkdtempDisposable, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditFile } from '@directory/contracts';
import { expect, it } from 'vitest';
import audit from '../../../packages/contracts/fixtures/audit.json' with { type: 'json' };
import { saveAudits } from './audit-folder.ts';
import type { AuditRun } from './audit-step.ts';

it('writes an audit file per item and the pass record, removes the file of an item the run no longer holds and logs the step', async () => {
  await using temporary = await mkdtempDisposable(join(tmpdir(), 'audits-'));
  const folder = temporary.path;
  await mkdir(join(folder, 'plugin'));
  await writeFile(join(folder, 'plugin', 'gh.example-org.gone.json'), '{}');
  await mkdir(join(folder, 'runs'));
  await writeFile(join(folder, 'runs', '2026-12-01T09-00-00Z-all.json'), '{}');
  const lines: string[] = [];
  const auditRun: AuditRun = {
    asked: 2,
    judged: 1,
    unjudged: 0,
    failed: 1,
    reused: 0,
    droppedReasons: 0,
    retried: 0,
    stopped: 'usage-limit',
    startedAt: '2026-12-15T10:00:00.000Z',
    endedAt: '2026-12-15T10:42:10.000Z',
    usage: { api: 'batch', requests: [] },
  };
  await saveAudits(
    folder,
    { audits: new Map([[`skill/${audit.id}`, auditFile.parse(audit)]]), auditRun },
    {
      log: (line) => lines.push(line),
    },
  );
  expect([
    await readdir(join(folder, 'skill')),
    await readdir(join(folder, 'plugin')),
    (await readdir(join(folder, 'runs'))).toSorted(),
    lines,
  ]).toEqual([
    [`${audit.id}.json`],
    [],
    ['2026-12-01T09-00-00Z-all.json', '2026-12-15T10-00-00Z-all.json'],
    [
      'audit: 2 asked, 1 judged, 0 unjudged, 1 failed, 0 reused, 0 retried, 0 reasons dropped, 0 USD (0 USD at standard prices), stopped: usage-limit',
    ],
  ]);
});

it('keeps the written audits when the pass record cannot price a model', async () => {
  await using temporary = await mkdtempDisposable(join(tmpdir(), 'audits-'));
  const folder = temporary.path;
  const request = { outcome: 'succeeded', input: 1, cacheWrite: 0, cachedInput: 0, output: 1, thinking: 0 } as const;
  const auditRun: AuditRun = {
    asked: 1,
    judged: 1,
    unjudged: 0,
    failed: 0,
    reused: 0,
    droppedReasons: 0,
    retried: 0,
    startedAt: '2026-12-15T10:00:00.000Z',
    endedAt: '2026-12-15T10:42:10.000Z',
    usage: { api: 'batch', requests: [{ ...request, model: 'claude-unpriced' }] },
  };
  const saved = saveAudits(
    folder,
    { audits: new Map([[`skill/${audit.id}`, auditFile.parse(audit)]]), auditRun },
    { log: () => undefined },
  );
  await expect(saved).rejects.toThrow('claude-unpriced');
  expect(await readdir(join(folder, 'skill'))).toEqual([`${audit.id}.json`]);
});
