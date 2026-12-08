import { Plural, Trans, useLingui } from '@lingui/react/macro';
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
    count: (value: number) => i18n.number(value),
    signed: (value: number) => i18n.number(value, { maximumFractionDigits: 1, signDisplay: 'always' }),
  };
}

function Intro({ meta, dataDate, hasTiles }: { meta: MetaFile; dataDate: string; hasTiles: boolean }) {
  const { i18n } = useLingui();
  return (
    <Stack gap="sm">
      <Title order={1}>
        <Trans id="home.heading">Claude Code extensions, scored</Trans>
      </Title>
      <Text size="lg" c="dimmed">
        <Trans id="home.lead">
          Find skills, plugins and MCP servers for Claude Code, Anthropic's coding assistant. Each item has a score from
          0 to 100, built from public facts such as how recently it was updated, its license and risky patterns in its
          files.
        </Trans>
      </Text>
      <Text>
        <Trans id="home.start">
          Pick a kind below to see its items, highest score first, or read{' '}
          <Anchor href={`${import.meta.env.BASE_URL}method/`} underline="always">
            how the score works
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

/** The makers' plugin as one card beside the intro, with a count of their other items; shown whatever its rank. */
function FromMakersCard({ rows }: { rows: FrontTiles['fromMakers'] }) {
  const [lead, ...others] = rows;
  if (lead === undefined) return null;
  const more = others.length;
  return (
    <aside className="tile makers-card" aria-labelledby="tile-from-makers">
      <Text className="makers-eyebrow">
        <Trans id="home.fromMakers.title">From the makers of this Directory</Trans>
      </Text>
      <Title order={2} size="h3" id="tile-from-makers">
        CedarLoom
      </Title>
      <Text size="sm">
        <Trans id="home.fromMakers.pitch">
          One plugin that makes your coding agent plan, test and review its own work, with more checks for a risky task
          than for a small one.
        </Trans>
      </Text>
      <div className="makers-actions">
        <span className="makers-cta">
          <AnchorLink to="/$kind/$id/" params={{ kind: kindPaths[lead.kind], id: lead.id }}>
            <Trans id="home.fromMakers.cta">See {lead.name}</Trans>
          </AnchorLink>
        </span>
        {more > 0 && (
          <Text size="sm" c="dimmed">
            <Plural id="home.fromMakers.more" value={more} one="and # more item" other="and # more items" />
          </Text>
        )}
      </div>
      <Text size="xs" c="dimmed">
        <Trans id="home.fromMakers.note">Scored with the same rubric as every other item.</Trans>
      </Text>
    </aside>
  );
}

function PopularSkillsTile({ rows, dataDate }: { rows: FrontTiles['popularSkills']; dataDate: string }) {
  const { count } = useFormats();
  return (
    <Tile
      id="popular-skills"
      title={<Trans id="home.popularSkills.title">Popular skills</Trans>}
      scope={<Trans id="home.popularSkills.window">All-time installs on skills.sh as of {dataDate}.</Trans>}
      rows={rows.map((row) => {
        const installs = count(row.installs);
        return { row, figure: <Trans id="home.popularSkills.installs">{installs} installs</Trans> };
      })}
      more={{
        label: <Trans id="home.popularSkills.more">All time skills</Trans>,
        board: 'all-time',
        sort: 'installs.desc',
      }}
    />
  );
}

function TrendingSkillsTile({ rows, dataDate }: { rows: FrontTiles['trendingSkills']; dataDate: string }) {
  const { count } = useFormats();
  return (
    <Tile
      id="trending-skills"
      title={<Trans id="home.trendingSkills.title">Trending skills</Trans>}
      scope={<Trans id="home.trendingSkills.window">24-hour installs on skills.sh as of {dataDate}.</Trans>}
      rows={rows.map((row) => {
        const installs = count(row.installs24h);
        return { row, figure: <Trans id="home.trendingSkills.installs">{installs} / 24h</Trans> };
      })}
      more={{
        label: <Trans id="home.trendingSkills.more">All trending skills</Trans>,
        board: 'trending',
        sort: 'installs24h.desc',
      }}
    />
  );
}

function HotSkillsTile({ rows, dataDate }: { rows: FrontTiles['hotSkills']; dataDate: string }) {
  const { signed } = useFormats();
  return (
    <Tile
      id="hot-skills"
      title={<Trans id="home.hotSkills.title">Hot skills</Trans>}
      scope={<Trans id="home.hotSkills.window">24-hour momentum on skills.sh as of {dataDate}.</Trans>}
      rows={rows.map((row) => {
        const change = signed(row.change);
        return { row, figure: <Trans id="home.hotSkills.change">{change} / 24h</Trans> };
      })}
      more={{
        label: <Trans id="home.hotSkills.more">All hot skills</Trans>,
        board: 'hot',
        sort: 'hotRank.asc',
      }}
    />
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
      <div className="home-top">
        <Intro meta={meta} dataDate={dataDate} hasTiles={Object.values(tiles).some((rows) => rows.length > 0)} />
        <FromMakersCard rows={tiles.fromMakers} />
      </div>
      <div className="tiles">
        <PopularSkillsTile rows={tiles.popularSkills} dataDate={dataDate} />
        <TrendingSkillsTile rows={tiles.trendingSkills} dataDate={dataDate} />
        <HotSkillsTile rows={tiles.hotSkills} dataDate={dataDate} />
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
