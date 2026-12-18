import { msg } from '@lingui/core/macro';
import { Trans, useLingui } from '@lingui/react/macro';
import { Badge, Button, Group, NativeSelect, Pagination, Stack, Text, Title } from '@mantine/core';
import { type ReactNode, type RefObject, useMemo, useRef, useState } from 'react';
import type { Kind, Row } from '../data-types.ts';
import { type ChoiceCounts, choiceCounts, filterRows } from '../filter-rows.ts';
import { ToggleButtons } from '../layout/ToggleButtons.tsx';
import { skillBoardLabels, sortDirectionLabels, sortLabels } from '../labels.ts';
import {
  boardDefaultSort,
  type ListFilters as Filters,
  type ListSearch,
  pageSize,
  type SkillBoard,
  type SortId,
  skillBoards,
  skillSortIds,
  sortField,
  sortIds,
} from '../list-search.ts';
import { activePanelFilterCount, clearedPanelFilters } from '../panel-filters.ts';
import { sortRows } from '../sort-rows.ts';
import { ItemCard } from './ItemCard.tsx';
import { ListFilters } from './ListFilters.tsx';
import { codeUses, type ListPreview } from './list-preview.ts';
import { SearchInput } from './SearchInput.tsx';
import './catalog.ts';

const skillSortSet: ReadonlySet<string> = new Set(skillSortIds);

type Preview = Omit<ListPreview, 'rows'>;

interface Props {
  title: ReactNode;
  kind?: Kind;
  rows: readonly Row[];
  /** What the default search shows of the whole list, while `rows` holds only its first page. */
  preview?: Preview | undefined;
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
function useFilters(search: ListSearch, kind: Kind | undefined): Filters {
  const { q, tag, category, agent, license, maintenance, code, noFlags, official, makers } = search;
  const { scoreMin, scoreMax, starsMin, starsMax, gainMin } = search;
  const board: SkillBoard = kind === 'skill' ? search.board : 'all';
  return useMemo(
    () => ({
      q,
      board,
      tag,
      category,
      agent,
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
      makers,
    }),
    [
      q,
      board,
      tag,
      category,
      agent,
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
      makers,
    ],
  );
}

/** Accessible board switcher on the Skills list for All, All time, Trending and Hot views. */
function SkillBoards({
  kind,
  board,
  onSelect,
}: {
  kind: Kind | undefined;
  board: SkillBoard;
  onSelect: (next: SkillBoard) => void;
}) {
  const { t, i18n } = useLingui();
  if (kind !== 'skill') return null;
  return (
    <Stack gap="xs">
      <ToggleButtons
        label={t({ id: 'list.boards', message: 'Skill lists' })}
        options={skillBoards.map((option) => ({ value: option, label: i18n._(skillBoardLabels[option]) }))}
        value={board}
        onSelect={onSelect}
      />
      {board !== 'all' && (
        <Text size="sm" c="dimmed">
          <Trans id="list.boardsNote">
            All time, Trending and Hot rankings come from skills.sh and are not counted in the Directory score.
          </Trans>
        </Text>
      )}
    </Stack>
  );
}

/** Each sort of the list, high or late values first and then low or early ones. */
function SortSelect({
  value,
  kind,
  onChange,
}: {
  value: string;
  kind: Kind | undefined;
  onChange: (sort: string) => void;
}) {
  const { t, i18n } = useLingui();
  const available = kind === 'skill' ? sortIds : sortIds.filter((id) => !skillSortSet.has(id));
  const options = available.flatMap((id) =>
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
function ItemCards({ rows, sortBy }: { rows: readonly Row[]; sortBy: SortId }) {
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
        // An id is unique within its kind only: a plugin and a root skill of one folder can share it.
        <li key={`${row.kind}/${row.id}`}>
          <ItemCard row={row} sortBy={sortBy} />
        </li>
      ))}
    </ul>
  );
}

/** The Filters panel, opened when filters of it get set while none was, with the count of those set. */
function FiltersPanel({
  filters,
  tags,
  counts,
  count,
  clears,
  summaryRef,
  onChange,
}: {
  filters: Filters;
  tags: readonly string[];
  counts: ChoiceCounts;
  count: number;
  /** How often the panel was cleared: each clear renews the fields, so a bound drops text the search never took. */
  clears: number;
  summaryRef: RefObject<HTMLElement | null>;
  onChange: (patch: Partial<Filters>) => void;
}) {
  const [open, setOpen] = useState(count > 0);
  const [shownCount, setShownCount] = useState(count);
  // Filters from the address, as on hydration or by the back button, open the panel; clearing them leaves it as it is.
  if (count !== shownCount) {
    setShownCount(count);
    if (shownCount === 0) setOpen(true);
  }
  return (
    <details className="disclosure" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary ref={summaryRef}>
        <Trans id="list.filters">Filters</Trans>
        {count > 0 && (
          <Badge component="span" variant="light" tt="none" ml="xs">
            <Trans id="list.filtersActive">{count} active</Trans>
          </Badge>
        )}
      </summary>
      <ListFilters key={clears} filters={filters} tags={tags} counts={counts} onChange={onChange} />
    </details>
  );
}

