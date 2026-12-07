import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { indexFile, recordContracts } from '@directory/contracts';
import type { ItemRecord } from '../src/data-types.ts';
import { isListedRow } from '../src/vocabulary.ts';

function readJson(folder: string, path: string): unknown {
  return JSON.parse(readFileSync(join(folder, path), 'utf8'));
}

/** The records of the listed-kind items in the index of a data folder, parsed. */
export function listedRecords(dataFolder: string): ItemRecord[] {
  return indexFile
    .parse(readJson(dataFolder, 'index.json'))
    .items.filter(isListedRow)
    .map(({ kind, id }): ItemRecord => recordContracts[kind].parse(readJson(dataFolder, `records/${kind}/${id}.json`)));
}
