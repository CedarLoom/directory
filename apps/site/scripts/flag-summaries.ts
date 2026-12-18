import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type ItemRecord, type Rubric, rubricFile } from '@directory/contracts';
import { type TopSeverity, topSeverity } from '../src/flag-severity.ts';

const rubricsFolder = join(import.meta.dirname, '../../../rubrics');

function readJson(folder: string, path: string): unknown {
  return JSON.parse(readFileSync(join(folder, path), 'utf8'));
}

const rubrics = new Map<string, Rubric>();

function scoringRubric(record: ItemRecord): Rubric | undefined {
  // No rubric scores an extension.
  const score = record.kind === 'extension' ? undefined : record.score;
  if (score === undefined) return undefined;
  const path = `${score.rubric.kind}/${score.rubric.version}.json`;
  const rubric = rubrics.get(path) ?? rubricFile.parse(readJson(rubricsFolder, path));
  rubrics.set(path, rubric);
  return rubric;
}

/** The most serious safety flags of an item, under the rubric that scored it; undefined without safety flags. */
export function flagSummary(record: ItemRecord): TopSeverity | undefined {
  return topSeverity(record.flags, scoringRubric(record));
}

/** The flag summary of each item with any, by `kind/id`. */
export function flagSummaries(records: readonly ItemRecord[]): Record<string, TopSeverity> {
  const summaries: Record<string, TopSeverity> = {};
  for (const record of records) {
    const top = flagSummary(record);
    if (top !== undefined) summaries[`${record.kind}/${record.id}`] = top;
  }
  return summaries;
}
