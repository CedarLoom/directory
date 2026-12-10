import { useLingui } from '@lingui/react/macro';
import { Anchor, Text, Title } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { kindLabels } from '../labels.ts';
import type { SkillBoard } from '../list-search.ts';
import { kindPaths } from '../vocabulary.ts';
import type { TileRow } from './front-tiles.ts';
import './catalog.ts';

const AnchorLink = createLink(Anchor);

/** A tile row as the page shows it. */
interface ShownRow {
  row: TileRow;
  /** The tile's figure, shown at the row's end. */
  figure: ReactNode;
  /** A fact beside the kind, such as a date. */
  detail?: ReactNode;
}

interface MoreLink {
  label: ReactNode;
  board: SkillBoard;
  sort: string;
}

interface Props {
  id: string;
  title: ReactNode;
  scope: ReactNode;
  rows: readonly ShownRow[];
  /** The columns of 12 the tile spans on a wide screen. */
  span?: 4 | 8 | 12;
  note?: ReactNode;
  more?: MoreLink;
}

/** One front page tile: its title and scope, then its rows; without rows, nothing. */
export function Tile({ id, title, scope, rows, span = 4, note, more }: Props) {
  const { i18n } = useLingui();
  if (rows.length === 0) return null;
  return (
    <section className="tile" data-span={span} aria-labelledby={`tile-${id}`}>
      <Title order={2} size="h3" id={`tile-${id}`}>
        {title}
      </Title>
      <Text size="sm" c="dimmed">
        {scope}
      </Text>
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
      {more !== undefined && (
        <div className="tile-more">
          <AnchorLink to="/$kind/" params={{ kind: 'skill' }} search={{ board: more.board, sort: more.sort }}>
            {more.label}
          </AnchorLink>
        </div>
      )}
      {note !== undefined && (
        <Text size="sm" c="dimmed">
          {note}
        </Text>
      )}
    </section>
  );
}
