import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { indexFile, type ItemRecord, recordContracts, type Rubric, rubricFile } from '@directory/contracts';
import { type TopSeverity, topSeverity } from '../src/flag-severity.ts';
import { countedFlags } from '../src/item/summary-facts.ts';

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

/** The most serious flags the list counts for an item, under the rubric that scored it; undefined without such flags. */
export function flagSummary(record: ItemRecord): TopSeverity | undefined {
  return topSeverity(countedFlags(record.flags), scoringRubric(record));
}

/** The flag summary of each item with any, by `kind/id`. */
export function flagSummaries(dataFolder: string): Record<string, TopSeverity> {
  const summaries: Record<string, TopSeverity> = {};
  for (const { kind, id } of indexFile.parse(readJson(dataFolder, 'index.json')).items) {
    const top = flagSummary(recordContracts[kind].parse(readJson(dataFolder, `records/${kind}/${id}.json`)));
    if (top !== undefined) summaries[`${kind}/${id}`] = top;
  }
  return summaries;
}
