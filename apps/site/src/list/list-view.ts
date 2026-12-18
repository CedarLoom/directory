import type { CodeUse, Kind, Row } from '../data-types.ts';
import { type ChoiceCounts, choiceCounts, filterRows } from '../filter-rows.ts';
import { defaultSearch, kindSort, type ListFilters, pageSize } from '../list-search.ts';
import { sortRows } from '../sort-rows.ts';

// Vite inlines the map at each use of import.meta.env.CODE_USES: the list modules read it here, once.
export const codeUses = import.meta.env.CODE_USES;

/** What a list page shows of its rows under a search. */
export interface ListView {
  /** The rows of the list. */
  readonly total: number;
  /** The rows the search keeps. */
  readonly shown: number;
  /** The rows the search keeps, in its order; in a preview, the first page of them. */
  readonly sorted: readonly Row[];
  /** The tags of all rows, sorted. */
  readonly tags: readonly string[];
  /** The count of each option of the Filters panel. */
  readonly counts: ChoiceCounts;
}

/** What a list page shows of `rows` under `search`, with `uses` whether each item runs code. */
export function listView(
  rows: readonly Row[],
  search: { readonly filters: ListFilters; readonly sort: string },
  runAt: string,
  uses: Readonly<Record<string, CodeUse>>,
): ListView {
  const shown = filterRows(rows, search.filters, runAt, uses);
  return {
    total: rows.length,
    shown: shown.length,
    sorted: sortRows(shown, search.sort),
    tags: [...new Set(rows.flatMap((row) => row.tags))].toSorted(),
    counts: choiceCounts(rows, search.filters, runAt, uses),
  };
}

/** What the list page of kind shows of `rows` under the default search, with only its first page of rows: its preview. */
export function listPreview(
  rows: readonly Row[],
  kind: Kind,
  runAt: string,
  uses: Readonly<Record<string, CodeUse>>,
): ListView {
  const { sort, ...filters } = defaultSearch;
  const view = listView(rows, { filters, sort: kindSort(sort, kind) }, runAt, uses);
  return { ...view, sorted: view.sorted.slice(0, pageSize) };
}
