import { msg } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import { Pagination, Stack, Text, Title } from '@mantine/core';
import type { SortingState } from '@tanstack/react-table';
import { type ReactNode, useMemo } from 'react';
import type { Row } from '../data-types.ts';
import { filterRows } from '../filter-rows.ts';
import type { ColumnId, ListFilters as Filters, ListSearch } from '../list-search.ts';
import { ColumnChooser } from './ColumnChooser.tsx';
import { ListFilters } from './ListFilters.tsx';
import { ListTable } from './ListTable.tsx';
import { pageSize } from './table-features.ts';

interface Props {
  title: ReactNode;
  /** What the items of the list are, under the title. */
  intro?: ReactNode;
  rows: readonly Row[];
  runAt: string;
  search: ListSearch;
  /** Sets search parameters; `replace` keeps typing in the search field out of the history. */
  onSearchChange: (patch: Partial<ListSearch>, replace: boolean) => void;
}

const pageControlLabels = {
  first: msg({ id: 'list.firstPage', message: 'First page' }),
  previous: msg({ id: 'list.previousPage', message: 'Previous page' }),
  next: msg({ id: 'list.nextPage', message: 'Next page' }),
  last: msg({ id: 'list.lastPage', message: 'Last page' }),
};

function parseSort(sort: string): SortingState[number] {
  const [id = 'score', direction] = sort.split('.');
  return { id, desc: direction === 'desc' };
}

/** The filter fields of the search, as an object that a sort, column or page change leaves as it is. */
function useFilters(search: ListSearch): Filters {
  const { q, tag, license, maintenance, code, scoreMin, scoreMax, starsMin, starsMax, gainMin, noFlags, official } =
    search;
  return useMemo(
    () => ({
      q,
      tag,
      license,
      maintenance,
      code,
      scoreMin,
      scoreMax,
      starsMin,
      starsMax,
      gainMin,
      noFlags,
      official,
    }),
    [q, tag, license, maintenance, code, scoreMin, scoreMax, starsMin, starsMax, gainMin, noFlags, official],
  );
}

/** The rows that pass the filters, and whether the rows have the code fact to filter by. */
function useShownRows(rows: readonly Row[], filters: Filters, runAt: string) {
  const uses = import.meta.env.CODE_USES;
  // Catalogs have no code fact: on their list the choice is hidden and a code choice from the address is ignored.
  const codeFilter = useMemo(() => rows.some((row) => `${row.kind}/${row.id}` in uses), [rows, uses]);
  const shown = useMemo(
    () => filterRows(rows, codeFilter ? filters : { ...filters, code: [] }, runAt, uses),
    [rows, filters, runAt, codeFilter, uses],
  );
  return { shown, codeFilter };
}

/** A list page: filters, column choice, the table and its pages, all held in the search parameters. */
export function ListPage({ title, intro, rows, runAt, search, onSearchChange }: Props) {
  const { t, i18n } = useLingui();
  const tags = useMemo(() => [...new Set(rows.flatMap((row) => row.tags))].toSorted(), [rows]);
  const filters = useFilters(search);
  const { shown, codeFilter } = useShownRows(rows, filters, runAt);
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const page = Math.min(search.page, pages);
  // A filter change returns to the first page.
  const onFilterChange = (patch: Partial<Filters>) => onSearchChange({ ...patch, page: 1 }, 'q' in patch);
  return (
    <Stack gap="md">
      <Title order={1}>{title}</Title>
      {intro !== undefined && <Text>{intro}</Text>}
      <Text c="dimmed" role="status">
        <Trans id="list.count">
          {shown.length} of {rows.length} items
        </Trans>
      </Text>
      <details className="disclosure">
        <summary>
          <Trans id="list.filters">Filters</Trans>
        </summary>
        <ListFilters filters={search} tags={tags} codeFilter={codeFilter} onChange={onFilterChange} />
      </details>
      <details className="disclosure">
        <summary>
          <Trans id="list.columns">Columns</Trans>
        </summary>
        <ColumnChooser value={search.cols} onChange={(cols: ColumnId[]) => onSearchChange({ cols }, false)} />
      </details>
      <ListTable
        rows={shown}
        caption={t({ id: 'list.caption', message: 'Items, sorted by the chosen column' })}
        sort={parseSort(search.sort)}
        cols={search.cols}
        page={page}
        onSortChange={({ id, desc }) => onSearchChange({ sort: `${id}.${desc ? 'desc' : 'asc'}` }, false)}
      />
      {pages > 1 && (
        <Pagination
          total={pages}
          value={page}
          classNames={{ control: 'page-link' }}
          onChange={(next) => onSearchChange({ page: next }, false)}
          getControlProps={(control) => ({ 'aria-label': i18n._(pageControlLabels[control]) })}
          getItemProps={(item) => ({ 'aria-label': t({ id: 'list.page', message: `Page ${item}` }) })}
        />
      )}
    </Stack>
  );
}
