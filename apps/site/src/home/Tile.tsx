import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Text, Title } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { kindLabels } from '../labels.ts';
import { kindPaths } from '../vocabulary.ts';
import type { TileRow } from './front-tiles.ts';

const AnchorLink = createLink(Anchor);

/** A tile row as the page shows it. */
interface ShownRow {
  row: TileRow;
  /** The tile's figure, shown at the row's end. */
  figure: ReactNode;
  /** A fact beside the kind, such as a date. */
  detail?: ReactNode;
}

interface Props {
  id: string;
  title: ReactNode;
  scope: ReactNode;
  rows: readonly ShownRow[];
  /** The columns of 12 the tile spans on a wide screen. */
  span?: 4 | 8 | 12;
  note?: ReactNode;
}

/** One front page tile: its title and scope, then its rows or, without rows, its empty state. */
export function Tile({ id, title, scope, rows, span = 4, note }: Props) {
  const { i18n } = useLingui();
  return (
    <section className="tile" data-span={span} aria-labelledby={`tile-${id}`}>
      <Title order={2} size="h3" id={`tile-${id}`}>
        {title}
      </Title>
      <Text size="sm" c="dimmed">
        {scope}
      </Text>
      {rows.length === 0 ? (
        <Text>
          <Trans id="home.tile.empty">Fewer than 3 items fit this list in the current data.</Trans>
        </Text>
      ) : (
        <ol className="tile-list">
          {rows.map(({ row, figure, detail }) => (
            <li key={row.id} className="tile-row">
              <div className="tile-item">
                <AnchorLink to="/$kind/$id/" params={{ kind: kindPaths[row.kind], id: row.id }}>
                  {row.name}
                </AnchorLink>
                <span className="tile-meta">
                  <span>{i18n._(kindLabels[row.kind])}</span>
                  {detail !== undefined && <span>{detail}</span>}
                </span>
              </div>
              <div className="tile-figure">{figure}</div>
            </li>
          ))}
        </ol>
      )}
      {note !== undefined && (
        <Text size="sm" c="dimmed">
          {note}
        </Text>
      )}
    </section>
  );
}
