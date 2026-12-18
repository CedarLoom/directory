import type { CodeUse, Row } from '../data-types.ts';
import { filterRows } from '../filter-rows.ts';
import { defaultSearch, pageSize } from '../list-search.ts';
import { sortRows } from '../sort-rows.ts';

/** The first page of a list under the default search, which the page shows until all its rows load. */
export interface ListPreview {
  /** The rows of the list. */
  readonly total: number;
  /** The rows the default search shows. */
  readonly shown: number;
  /** The first page of them, in the default order. */
  readonly rows: readonly Row[];
}

/** The first page of `rows` under the default search, as the list page shows it. */
export function listPreview(
  rows: readonly Row[],
  runAt: string,
  codeUses: Readonly<Record<string, CodeUse>>,
): ListPreview {
  const { sort, ...filters } = defaultSearch;
  const shown = filterRows(rows, filters, runAt, codeUses);
  return { total: rows.length, shown: shown.length, rows: sortRows(shown, sort).slice(0, pageSize) };
}
