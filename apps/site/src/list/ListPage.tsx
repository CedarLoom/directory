import { msg } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import { NativeSelect, Pagination, Stack, Text, Title } from '@mantine/core';
import { type ReactNode, useMemo } from 'react';
import type { Row } from '../data-types.ts';
import { filterRows } from '../filter-rows.ts';
import { sortDirectionLabels, sortLabels } from '../labels.ts';
import { type ListFilters as Filters, type ListSearch, sortIds } from '../list-search.ts';
import { sortRows } from '../sort-rows.ts';
import { ItemCard } from './ItemCard.tsx';
import { ListFilters } from './ListFilters.tsx';
import { SearchInput } from './SearchInput.tsx';

const pageSize = 50;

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

/** The filter fields of the search, as an object that a sort or page change leaves as it is. */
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

/** Each sort of the list, high or late values first and then low or early ones. */
function SortSelect({ value, onChange }: { value: string; onChange: (sort: string) => void }) {
  const { t, i18n } = useLingui();
  const options = sortIds.flatMap((id) =>
    (['desc', 'asc'] as const).map((direction) => {
      const field = i18n._(sortLabels[id]);
      const order = i18n._(sortDirectionLabels[direction]);
      return { value: `${id}.${direction}`, label: t({ id: 'list.sortOption', message: `${field}, ${order}` }) };
    }),
  );
  return (
    <NativeSelect
      label={<Trans id="list.sort">Sort by</Trans>}
      data={options}
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
      className="sort-select"
    />
  );
}

/** One page of the filtered and sorted items as cards. */
function ItemCards({ rows }: { rows: readonly Row[] }) {
  const { t } = useLingui();
  if (rows.length === 0)
    return (
      <Text>
        <Trans id="list.empty">No item matches these filters.</Trans>
      </Text>
    );
  return (
    <ul className="card-list" role="list" aria-label={t({ id: 'list.caption', message: 'Items' })}>
      {rows.map((row) => (
        // An id is unique within its kind only: a catalog and a root skill of one repository share it.
        <li key={`${row.kind}/${row.id}`}>
          <ItemCard row={row} />
        </li>
      ))}
    </ul>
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

/** A list page: search, filters, sort, the item cards and their pages, all held in the search parameters. */
export function ListPage({ title, intro, rows, runAt, search, onSearchChange }: Props) {
  const { t, i18n } = useLingui();
  const tags = useMemo(() => [...new Set(rows.flatMap((row) => row.tags))].toSorted(), [rows]);
  const filters = useFilters(search);
  const { shown, codeFilter } = useShownRows(rows, filters, runAt);
  const sorted = useMemo(() => sortRows(shown, search.sort), [shown, search.sort]);
  const pages = Math.max(1, Math.ceil(shown.length / pageSize));
  const page = Math.min(search.page, pages);
  // A filter change returns to the first page.
  const onFilterChange = (patch: Partial<Filters>) => onSearchChange({ ...patch, page: 1 }, 'q' in patch);
  return (
    <Stack gap="md">
      <Title order={1}>{title}</Title>
      {intro !== undefined && <Text>{intro}</Text>}
      <div className="list-search">
        <SearchInput
          label={<Trans id="filter.q">Search names, repositories, tags and summaries</Trans>}
          value={search.q}
          onChange={(q) => onFilterChange({ q })}
        />
      </div>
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
      <SortSelect value={search.sort} onChange={(sort) => onSearchChange({ sort }, false)} />
      <ItemCards rows={sorted.slice((page - 1) * pageSize, page * pageSize)} />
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
