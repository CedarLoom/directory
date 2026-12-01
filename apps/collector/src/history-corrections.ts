import { type CorrectionsFile, historyFile } from '@directory/contracts';
import { type DataFiles, jsonFile } from './data-files.ts';

type Point = CorrectionsFile['points'][number];

/**
 * The history files of the run that gain a measurement error mark, each entry marked whose date and total a correction
 * names; a total of that date that a later run replaced stays unmarked.
 */
export function correctedHistories(candidate: DataFiles, points: readonly Point[]): Map<string, string> {
  const byPath = Map.groupBy(points, ({ kind, id }) => `history/${kind}/${id}.json`);
  const files = new Map<string, string>();
  for (const [path, marks] of byPath) {
    const text = candidate.get(path);
    if (text === undefined) continue;
    const { id, kind, entries } = historyFile.parse(JSON.parse(text));
    const wrong = (entry: (typeof entries)[number]) =>
      marks.some(({ date, total }) => entry.date === date && entry.total === total);
    if (!entries.some((entry) => wrong(entry) && !('measurementError' in entry))) continue;
    for (const entry of entries) if (wrong(entry)) Object.assign(entry, { measurementError: true });
    files.set(path, jsonFile(historyFile.parse({ schemaVersion: 2, id, kind, entries })));
  }
  return files;
}
