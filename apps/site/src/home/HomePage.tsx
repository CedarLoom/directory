import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Stack, Text, Title } from '@mantine/core';
import { createLink } from '@tanstack/react-router';
import type { MetaFile } from '../data-types.ts';
import { SafetyLine, ScoreBadge } from '../glance/GlanceValues.tsx';
import { kindPluralLabels } from '../labels.ts';
import { kindPaths, kinds } from '../vocabulary.ts';
import type { FrontTiles } from './front-tiles.ts';
import { Tile } from './Tile.tsx';

const AnchorLink = createLink(Anchor);

function useFormats() {
  const { i18n } = useLingui();
  return {
    day: (date: string) => i18n.date(date, { dateStyle: 'medium', timeZone: 'UTC' }),
    signed: (value: number) => i18n.number(value, { maximumFractionDigits: 1, signDisplay: 'always' }),
  };
}

function Intro({ meta, dataDate }: { meta: MetaFile; dataDate: string }) {
  const { i18n } = useLingui();
  return (
    <Stack gap="sm">
      <Title order={1}>
        <Trans id="home.heading">Claude Code extensions, scored</Trans>
      </Title>
      <Text size="lg">
        <Trans id="home.lead">
          The Directory lists Claude Code plugins, skills, agents, hooks, MCP servers and output styles and scores each
          by an open rubric on maintenance, license, structure and safety.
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
      <Text size="sm" c="dimmed">
        <Trans id="home.tiles.rules">
          Data as of {dataDate}. Each tile lists a repository once, with at most 6 items.
        </Trans>
      </Text>
    </Stack>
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
          Flags point at patterns that need care. They are no audit: an item without flags is not proven safe.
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

function MoversTile({ rows, dataDate }: { rows: FrontTiles['movers']; dataDate: string }) {
  const { signed } = useFormats();
  return (
    <Tile
      id="movers"
      title={<Trans id="home.movers.title">Score movers</Trans>}
      scope={<Trans id="home.movers.window">Score changed by 5 points or more in the 30 days to {dataDate}.</Trans>}
      rows={rows.map((row) => {
        const change = signed(row.change);
        return { row, figure: <Trans id="home.movers.change">{change} points</Trans> };
      })}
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
  return (
    <Stack gap="xl">
      <Intro meta={meta} dataDate={dataDate} />
      <div className="tiles">
        <RisingTile rows={tiles.rising} dataDate={dataDate} />
        <SafetyTile rows={tiles.safety} dataDate={dataDate} />
        <NewTile rows={tiles.new} dataDate={dataDate} />
        <MoversTile rows={tiles.movers} dataDate={dataDate} />
        <ReleasesTile rows={tiles.releases} dataDate={dataDate} />
        <TopTile rows={tiles.top} dataDate={dataDate} />
      </div>
    </Stack>
  );
}
