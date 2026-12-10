import { Trans, useLingui } from '@lingui/react/macro';
import { Table, Title } from '@mantine/core';
import type { ItemRecord, Rubric } from '../data-types.ts';
import { flagLabels, signalName } from '../labels.ts';
import { type Measured, measuredValue } from './measured-value.ts';
import { ClosedGate, PointsCell, PointsTable } from '../points/PointsTable.tsx';
import './catalog.ts';

type Score = NonNullable<ItemRecord['score']>;

function MeasuredCell({ measured }: { measured: Measured }) {
  const { i18n } = useLingui();
  switch (measured.type) {
    case 'date':
      return i18n.date(measured.value, { dateStyle: 'medium', timeZone: 'UTC' });
    case 'number':
      return i18n.number(measured.value);
    case 'yes-no':
      return measured.value ? <Trans id="item.yes">yes</Trans> : <Trans id="item.no">no</Trans>;
    case 'text':
      return measured.value;
    case 'message':
      return i18n._(measured.value);
    case 'flags':
      return measured.value.length === 0 ? (
        <Trans id="item.flagsNone">none</Trans>
      ) : (
        measured.value.map((flag) => i18n._(flagLabels[flag])).join(' ')
      );
    default:
      return <Trans id="item.notMeasured">not measured</Trans>;
  }
}

function PartRow({
  record,
  rubric,
  part,
}: {
  record: ItemRecord;
  rubric: Rubric | undefined;
  part: Score['parts'][number];
}) {
  const { i18n } = useLingui();
  return (
    <Table.Tr>
      <Table.Th scope="row">{signalName(i18n, part.signal)}</Table.Th>
      <Table.Td>
        <MeasuredCell measured={measuredValue(record, part.signal, rubric)} />
        {part.closedGate !== undefined && <ClosedGate gate={part.closedGate} />}
      </Table.Td>
      <PointsCell part={part} />
    </Table.Tr>
  );
}

/** The points of each rubric signal beside the value the collector measured. */
export function ScoreBreakdown({
  record,
  score,
  rubric,
}: {
  record: ItemRecord;
  score: Score;
  rubric: Rubric | undefined;
}) {
  const { i18n } = useLingui();
  const total = i18n.number(score.total, { maximumFractionDigits: 1 });
  const version = score.rubric.version;
  return (
    <section aria-labelledby="score-heading">
      <Title order={2} id="score-heading">
        <Trans id="item.scoreHeading">
          Score {total} of 100, rubric {version}
        </Trans>
      </Title>
      <PointsTable>
        {score.parts.map((part) => (
          <PartRow key={part.signal} record={record} rubric={rubric} part={part} />
        ))}
      </PointsTable>
    </section>
  );
}
