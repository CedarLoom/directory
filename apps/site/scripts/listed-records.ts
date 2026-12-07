import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { indexFile, type ItemRecord, recordContracts } from '@directory/contracts';

function readJson(folder: string, path: string): unknown {
  return JSON.parse(readFileSync(join(folder, path), 'utf8'));
}

/** The records of the items in the index of a data folder, parsed. */
export function listedRecords(dataFolder: string): ItemRecord[] {
  return indexFile
    .parse(readJson(dataFolder, 'index.json'))
    .items.map(({ kind, id }) => recordContracts[kind].parse(readJson(dataFolder, `records/${kind}/${id}.json`)));
}
