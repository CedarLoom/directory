import { mkdir, mkdtempDisposable, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditFile } from '@directory/contracts';
import { expect, it } from 'vitest';
import audit from '../../../packages/contracts/fixtures/audit.json' with { type: 'json' };
import { writeAudits } from './audit-folder.ts';

it('writes an audit file per item and removes the file of an item the run no longer holds', async () => {
  await using temporary = await mkdtempDisposable(join(tmpdir(), 'audits-'));
  const folder = temporary.path;
  await mkdir(join(folder, 'plugin'));
  await writeFile(join(folder, 'plugin', 'gh.example-org.gone.json'), '{}');
  await writeAudits(folder, new Map([[`skill/${audit.id}`, auditFile.parse(audit)]]));
  expect([await readdir(join(folder, 'skill')), await readdir(join(folder, 'plugin'))]).toEqual([
    [`${audit.id}.json`],
    [],
  ]);
});
