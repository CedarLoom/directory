import { Trans, useLingui } from '@lingui/react/macro';
import { Anchor, Button, NativeSelect, Stack, Text, TextInput, Title } from '@mantine/core';
import { createLink, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import type { MetaFile } from '../data-types.ts';
import { SafetyLine, ScoreBadge } from '../glance/GlanceValues.tsx';
import { kindPluralLabels } from '../labels.ts';
import { maxQueryLength } from '../list-search.ts';
import { kindPaths, kinds } from '../vocabulary.ts';
import type { FrontTiles } from './front-tiles.ts';
import { kindCounts } from './kind-counts.ts';
import { Tile } from './Tile.tsx';
import './catalog.ts';

const AnchorLink = createLink(Anchor);

function useFormats() {
  const { i18n } = useLingui();
  return {
    day: (date: string) => i18n.date(date, { dateStyle: 'medium', timeZone: 'UTC' }),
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
          Find skills and plugins for coding agents, and CedarLoom extensions. Each skill and plugin has a score from 0
          to 100, built from public facts such as how recently it was updated, its license and risky patterns in its
          files, and names the agents it works in.
        </Trans>
      </Text>
      <Text>
        <Trans id="home.start">
          Pick a kind below to see its items, highest score first where the kind is scored, or read{' '}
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
        {kindCounts(meta).map(({ kind, count }) => (
          <li key={kind}>
            <AnchorLink to="/$kind/" params={{ kind: kindPaths[kind] }}>
              <strong>{i18n.number(count)}</strong>&nbsp;{i18n._(kindPluralLabels[kind])}
            </AnchorLink>
          </li>
        ))}
      </ul>
      <HomeSearch />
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

/** A search over one kind's list: submitting it opens that list filtered by the text. */
function HomeSearch() {
  const { i18n } = useLingui();
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [path, setPath] = useState(kindPaths.skill);
  return (
    <form
      role="search"
      className="home-search"
      onSubmit={(event) => {
        event.preventDefault();
        void navigate({ to: '/$kind/', params: { kind: path }, search: { q: text.trim() } });
      }}
    >
      <TextInput
        type="search"
        className="home-search-text"
        label={<Trans id="home.search.text">Search names, repositories, tags and summaries</Trans>}
        maxLength={maxQueryLength}
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
      />
      <NativeSelect
        label={<Trans id="home.search.kind">In</Trans>}
        data={kinds.map((kind) => ({ value: kindPaths[kind], label: i18n._(kindPluralLabels[kind]) }))}
        value={path}
        onChange={(event) => setPath(event.currentTarget.value)}
      />
      <Button type="submit" variant="default">
        <Trans id="home.search.submit">Search</Trans>
      </Button>
    </form>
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
        <NewTile rows={tiles.new} dataDate={dataDate} />
        <RisingTile rows={tiles.rising} dataDate={dataDate} />
        <SafetyTile rows={tiles.safety} dataDate={dataDate} />
      </div>
    </Stack>
  );
}
