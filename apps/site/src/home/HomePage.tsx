import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Stack, Text, Title } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import type { MetaFile } from '../data-types.ts';
import { SafetyLine, ScoreBadge } from '../glance/GlanceValues.tsx';
import { kindPluralLabels } from '../labels.ts';
import { kindPaths, kinds } from '../vocabulary.ts';
import type { FrontTiles } from './front-tiles.ts';
import { Tile } from './Tile.tsx';
import './catalog.ts';

const AnchorLink = createLink(Anchor);

function useFormats() {
  const { i18n } = useLingui();
  return {
    day: (date: string) => i18n.date(date, { dateStyle: 'medium', timeZone: 'UTC' }),
    count: (value: number) => i18n.number(value),
    signed: (value: number) => i18n.number(value, { maximumFractionDigits: 1, signDisplay: 'always' }),
  };
}

function Intro({ meta, dataDate, hasTiles }: { meta: MetaFile; dataDate: string; hasTiles: boolean }) {
  const { i18n } = useLingui();
  return (
    <Stack gap="sm">
      <Title order={1}>
        <Trans id="home.heading">Skills and plugins for coding agents, scored</Trans>
      </Title>
      <Text size="lg" c="dimmed">
        <Trans id="home.lead">
          Find skills and plugins for coding agents: Claude Code, Codex, Antigravity and OpenCode. Each item has a score
          from 0 to 100, built from public facts such as how recently it was updated, its license and risky patterns in
          its files, and names the agents it works in.
        </Trans>
      </Text>
      <Text>
        <Trans id="home.start">
          Pick a kind below to see its items, highest score first, or read{' '}
          <Anchor href={`${import.meta.env.BASE_URL}method/`} underline="always">
            how the score works
          </Anchor>{' '}
          and{' '}
          <Anchor href={`${import.meta.env.BASE_URL}method/#works-in-heading`} underline="always">
            how each agent is read
          </Anchor>
          .
        </Trans>
      </Text>
      <ul className="kind-counts">
        {kinds.map((kind) => (
          <li key={kind}>
            <AnchorLink to="/$kind/" params={{ kind: kindPaths[kind] }}>
              <strong>{i18n.number(meta.stats.itemsByKind[kind])}</strong>&nbsp;{i18n._(kindPluralLabels[kind])}
            </AnchorLink>
          </li>
        ))}
      </ul>
      {hasTiles && (
        <Text size="sm" c="dimmed">
          <Trans id="home.tiles.rules">
            Data as of {dataDate}. Each ranked list below shows up to 6 items, one per repository.
          </Trans>
        </Text>
      )}
    </Stack>
  );
}

/** The makers' plugin as one card beside the intro, shown whatever its rank; nothing without a makers' plugin. */
function FromMakersCard({ rows }: { rows: FrontTiles['fromMakers'] }) {
  const plugin = rows.find((row) => row.kind === 'plugin');
  if (plugin === undefined) return null;
  return (
    <section className="tile makers-card" aria-labelledby="tile-from-makers">
      <Title order={2} size="h3" id="tile-from-makers">
        <span className="makers-eyebrow">
          <Trans id="home.fromMakers.title">From the makers of this Directory</Trans>
        </span>{' '}
        CedarLoom
      </Title>
      <Text size="sm">
        <Trans id="home.fromMakers.pitch">
          One plugin that makes your coding agent plan, test and review its own work, with more checks for a risky task
          than for a small one.
        </Trans>
      </Text>
      <span className="makers-cta">
        <AnchorLink to="/$kind/$id/" params={{ kind: kindPaths[plugin.kind], id: plugin.id }}>
          <Trans id="home.fromMakers.cta">See the plugin</Trans>
        </AnchorLink>
      </span>
      <Text size="xs" c="dimmed">
        <Trans id="home.fromMakers.note">Scored with the same rubric as every other item.</Trans>
      </Text>
    </section>
  );
}

function RisingTile({ rows, dataDate }: { rows: FrontTiles['rising']; dataDate: string }) {
  const { signed } = useFormats();
  return (
    <Tile
      id="rising"
      title={<Trans id="home.rising.title">Rising</Trans>}
      scope={
        <Trans id="home.rising.window">
          Star gain of the item's repository in the 30 days to {dataDate}, from 50 stars or more at the start.
        </Trans>
      }
      rows={rows.map((row) => {
        const gain = signed(row.gain);
        return { row, figure: <Trans id="home.rising.gain">{gain} stars</Trans> };
      })}
      span={8}
    />
  );
}

function SafetyTile({ rows, dataDate }: { rows: FrontTiles['safety']; dataDate: string }) {
  return (
    <Tile
      id="safety"
      title={<Trans id="home.safety.title">Safety watch</Trans>}
      scope={
        <Trans id="home.safety.window">
          Items with safety flags on {dataDate}, the most serious first, then the most flags.
        </Trans>
      }
      rows={rows.map((row) => ({ row, figure: <SafetyLine flagCount={row.flagCount} top={row.top} /> }))}
      note={
        <Trans id="home.safety.note">
          Flags point at patterns that need care. They are not a security audit: an item without flags is not proven
          safe.
        </Trans>
      }
    />
  );
}

