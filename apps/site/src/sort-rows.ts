import type { Row } from './data-types.ts';
import { type SortId, sortIds } from './list-search.ts';

type Value = string | number | boolean | undefined;

const sortValues: Record<SortId, (row: Row) => Value> = {
  score: (row) => row.score,
  name: (row) => row.name.toLowerCase(),
  repository: (row) =>
    row.owner === undefined || row.repo === undefined ? undefined : `${row.owner}/${row.repo}`.toLowerCase(),
  kind: (row) => row.kind,
  licenseClass: (row) => row.licenseClass,
  pushedAt: (row) => row.pushedAt,
  listedOfficial: (row) => row.listedOfficial,
  flagCount: (row) => row.flagCount,
  stars: (row) => row.stars,
  starsGained30d: (row) => row.starsGained30d,
  installs: (row) => (row.kind === 'skill' ? row.installs : undefined),
  installs24h: (row) => (row.kind === 'skill' ? row.installs24h : undefined),
  hotRank: (row) => (row.kind === 'skill' ? row.hotRank : undefined),
};

/** The rows sorted by the search's `sort`, such as `stars.desc`; a row without the value sorts last in both directions. */
export function sortRows(rows: readonly Row[], sort: string): Row[] {
  const id = sortIds.find((candidate) => sort === `${candidate}.asc` || sort === `${candidate}.desc`);
  if (id === undefined) throw new Error(`Not a sort: ${sort}`);
  const value = sortValues[id];
  const sign = sort.endsWith('.desc') ? -1 : 1;
  return rows.toSorted((first, second) => {
    const a = value(first);
    const b = value(second);
    if (a === undefined || b === undefined) return Number(a === undefined) - Number(b === undefined);
    if (a === b) return 0;
    return a > b ? sign : -sign;
  });
}
