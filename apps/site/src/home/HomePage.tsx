import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Stack, Text, Title } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import type { MetaFile } from '../data-types.ts';
import { SafetyLine, ScoreBadge } from '../glance/GlanceValues.tsx';
import { kindLabels, kindPluralLabels } from '../labels.ts';
import { kinds } from '../vocabulary.ts';
import type { FrontTiles, TileRow } from './front-tiles.ts';

const AnchorLink = createLink(Anchor);

interface TileProps<R extends TileRow> {
  id: string;
  title: ReactNode;
  scope: ReactNode;
  rows: readonly R[];
  /** The tile's figure for a row, shown at its end. */
  figure: (row: R) => ReactNode;
  /** A fact beside the kind, such as a date. */
  detail?: (row: R) => ReactNode;
  /** The columns of 12 the tile spans on a wide screen. */
  span?: 4 | 8 | 12;
  note?: ReactNode;
}

function Tile<R extends TileRow>({ id, title, scope, rows, figure, detail, span = 4, note }: TileProps<R>) {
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
          <Trans id="home.tile.empty">Data for this tile is still being collected.</Trans>
        </Text>
      ) : (
        <ol className="tile-list">
          {rows.map((row) => (
            <li key={row.id} className="tile-row">
              <div className="tile-item">
                <AnchorLink to="/$kind/$id/" params={{ kind: row.kind, id: row.id }}>
                  {row.name}
                </AnchorLink>
                <span className="tile-meta">
                  <span>{i18n._(kindLabels[row.kind])}</span>
                  {detail !== undefined && <span>{detail(row)}</span>}
                </span>
              </div>
              <div className="tile-figure">{figure(row)}</div>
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

/** The front page: what the Directory holds and the tiles of what changed in the latest data. */
export function HomePage({ meta, tiles }: { meta: MetaFile; tiles: FrontTiles }) {
  const { i18n } = useLingui();
  const day = (date: string) => i18n.date(date, { dateStyle: 'medium', timeZone: 'UTC' });
  const dataDate = day(meta.runAt);
  const signed = (value: number) => i18n.number(value, { maximumFractionDigits: 1, signDisplay: 'always' });
  return (
    <Stack gap="xl">
      <Stack gap="sm">
        <Title order={1}>
          <Trans id="home.heading">Claude Code extensions, scored</Trans>
        </Title>
        <Text size="lg">
          <Trans id="home.lead">
            The Directory lists Claude Code plugins, skills, agents, hooks, MCP servers and output styles and scores
            each by an open rubric on maintenance, license, structure and safety.
          </Trans>
        </Text>
        <ul className="kind-counts">
          {kinds.map((kind) => (
            <li key={kind}>
              <AnchorLink to="/$kind/" params={{ kind }}>
                <strong>{i18n.number(meta.stats.itemsByKind[kind])}</strong>&nbsp;{i18n._(kindPluralLabels[kind])}
              </AnchorLink>
            </li>
          ))}
        </ul>
        <Text size="sm" c="dimmed">
          <Trans id="home.tiles.rules">
            Data as of {dataDate}. Each tile lists a repository once, with at most 6 items.
          </Trans>
        </Text>
      </Stack>
      <div className="tiles">
        <Tile
          id="rising"
          title={<Trans id="home.rising.title">Rising</Trans>}
          scope={
            <Trans id="home.rising.window">
              Star gain of the item's repository in the 30 days to {dataDate}, from 50 stars or more at the start.
            </Trans>
          }
          rows={tiles.rising}
          figure={(row) => {
            const gain = signed(row.gain);
            return <Trans id="home.rising.gain">{gain} stars</Trans>;
          }}
          span={8}
        />
        <Tile
          id="safety"
          title={<Trans id="home.safety.title">Safety watch</Trans>}
          scope={<Trans id="home.safety.window">Items with safety flags on {dataDate}, most flags first.</Trans>}
          rows={tiles.safety}
          figure={(row) => <SafetyLine flagCount={row.flagCount} />}
          note={
            <Trans id="home.safety.note">
              Flags point at patterns that need care. They are no audit: an item without flags is not proven safe.
            </Trans>
          }
        />
        <Tile
          id="new"
          title={<Trans id="home.new.title">New</Trans>}
          scope={<Trans id="home.new.window">First listed in the 7 days to {dataDate}, by score.</Trans>}
          rows={tiles.new}
          figure={(row) => <ScoreBadge score={row.score} />}
          detail={(row) => {
            const listed = day(row.listed);
            return <Trans id="home.new.listed">listed {listed}</Trans>;
          }}
        />
        <Tile
          id="movers"
          title={<Trans id="home.movers.title">Score movers</Trans>}
          scope={<Trans id="home.movers.window">Score changed by 5 points or more in the 30 days to {dataDate}.</Trans>}
          rows={tiles.movers}
          figure={(row) => {
            const change = signed(row.change);
            return <Trans id="home.movers.change">{change} points</Trans>;
          }}
        />
        <Tile
          id="releases"
          title={<Trans id="home.releases.title">Fresh releases</Trans>}
          scope={<Trans id="home.releases.window">GitHub releases in the 14 days to {dataDate}.</Trans>}
          rows={tiles.releases}
          figure={(row) => row.tag}
          detail={(row) => {
            const released = day(row.date);
            return <Trans id="home.releases.date">released {released}</Trans>;
          }}
        />
        <Tile
          id="top"
          title={<Trans id="home.top.title">Top rated</Trans>}
          scope={<Trans id="home.top.window">Highest score on {dataDate}.</Trans>}
          rows={tiles.top}
          figure={(row) => <ScoreBadge score={row.score} />}
          span={12}
        />
      </div>
    </Stack>
  );
}