/**
 * The count of the items shown, a button that clears the Filters panel while filters of it are set, then the panel.
 */
function FilterControls({
  shown,
  total,
  filters,
  tags,
  counts,
  onChange,
}: {
  shown: number;
  total: number;
  filters: Filters;
  tags: readonly string[];
  counts: ChoiceCounts;
  onChange: (patch: Partial<Filters>) => void;
}) {
  const count = activePanelFilterCount(filters);
  const [clears, setClears] = useState(0);
  const summaryRef = useRef<HTMLElement>(null);
  const clear = () => {
    onChange(clearedPanelFilters);
    setClears((previous) => previous + 1);
    // The button goes with the filters, so the focus moves to the panel it cleared.
    summaryRef.current?.focus();
  };
  return (
    <>
      <Group gap="sm">
        <Text c="dimmed" role="status">
          <Trans id="list.count">
            {shown} of {total} items
          </Trans>
        </Text>
        {count > 0 && (
          <Button className="clear-filters" variant="default" size="xs" onClick={clear}>
            <Trans id="list.clearFilters">Clear filters</Trans>
          </Button>
        )}
      </Group>
      <FiltersPanel
        filters={filters}
        tags={tags}
        counts={counts}
        count={count}
        clears={clears}
        summaryRef={summaryRef}
        onChange={onChange}
      />
    </>
  );
}

/** Falls back to score descending when a non-skill URL carries a skills.sh-only sort. */
function effectiveSort(sort: string, kind: Kind | undefined): string {
  return kind !== 'skill' && skillSortSet.has(sortField(sort)) ? 'score.desc' : sort;
}

/** Page controls shown when the filtered list spans more than one page. */
function ListPagination({ pages, page, onChange }: { pages: number; page: number; onChange: (next: number) => void }) {
  const { t, i18n } = useLingui();
  if (pages <= 1) return null;
  return (
    <Pagination
      total={pages}
      value={page}
      classNames={{ control: 'page-link' }}
      onChange={onChange}
      getControlProps={(control) => ({ 'aria-label': i18n._(pageControlLabels[control]) })}
      getItemProps={(item) => ({ 'aria-label': t({ id: 'list.page', message: `Page ${item}` }) })}
    />
  );
}

/** What the list shows of its rows, or of the preview while `rows` holds only its first page. */
function useListView(
  { rows, preview }: { rows: readonly Row[]; preview: Preview | undefined },
  filters: Filters,
  sort: string,
  runAt: string,
) {
  const tags = useMemo(
    () => preview?.tags ?? [...new Set(rows.flatMap((row) => row.tags))].toSorted(),
    [rows, preview],
  );
  const shown = useMemo(() => filterRows(rows, filters, runAt, codeUses), [rows, filters, runAt]);
  const counts = useMemo(
    () => preview?.counts ?? choiceCounts(rows, filters, runAt, codeUses),
    [rows, preview, filters, runAt],
  );
  const sorted = useMemo(() => sortRows(shown, sort), [shown, sort]);
  return { tags, counts, sorted, shown: preview?.shown ?? shown.length, total: preview?.total ?? rows.length };
}

/**
 * A list page: search, filters, sort, the item cards and their pages, all held in the search parameters. With a
 * preview, its controls wait, disabled, for the rows.
 */
export function ListPage({ title, kind, rows, preview, runAt, search, onSearchChange }: Props) {
  const filters = useFilters(search, kind);
  const sort = effectiveSort(search.sort, kind);
  const view = useListView({ rows, preview }, filters, sort, runAt);
  const pages = Math.max(1, Math.ceil(view.shown / pageSize));
  const page = Math.min(search.page, pages);
  // A filter change returns to the first page.
  const onFilterChange = (patch: Partial<Filters>) => onSearchChange({ ...patch, page: 1 }, 'q' in patch);
  const loading = preview !== undefined;
  return (
    <fieldset className="list-page" disabled={loading} aria-busy={loading}>
      <Stack gap="md">
        <Title order={1}>{title}</Title>
        <SkillBoards
          kind={kind}
          board={search.board}
          onSelect={(board) => onSearchChange({ board, sort: boardDefaultSort[board], page: 1 }, false)}
        />
        <div className="list-search">
          <SearchInput
            label={<Trans id="filter.q">Search names, repositories, tags and summaries</Trans>}
            value={search.q}
            onChange={(q) => onFilterChange({ q })}
          />
        </div>
        <FilterControls
          shown={view.shown}
          total={view.total}
          filters={filters}
          tags={view.tags}
          counts={view.counts}
          onChange={onFilterChange}
        />
        <SortSelect value={sort} kind={kind} onChange={(next) => onSearchChange({ sort: next }, false)} />
        <ItemCards rows={view.sorted.slice((page - 1) * pageSize, page * pageSize)} sortBy={sortField(sort)} />
        <ListPagination pages={pages} page={page} onChange={(next) => onSearchChange({ page: next }, false)} />
      </Stack>
    </fieldset>
  );
}