function NewTile({ rows, dataDate }: { rows: FrontTiles['new']; dataDate: string }) {
  const { day } = useFormats();
  return (
    <Tile
      id="new"
      title={<Trans id="home.new.title">New</Trans>}
      scope={<Trans id="home.new.window">First listed in the 7 days to {dataDate}, by score.</Trans>}
      rows={rows.map((row) => {
        const listed = day(row.listed);
        return {
          row,
          figure: <ScoreBadge score={row.score} />,
          detail: <Trans id="home.new.listed">listed {listed}</Trans>,
        };
      })}
    />
  );
}

function ScoreChangeTile({
  id,
  title,
  rows,
  dataDate,
}: {
  id: string;
  title: ReactNode;
  rows: FrontTiles['gainers'];
  dataDate: string;
}) {
  const { signed } = useFormats();
  return (
    <Tile
      id={id}
      title={title}
      scope={
        <Trans id="home.scoreChange.window">
          Score changed by 5 points or more in the 30 days to {dataDate}, under the same rubric version.
        </Trans>
      }
      rows={rows.map((row) => {
        const change = signed(row.change);
        return { row, figure: <Trans id="home.scoreChange.change">{change} points</Trans> };
      })}
    />
  );
}

function StarsTile({ rows, dataDate }: { rows: FrontTiles['stars']; dataDate: string }) {
  const { count } = useFormats();
  return (
    <Tile
      id="stars"
      title={<Trans id="home.stars.title">Most starred</Trans>}
      scope={<Trans id="home.stars.window">GitHub stars of the item's repository on {dataDate}.</Trans>}
      rows={rows.map((row) => {
        const stars = count(row.stars);
        return { row, figure: <Trans id="home.stars.count">{stars} stars</Trans> };
      })}
    />
  );
}

function ComplementsTile({ rows, dataDate }: { rows: FrontTiles['complements']; dataDate: string }) {
  return (
    <Tile
      id="complements"
      title={<Trans id="home.complements.title">Pairs well with CedarLoom</Trans>}
      scope={
        <Trans id="home.complements.window">
          Items the summary model labeled as complementing CedarLoom on {dataDate}, by score.
        </Trans>
      }
      rows={rows.map((row) => ({ row, figure: <ScoreBadge score={row.score} /> }))}
    />
  );
}

function ReleasesTile({ rows, dataDate }: { rows: FrontTiles['releases']; dataDate: string }) {
  const { day } = useFormats();
  return (
    <Tile
      id="releases"
      title={<Trans id="home.releases.title">Fresh releases</Trans>}
      scope={<Trans id="home.releases.window">GitHub releases in the 14 days to {dataDate}.</Trans>}
      rows={rows.map((row) => {
        const released = day(row.date);
        return { row, figure: row.tag, detail: <Trans id="home.releases.date">released {released}</Trans> };
      })}
    />
  );
}

function TopTile({ rows, dataDate }: { rows: FrontTiles['top']; dataDate: string }) {
  return (
    <Tile
      id="top"
      title={<Trans id="home.top.title">Top rated</Trans>}
      scope={<Trans id="home.top.window">Highest score on {dataDate}.</Trans>}
      rows={rows.map((row) => ({ row, figure: <ScoreBadge score={row.score} /> }))}
      span={12}
    />
  );
}

/** The front page: what the Directory holds and the tiles of what stands out in the latest data. */
export function HomePage({ meta, tiles }: { meta: MetaFile; tiles: FrontTiles }) {
  const { day } = useFormats();
  const dataDate = day(meta.runAt);
  const { fromMakers, ...ranked } = tiles;
  const hasRankedTiles = Object.values(ranked).some((rows) => rows.length > 0);
  return (
    <Stack gap="xl">
      <div className="home-top">
        <Intro meta={meta} dataDate={dataDate} hasTiles={hasRankedTiles} />
        <FromMakersCard rows={fromMakers} />
      </div>
      <div className="tiles">
        <TopTile rows={tiles.top} dataDate={dataDate} />
        <StarsTile rows={tiles.stars} dataDate={dataDate} />
        <NewTile rows={tiles.new} dataDate={dataDate} />
        <ComplementsTile rows={tiles.complements} dataDate={dataDate} />
        <RisingTile rows={tiles.rising} dataDate={dataDate} />
        <SafetyTile rows={tiles.safety} dataDate={dataDate} />
        <ScoreChangeTile
          id="gainers"
          title={<Trans id="home.gainers.title">Score gainers</Trans>}
          rows={tiles.gainers}
          dataDate={dataDate}
        />
        <ScoreChangeTile
          id="losers"
          title={<Trans id="home.losers.title">Score losers</Trans>}
          rows={tiles.losers}
          dataDate={dataDate}
        />
        <ReleasesTile rows={tiles.releases} dataDate={dataDate} />
      </div>
    </Stack>
  );
}
