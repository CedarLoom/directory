import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type ItemRecord, type Rubric, rubricFile } from '@directory/contracts';
import { informationLabels } from '@directory/scoring/score';
import type { Flag } from '../src/data-types.ts';
import { type TopSeverity, topSeverity } from '../src/flag-severity.ts';

const rubricsFolder = join(import.meta.dirname, '../../../rubrics');

function readJson(folder: string, path: string): unknown {
  return JSON.parse(readFileSync(join(folder, path), 'utf8'));
}

const rubrics = new Map<string, Rubric>();

function scoringRubric({ score }: ItemRecord): Rubric | undefined {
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

/** The information labels of each item with any, by `kind/id`: its flags that the rubric that scored it takes no points off for. */
export function itemLabels(records: readonly ItemRecord[]): Record<string, Flag[]> {
  const labels: Record<string, Flag[]> = {};
  for (const record of records) {
    const flags = informationLabels(record.flags, scoringRubric(record));
    if (flags.length > 0) labels[`${record.kind}/${record.id}`] = flags;
  }
  return labels;
}
