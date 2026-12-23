import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { indexFile, recordContracts } from '@directory/contracts';
import type { IndexFile, ItemRecord, Row, SkillInstalls } from '../src/data-types.ts';
import { isListedRow } from '../src/vocabulary.ts';

function readJson(folder: string, path: string): unknown {
  return JSON.parse(readFileSync(join(folder, path), 'utf8'));
}

/** Sparse map of public skills.sh installs keyed by `skill/<id>`, omitting skills without them. */
export function skillInstalls(items: readonly Row[]): Record<string, SkillInstalls> {
  const byKey: Record<string, SkillInstalls> = {};
  for (const row of items) {
    if (row.kind !== 'skill' || row.installs === undefined) continue;
    byKey[`${row.kind}/${row.id}`] = { installs: row.installs };
  }
  return byKey;
}

/** Listed-kind rows and parsed item records from the index of a data folder. */
export function listedData(dataFolder: string): { items: Row[]; records: ItemRecord[] } {
  const raw: readonly IndexFile['items'][number][] = indexFile.parse(readJson(dataFolder, 'index.json')).items;
  const items = raw.filter(isListedRow);
  const records = items.map(
    ({ kind, id }): ItemRecord => recordContracts[kind].parse(readJson(dataFolder, `records/${kind}/${id}.json`)),
  );
  return { items, records };
}
