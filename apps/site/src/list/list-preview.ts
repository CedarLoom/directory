import type { CodeUse, Row } from '../data-types.ts';
import { type ChoiceCounts, choiceCounts, filterRows } from '../filter-rows.ts';
import { defaultSearch, pageSize } from '../list-search.ts';
import { sortRows } from '../sort-rows.ts';

// Vite inlines the map at each use of import.meta.env.CODE_USES: the list modules read it here, once.
export const codeUses = import.meta.env.CODE_USES;

/** What a list page shows under the default search, which it shows until all its rows load. */
export interface ListPreview {
  /** The rows of the list. */
  readonly total: number;
  /** The rows the default search shows. */
  readonly shown: number;
  /** The first page of them, in the default order. */
  readonly rows: readonly Row[];
  /** The tags of all rows, sorted. */
  readonly tags: readonly string[];
  /** The count of each option of the Filters panel. */
  readonly counts: ChoiceCounts;
}

/** What a list page shows of `rows` under the default search, with `uses` whether each item runs code. */
export function listPreview(rows: readonly Row[], runAt: string, uses: Readonly<Record<string, CodeUse>>): ListPreview {
  const { sort, ...filters } = defaultSearch;
  const shown = filterRows(rows, filters, runAt, uses);
  return {
    total: rows.length,
    shown: shown.length,
    rows: sortRows(shown, sort).slice(0, pageSize),
    tags: [...new Set(rows.flatMap((row) => row.tags))].toSorted(),
    counts: choiceCounts(rows, filters, runAt, uses),
  };
}
