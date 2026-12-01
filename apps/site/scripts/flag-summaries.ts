import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { indexFile, type ItemRecord, recordContracts, type Rubric, rubricFile } from '@directory/contracts';
import { type TopSeverity, topSeverity } from '../src/flag-severity.ts';
import { countedFlags } from '../src/item/summary-facts.ts';

const rubricsFolder = join(import.meta.dirname, '../../../rubrics');

function readJson(folder: string, path: string): unknown {
  return JSON.parse(readFileSync(join(folder, path), 'utf8'));
}

/** The most serious flags the list counts for each item with any, by `kind/id`, under the rubric that scored the item. */
export function flagSummaries(dataFolder: string): Record<string, TopSeverity> {
  const rubrics = new Map<string, Rubric>();
  const scoringRubric = ({ score }: ItemRecord): Rubric | undefined => {
    if (score === undefined) return undefined;
    const path = `${score.rubric.kind}/${score.rubric.version}.json`;
    const rubric = rubrics.get(path) ?? rubricFile.parse(readJson(rubricsFolder, path));
    rubrics.set(path, rubric);
    return rubric;
  };
  const summaries: Record<string, TopSeverity> = {};
  for (const { kind, id } of indexFile.parse(readJson(dataFolder, 'index.json')).items) {
    const record = recordContracts[kind].parse(readJson(dataFolder, `records/${kind}/${id}.json`));
    const top = topSeverity(countedFlags(record.flags), scoringRubric(record));
    if (top !== undefined) summaries[`${kind}/${id}`] = top;
  }
  return summaries;
}
