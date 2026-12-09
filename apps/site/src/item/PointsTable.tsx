import { Trans, useLingui } from '@lingui/react/macro';
import { Table } from '@mantine/core';
import type { ReactNode } from 'react';
import { ScrollTable } from '../layout/ScrollTable.tsx';

/** A table of rubric signals: each row names a signal, the value measured and its points. */
export function PointsTable({ children }: { children: ReactNode }) {
  return (
    <ScrollTable
      headers={[
        <Trans key="item.signal" id="item.signal">
          Signal
        </Trans>,
        <Trans key="item.measured" id="item.measured">
          Measured
        </Trans>,
        <Trans key="item.points" id="item.points">
          Points
        </Trans>,
      ]}
    >
      {children}
    </ScrollTable>
  );
}

/** The points of one signal out of its maximum. */
export function PointsCell({ part }: { part: { points: number; max: number } }) {
  const { i18n } = useLingui();
  const points = i18n.number(part.points, { maximumFractionDigits: 1 });
  const max = i18n.number(part.max, { maximumFractionDigits: 1 });
  return (
    <Table.Td data-numeric>
      <Trans id="item.pointsOf">
        {points} of {max}
      </Trans>
    </Table.Td>
  );
}
