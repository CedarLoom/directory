import { type CorrectionsFile, historyFile } from '@directory/contracts';
import { type DataFiles, jsonFile } from './data-files.ts';

type Point = CorrectionsFile['points'][number];

const names = (entry: { date: string; total: number }) => (point: Point) =>
  entry.date === point.date && entry.total === point.total;

/**
 * The history files that gain a measurement error mark, each entry marked whose date and total a correction names, and
 * the corrections that name no entry of `histories`; a total of that date that a later run replaced stays unmarked.
 */
export function correctedHistories(
  histories: DataFiles,
  points: readonly Point[],
): { files: Map<string, string>; unmatched: Point[] } {
  const byPath = Map.groupBy(points, ({ kind, id }) => `history/${kind}/${id}.json`);
  const files = new Map<string, string>();
  const unmatched: Point[] = [];
  for (const [path, marks] of byPath) {
    const text = histories.get(path);
    if (text === undefined) {
      unmatched.push(...marks);
      continue;
    }
    const { id, kind, entries } = historyFile.parse(JSON.parse(text));
    unmatched.push(...marks.filter((point) => !entries.some((entry) => names(entry)(point))));
    const wrong = (entry: (typeof entries)[number]) => marks.some(names(entry));
    if (!entries.some((entry) => wrong(entry) && !('measurementError' in entry))) continue;
    for (const entry of entries) if (wrong(entry)) Object.assign(entry, { measurementError: true });
    files.set(path, jsonFile(historyFile.parse({ schemaVersion: 2, id, kind, entries })));
  }
  return { files, unmatched };
}
