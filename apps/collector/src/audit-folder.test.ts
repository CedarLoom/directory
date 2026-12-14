import { mkdir, mkdtempDisposable, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditFile } from '@directory/contracts';
import { expect, it } from 'vitest';
import audit from '../../../packages/contracts/fixtures/audit.json' with { type: 'json' };
import { saveAudits } from './audit-folder.ts';

it('writes an audit file per item, removes the file of an item the run no longer holds and logs the step', async () => {
  await using temporary = await mkdtempDisposable(join(tmpdir(), 'audits-'));
  const folder = temporary.path;
  await mkdir(join(folder, 'plugin'));
  await writeFile(join(folder, 'plugin', 'gh.example-org.gone.json'), '{}');
  const lines: string[] = [];
  const auditRun = {
    asked: 2,
    judged: 1,
    unjudged: 0,
    failed: 1,
    reused: 0,
    droppedReasons: 0,
    retried: 0,
    stopped: 'usage-limit',
  } as const;
  await saveAudits(folder, { audits: new Map([[`skill/${audit.id}`, auditFile.parse(audit)]]), auditRun }, (line) =>
    lines.push(line),
  );
  expect([await readdir(join(folder, 'skill')), await readdir(join(folder, 'plugin')), lines]).toEqual([
    [`${audit.id}.json`],
    [],
    ['audit: 2 asked, 1 judged, 0 unjudged, 1 failed, 0 reused, 0 retried, 0 reasons dropped, stopped: usage-limit'],
  ]);
});
