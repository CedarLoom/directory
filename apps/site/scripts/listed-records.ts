import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { indexFile, recordContracts } from '@directory/contracts';
import type { IndexFile, ItemRecord, Row, SkillInstalls } from '../src/data-types.ts';
import { isListedRow } from '../src/vocabulary.ts';

function readJson(folder: string, path: string): unknown {
  return JSON.parse(readFileSync(join(folder, path), 'utf8'));
}

/** Sparse map of public skills.sh figures keyed by `skill/<id>`, omitting skills with no skills.sh metrics. */
export function skillInstalls(items: readonly Row[]): Record<string, SkillInstalls> {
  const byKey: Record<string, SkillInstalls> = {};
  for (const row of items) {
    if (row.kind !== 'skill') continue;
    const stats: SkillInstalls = {
      ...(row.installs === undefined ? {} : { installs: row.installs }),
      ...(row.installs24h === undefined ? {} : { installs24h: row.installs24h }),
      ...(row.hotChange24h === undefined ? {} : { hotChange24h: row.hotChange24h }),
      ...(row.hotRank === undefined ? {} : { hotRank: row.hotRank }),
    };
    if (Object.keys(stats).length > 0) byKey[`${row.kind}/${row.id}`] = stats;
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
