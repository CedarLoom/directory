import type { MessageDescriptor } from '@lingui/core';
import { useLingui } from '@lingui/react';
import { Trans } from '@lingui/react/macro';
import { Table, UnstyledButton } from '@mantine/core';
import { type SortingState, useTable } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useRef } from 'react';
import type { Row } from '../data-types.ts';
import { columnLabels } from '../labels.ts';
import { type ColumnId, columnIds } from '../list-search.ts';
import { columns, numericColumns } from './columns.tsx';
import { features, pageSize } from './table-features.ts';
import { useGridKeys } from './use-grid-keys.ts';

interface TableView {
  sort: SortingState[number];
  cols: readonly ColumnId[];
  page: number;
}

interface Props extends TableView {
  rows: Row[];
  caption: string;
  onSortChange: (sort: SortingState[number]) => void;
}

// Score and name open a stacked row on a phone; each other fact follows on a line of its own, labeled.
const cellLabels: ReadonlyMap<string, MessageDescriptor> = new Map(
  Object.entries(columnLabels).filter(([id]) => id !== 'score' && id !== 'name'),
);

const sortIcons = { asc: ArrowUp, desc: ArrowDown, none: ArrowUpDown };
const ariaSort = { asc: 'ascending', desc: 'descending', none: undefined } as const;

function useListTable({ rows, sort, cols, page, onSortChange }: Omit<Props, 'caption'>) {
  return useTable({
    features,
    columns,
    data: rows,
    // An id is unique within its kind only: a catalog and a root skill of one repository share it.
    getRowId: (row) => `${row.kind}/${row.id}`,
    state: {
      sorting: [sort],
      columnVisibility: Object.fromEntries(columnIds.map((id) => [id, cols.includes(id)])),
      pagination: { pageIndex: page - 1, pageSize },
    },
    enableSortingRemoval: false,
    // The address holds one sort; a shift-click would otherwise add a second one and be dropped.
    enableMultiSort: false,
    onSortingChange: (updater) => {
      const [next] = typeof updater === 'function' ? updater([sort]) : updater;
      if (next !== undefined) onSortChange(next);
    },
  });
}

function NoMatch() {
  return (
    <p>
      <Trans id="list.empty">No item matches these filters.</Trans>
    </p>
  );
}

// The cell's column header names it for assistive technology; the label is for the eye.
function CellLabel({ column }: { column: string }) {
  const { _ } = useLingui();
  const label = cellLabels.get(column);
  if (label === undefined) return null;
  return (
    <span className="cell-label" aria-hidden="true">
      {_(label)}
    </span>
  );
}

function BodyRows({ table }: { table: ReturnType<typeof useListTable> }) {
  return (
    <Table.Tbody role="rowgroup">
      {table.getRowModel().rows.map((row) => (
        <Table.Tr key={row.id} role="row" className="list-row">
          {row.getVisibleCells().map((cell) => (
            <Table.Td key={cell.id} role="gridcell" data-numeric={numericColumns.has(cell.column.id) || undefined}>
              <CellLabel column={cell.column.id} />
              <table.FlexRender cell={cell} />
            </Table.Td>
          ))}
        </Table.Tr>
      ))}
    </Table.Tbody>
  );
}

/**
 * The list as a grid over rows already filtered: sorting, the chosen columns and one page of 50 rows.
 * The roles are explicit, as an engine may drop the table roles of the stacked phone layout (site.css).
 */
export function ListTable({ caption, ...view }: Props) {
  const ref = useRef<HTMLTableElement>(null);
  const grid = useGridKeys(ref);
  const table = useListTable(view);
  return (
    <>
      <Table.ScrollContainer minWidth={0}>
        <Table ref={ref} role="grid" highlightOnHover onKeyDown={grid.onKeyDown} onFocus={grid.onFocus}>
          <Table.Caption>{caption}</Table.Caption>
          <Table.Thead role="rowgroup">
            {table.getHeaderGroups().map((group) => (
              <Table.Tr key={group.id} role="row">
                {group.headers.map((header) => {
                  const direction = header.column.getIsSorted() || 'none';
                  const Icon = sortIcons[direction];
                  return (
                    <Table.Th
                      key={header.id}
                      role="columnheader"
                      aria-sort={ariaSort[direction]}
                      data-numeric={numericColumns.has(header.column.id) || undefined}
                    >
                      <UnstyledButton onClick={header.column.getToggleSortingHandler()} className="sort-button">
                        <table.FlexRender header={header} />
                        <Icon aria-hidden size="1em" />
                      </UnstyledButton>
                    </Table.Th>
                  );
                })}
              </Table.Tr>
            ))}
          </Table.Thead>
          <BodyRows table={table} />
        </Table>
      </Table.ScrollContainer>
      {view.rows.length === 0 && <NoMatch />}
    </>
  );
}
